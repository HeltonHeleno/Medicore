/**
 * Fase 32 (BL-13) — Porte de `apps/web/src/__tests__/documentos.service.test.ts`: as mesmas
 * asserções, contra a API e o banco (a união roda na unidade de trabalho, `SERIALIZABLE`).
 */
import { ErroConcorrencia, ErroConflito, ErroNaoEncontrado } from '@medicore/dominio/erros';
import type { EntradaPaciente } from '@medicore/dominio/schemas/paciente';
import { erroDe } from '../apoio/cliente';
import { sql } from 'drizzle-orm';
import { indicePara } from '../../src/seguranca/campos';
import { usarOperacoes } from '../apoio/operacoes';

const {
  api,
  cliente,
  repoAtividades,
  repoAtendimentos,
  repoConsultas,
  repoDispensacoes,
  repoInternacoes,
  repoPacientes,
  agoraIso,
  esperarConsistente,
  leitoLivre,
  medicoClinico,
  pacienteLivre,
} = usarOperacoes('2026-11-10T10:30:00-03:00');
const {
  agendarConsulta,
  atualizarPaciente,
  cadastrarNaoIdentificado,
  cadastrarRecemNascido,
  criarPaciente,
  duplicadosDoPaciente,
  internar,
  listarPacientes,
  pacienteComDocumento,
  previaUniao,
  reativarPaciente,
  registrarChegada,
  unirPacientes,
} = cliente;

const CNS = '123456789012348';

const entrada = (extra: Partial<EntradaPaciente> = {}): EntradaPaciente => ({
  nome: 'John Smith',
  dataNascimento: '1980-02-01',
  sexo: 'masculino',
  telefone: '(11) 98765-4321',
  convenio: { tipo: 'particular' },
  consentimentoLgpd: true,
  ...extra,
});

const comCns = (numero = CNS, extra: Partial<EntradaPaciente> = {}) =>
  entrada({ identificacao: 'cns', documento: { numero }, ...extra });

async function naoIdentificado() {
  const a = await registrarChegada({
    modoChegada: 'samu',
    queixa: 'Rebaixamento de consciência',
    chegadaEm: agoraIso(),
    provisorio: { descricao: 'Homem, tatuagem no braço', sexo: 'masculino', idadeAproximada: 40 },
  });
  return cadastrarNaoIdentificado(a.id, a.versao);
}

describe('BL-13.1 — documento principal', () => {
  it('cadastra com CNS, sem CPF; o rótulo da lista mostra só o fim', async () => {
    const p = await criarPaciente(comCns());
    expect(p.cpf).toBeUndefined();
    expect(p.documento).toEqual({ tipo: 'cns', numero: CNS });
    const lista = await listarPacientes({ busca: CNS });
    expect(lista.itens).toEqual([
      expect.objectContaining({
        id: p.id,
        cpfMascarado: 'CNS *** **** **** 2348',
        identificacao: 'cns',
      }),
    ]);
    expect(await pacienteComDocumento({ tipo: 'cns', numero: CNS })).toMatchObject({ id: p.id });
    expect(await pacienteComDocumento({ tipo: 'cns', numero: CNS }, p.id)).toBeNull();
  });

  it('R-ID1: o mesmo tipo + número não se repete; outro tipo pode', async () => {
    const p = await criarPaciente(
      entrada({
        identificacao: 'passaporte',
        documento: { numero: 'AB123456', paisEmissor: 'EUA' },
      }),
    );
    const erro = await erroDe(
      criarPaciente(
        entrada({
          nome: 'Outra Pessoa',
          identificacao: 'passaporte',
          documento: { numero: 'ab-123456', paisEmissor: 'Canadá' },
        }),
      ),
    );
    expect(erro).toBeInstanceOf(ErroConflito);
    expect(erro).toMatchObject({
      codigo: 'documento_duplicado',
      campo: 'documento.numero',
      detalhes: { id: p.id },
    });
    const rne = await criarPaciente(
      entrada({ nome: 'Outra Pessoa', identificacao: 'rne', documento: { numero: 'AB123456' } }),
    );
    expect(rne.documento).toEqual({ tipo: 'rne', numero: 'AB123456' });
  });

  it('trocar o tipo apaga a identificação anterior', async () => {
    const p = await criarPaciente(entrada({ cpf: '529.982.247-25' }));
    const editado = await atualizarPaciente(p.id, comCns(), p.versao);
    expect(editado.cpf).toBeUndefined();
    expect(editado.documento?.tipo).toBe('cns');
    // Sem atividade de "identificado": ele já tinha documento.
    expect(repoAtividades.todos().some((a) => a.tipo === 'paciente_identificado')).toBe(false);
  });
});

describe('BL-13.3 — não identificado', () => {
  it('cria o cadastro a partir do provisório e liga ao atendimento', async () => {
    const { atendimento, paciente } = await naoIdentificado();
    expect(atendimento.pacienteId).toBe(paciente.id);
    expect(atendimento.eventos.at(-1)).toMatchObject({ tipo: 'vinculado', para: paciente.nome });
    expect(paciente).toMatchObject({
      nome: 'Não identificado 0001',
      sexo: 'masculino',
      dataNascimento: '1986-01-01',
      telefone: '',
      semDocumento: {
        motivo: 'nao_identificado',
        descricao: 'Homem, tatuagem no braço',
        idadeEstimada: true,
        atendimentoId: atendimento.id,
      },
    });
    expect(paciente.consentimentoLgpd).toBeUndefined();
    expect((await naoIdentificado()).paciente.nome).toBe('Não identificado 0002');
    const lista = await listarPacientes({ busca: 'nao identificado' });
    expect(lista.itens[0]).toMatchObject({
      cpfMascarado: 'Não identificado',
      identificacao: 'sem_documento',
    });
    esperarConsistente();
  });

  it('não liga duas vezes', async () => {
    const { atendimento } = await naoIdentificado();
    expect(
      await erroDe(cadastrarNaoIdentificado(atendimento.id, atendimento.versao)),
    ).toBeInstanceOf(ErroConflito);
  });

  it('identificar: o documento entra, o consentimento é registrado e a atividade também', async () => {
    const { paciente } = await naoIdentificado();
    const p = await atualizarPaciente(
      paciente.id,
      comCns(CNS, { nome: 'José Ninguém', telefone: '', cpf: '' }),
      paciente.versao,
    ).catch((e: unknown) => e);
    // O telefone volta a ser obrigatório quando há documento.
    expect(p).toMatchObject({ campos: { telefone: expect.any(String) } });
    const identificado = await atualizarPaciente(
      paciente.id,
      comCns(CNS, { nome: 'José Ninguém' }),
      paciente.versao,
    );
    expect(identificado.semDocumento).toBeUndefined();
    expect(identificado.consentimentoLgpd).toMatchObject({ aceito: true });
    expect(repoAtividades.todos().filter((a) => a.tipo === 'paciente_identificado')).toEqual([
      expect.objectContaining({ referenciaId: paciente.id }),
    ]);
  });

  it('editar sem identificar mantém o vínculo com o atendimento de origem', async () => {
    const { paciente, atendimento } = await naoIdentificado();
    const editado = await atualizarPaciente(
      paciente.id,
      entrada({
        nome: paciente.nome,
        telefone: '',
        identificacao: 'sem_documento',
        semDocumento: { motivo: 'nao_identificado', descricao: 'Cicatriz no queixo' },
      }),
      paciente.versao,
    );
    expect(editado.semDocumento).toEqual({
      motivo: 'nao_identificado',
      descricao: 'Cicatriz no queixo',
      atendimentoId: atendimento.id,
    });
    expect(editado.consentimentoLgpd).toBeDefined();
  });
});

describe('BL-13.2 — recém-nascido', () => {
  it('nasce da mãe: responsável, telefone, convênio e vínculo; gêmeos ganham número', async () => {
    const mae = repoPacientes
      .todos()
      .find((p) => p.ativo && p.sexo === 'feminino' && p.cpf && p.endereco)!;
    const rn = await cadastrarRecemNascido(mae.id, {
      dataNascimento: '2026-11-10',
      horaNascimento: '08:15',
      sexo: 'feminino',
      consentimentoLgpd: true,
    });
    expect(rn).toMatchObject({
      nome: `RN de ${mae.nome}`,
      maeId: mae.id,
      telefone: mae.telefone,
      convenio: mae.convenio,
      endereco: mae.endereco,
      responsavel: { cpf: mae.cpf, parentesco: 'Mãe', telefone: mae.telefone },
      semDocumento: { motivo: 'recem_nascido', horaNascimento: '08:15' },
      consentimentoLgpd: { aceito: true },
    });
    const gemeo = await cadastrarRecemNascido(mae.id, {
      dataNascimento: '2026-11-10',
      sexo: 'masculino',
      consentimentoLgpd: true,
    });
    expect(gemeo.nome).toBe(`RN de ${mae.nome} (2)`);
    expect(
      repoAtividades.todos().filter((a) => a.tipo === 'recem_nascido_cadastrado'),
    ).toHaveLength(2);
    // Gêmeos (mesma mãe, nomes diferentes) não são sugeridos como duplicados.
    expect(await duplicadosDoPaciente(rn.id)).toEqual([]);
  });

  it('critério da BL-13: o recém-nascido e o estrangeiro podem ser internados', async () => {
    const mae = pacienteLivre();
    const rn = await cadastrarRecemNascido(mae.id, {
      dataNascimento: '2026-11-10',
      sexo: 'feminino',
      consentimentoLgpd: true,
    });
    const estrangeiro = await criarPaciente(
      entrada({
        identificacao: 'passaporte',
        documento: { numero: 'X1234567', paisEmissor: 'Chile' },
      }),
    );
    for (const p of [estrangeiro, rn]) {
      const int = await internar({
        pacienteId: p.id,
        origem: 'eletiva',
        precaucao: 'padrao',
        leitoId: leitoLivre('enfermaria', {
          perfil: p === rn ? 'pediatrico' : 'adulto',
        }).id,
        medicoResponsavelId: medicoClinico().id,
        motivo: 'Observação',
        inicio: agoraIso(),
      });
      expect(int).toMatchObject({ pacienteId: p.id, status: 'ativa' });
    }
    esperarConsistente();
  });

  it('a mãe precisa existir e estar ativa; os dados são validados', async () => {
    expect(
      await erroDe(
        cadastrarRecemNascido('nao-existe', {
          dataNascimento: '2026-11-10',
          sexo: 'feminino',
          consentimentoLgpd: true,
        }),
      ),
    ).toBeInstanceOf(ErroNaoEncontrado);
    const inativa = repoPacientes.todos().find((p) => !p.ativo)!;
    expect(
      await erroDe(
        cadastrarRecemNascido(inativa.id, {
          dataNascimento: '2026-11-10',
          sexo: 'feminino',
          consentimentoLgpd: true,
        }),
      ),
    ).toMatchObject({ codigo: 'paciente_inativo' });
    expect(
      await erroDe(
        cadastrarRecemNascido(inativa.id, {
          dataNascimento: '2026-12-10',
          sexo: 'feminino',
          consentimentoLgpd: false as true,
        }),
      ),
    ).toMatchObject({ campos: { dataNascimento: expect.any(String) } });
  });
});

describe('A20 e BL-13.4 — duplicados e união', () => {
  it('sugere pelo nome e nascimento; a união move tudo e inativa o outro', async () => {
    const antigo = pacienteLivre();
    const { paciente: ni, atendimento } = await naoIdentificado();
    // O "não identificado" é o João: mesmo nascimento e nome parecido depois de corrigido.
    const corrigido = await atualizarPaciente(
      ni.id,
      entrada({
        nome: antigo.nome.replace(/a/g, 'á'),
        dataNascimento: antigo.dataNascimento,
        sexo: antigo.sexo,
        telefone: '',
        identificacao: 'sem_documento',
        semDocumento: { motivo: 'nao_identificado' },
      }),
      ni.versao,
    );
    const sugestoes = await duplicadosDoPaciente(antigo.id);
    expect(sugestoes).toEqual([
      expect.objectContaining({ pacienteId: ni.id, motivo: 'nome_nascimento' }),
    ]);
    const consulta = await agendarConsulta({
      pacienteId: ni.id,
      medicoId: 'med-paulo-mendes',
      data: '2026-11-23',
      hora: '09:00',
      duracaoMin: 30,
      tipo: 'primeira_vez',
      motivo: 'Retorno',
    });

    const previa = await previaUniao(antigo.id, ni.id);
    expect(previa.conflitos).toEqual([]);
    expect(previa.resumo).toMatchObject({ atendimentos: 1, consultas: 1 });
    expect(previa.divergentes).toContain('identificacao');
    expect(previa.padrao.identificacao).toBe('manter');

    const unido = await unirPacientes(
      antigo.id,
      { outroId: ni.id, versaoOutro: corrigido.versao, escolhas: { telefone: 'manter' } },
      antigo.versao,
    );
    expect(unido.cpf).toBe(antigo.cpf);
    expect(repoAtendimentos.obter(atendimento.id)!.pacienteId).toBe(antigo.id);
    expect(repoConsultas.obter(consulta.id)!.pacienteId).toBe(antigo.id);
    const saiu = repoPacientes.obter(ni.id)!;
    expect(saiu).toMatchObject({ ativo: false, unidoA: { pacienteId: antigo.id } });
    expect(repoAtividades.todos().some((a) => a.tipo === 'pacientes_unidos')).toBe(true);
    // O unido não volta nem é sugerido de novo.
    expect(await erroDe(reativarPaciente(ni.id))).toMatchObject({ codigo: 'paciente_inativo' });
    expect(await duplicadosDoPaciente(antigo.id)).toEqual([]);
    expect(
      await erroDe(
        unirPacientes(antigo.id, { outroId: ni.id, versaoOutro: saiu.versao }, unido.versao),
      ),
    ).toMatchObject({ codigo: 'paciente_inativo' });
    esperarConsistente();
  });

  it('o documento do outro passa para o que fica quando escolhido', async () => {
    const { paciente: ni } = await naoIdentificado();
    const comDoc = await criarPaciente(comCns(CNS, { nome: 'Fulano Documentado' }));
    const unido = await unirPacientes(
      ni.id,
      { outroId: comDoc.id, versaoOutro: comDoc.versao, escolhas: { nome: 'outro' } },
      ni.versao,
    );
    expect(unido).toMatchObject({ nome: 'Fulano Documentado', documento: { tipo: 'cns' } });
    expect(unido.semDocumento).toBeUndefined();
    expect(unido.consentimentoLgpd).toEqual(comDoc.consentimentoLgpd);
    expect(repoPacientes.obter(comDoc.id)!.documento).toBeUndefined();
    expect(await pacienteComDocumento({ tipo: 'cns', numero: CNS })).toMatchObject({ id: ni.id });
  });

  it('E-14: internação ativa nos dois impede; versão velha e o mesmo cadastro também', async () => {
    const a = pacienteLivre();
    const b = pacienteLivre({ pular: 1 });
    await internar({
      pacienteId: a.id,
      origem: 'eletiva',
      precaucao: 'padrao',
      leitoId: leitoLivre('enfermaria', { isolamento: false }).id,
      medicoResponsavelId: medicoClinico().id,
      motivo: 'Pneumonia',
      inicio: agoraIso(),
    });
    await internar({
      pacienteId: b.id,
      origem: 'eletiva',
      precaucao: 'padrao',
      leitoId: leitoLivre('enfermaria', { isolamento: false }).id,
      medicoResponsavelId: medicoClinico().id,
      motivo: 'Pneumonia',
      inicio: agoraIso(),
    });
    const va = repoPacientes.obter(a.id)!.versao;
    const vb = repoPacientes.obter(b.id)!.versao;
    expect((await previaUniao(a.id, b.id)).conflitos).toEqual([
      expect.objectContaining({ tipo: 'internacao_ativa' }),
    ]);
    const erro = await erroDe(unirPacientes(a.id, { outroId: b.id, versaoOutro: vb }, va));
    expect(erro).toMatchObject({ codigo: 'paciente_internado' });
    expect(
      repoInternacoes.todos().filter((i) => i.pacienteId === a.id && i.status === 'ativa'),
    ).toHaveLength(1);
    expect(
      await erroDe(unirPacientes(a.id, { outroId: b.id, versaoOutro: vb + 1 }, va)),
    ).toBeInstanceOf(ErroConcorrencia);
    expect(await erroDe(unirPacientes(a.id, { outroId: a.id, versaoOutro: va }, va))).toMatchObject(
      {
        codigo: 'transicao_invalida',
      },
    );
    expect(await erroDe(unirPacientes(a.id, { outroId: 'x', versaoOutro: 1 }, va))).toBeInstanceOf(
      ErroNaoEncontrado,
    );
  });

  it('move as dispensações e os filhos', async () => {
    const comDisp = repoDispensacoes.todos()[0]!;
    const dono = repoPacientes.obter(comDisp.pacienteId)!;
    const mae = await criarPaciente(
      entrada({ nome: 'Maria Teste', sexo: 'feminino', cpf: '529.982.247-25' }),
    );
    const filho = await cadastrarRecemNascido(mae.id, {
      dataNascimento: '2026-11-10',
      sexo: 'feminino',
      consentimentoLgpd: true,
    });
    // Une a mãe (sem nada) ao dono das dispensações, só para conferir os movimentos.
    const conflitos = (await previaUniao(dono.id, mae.id)).conflitos;
    expect(conflitos).toEqual([]);
    await unirPacientes(
      dono.id,
      { outroId: mae.id, versaoOutro: repoPacientes.obter(mae.id)!.versao },
      dono.versao,
    );
    expect(repoPacientes.obter(filho.id)!.maeId).toBe(dono.id);
    expect(repoDispensacoes.todos().filter((d) => d.pacienteId === mae.id)).toEqual([]);
  });
});

describe('Banco — cifra, índice cego e uma identificação só (D37)', () => {
  it('o número do documento vai cifrado; o índice é de "tipo:número"', async () => {
    const p = await criarPaciente(comCns());
    const r = await api().banco.dono.execute(
      sql`select documento, documento_hash, cpf, cpf_hash from pacientes where id = ${p.id}`,
    );
    const linha = r.rows[0] as {
      documento: { tipo: string; numero: string };
      documento_hash: string;
      cpf: string | null;
      cpf_hash: string | null;
    };
    expect(linha.documento.tipo).toBe('cns');
    expect(linha.documento.numero).toMatch(/^enc:v1:/);
    expect(linha.documento_hash).toBe(indicePara('pacientes', 'documento', `cns:${CNS}`));
    expect(linha.cpf).toBeNull();
    expect(linha.cpf_hash).toBeNull();
  });

  it('o banco recusa cadastro sem identificação (ou com duas)', async () => {
    const p = await criarPaciente(comCns());
    await expect(
      api().banco.dono.execute(sql`update pacientes set documento = null where id = ${p.id}`),
    ).rejects.toThrow();
    await expect(
      api().banco.dono.execute(
        sql`update pacientes set sem_documento = '{"motivo":"outro"}' where id = ${p.id}`,
      ),
    ).rejects.toThrow();
  });
});
