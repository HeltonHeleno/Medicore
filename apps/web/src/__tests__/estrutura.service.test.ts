/**
 * Fase 34 (BL-30, D39, R-ES1, R-ES2) — Estrutura hospitalar nos serviços (modo navegador): criar
 * um setor com 4 leitos e internar num deles, desativar e reativar (com a ocupação recalculada),
 * o código que não muda depois do uso, e os setores nas outras telas (pedido de leito, observação).
 */
import { ErroConcorrencia, ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { repoAtividades } from '../services/colecoes';
import { repoLeitos, repoSetores } from '../services/colecoes-operacoes';
import {
  criarLeitos,
  criarSetor,
  desativarLeito,
  desativarSetor,
  editarLeito,
  editarSetor,
  listarSetores,
  obterEstrutura,
  reativarLeito,
  reativarSetor,
} from '../services/estrutura';
import { obterIndicadoresLeitos } from '../services/indicadores-operacionais';
import {
  darAlta,
  internar,
  leitosCompativeis,
  listarLeitos,
  medicosResponsaveis,
  solicitarLeitoEletivo,
} from '../services/leitos';
import {
  agoraIso,
  esperarConsistente,
  leitoLivre,
  medicoClinico,
  pacienteLivre,
  prepararOperacoes,
} from './utils/operacoes';
import { erroDe } from './utils/servicos';

prepararOperacoes('2026-12-05T10:30:00-03:00');

async function unidadeCoronaria() {
  const setor = await criarSetor({
    nome: 'Unidade Coronária',
    tipo: 'internacao',
    ordem: '2',
    departamentoId: 'cardiologia',
  });
  const leitos = await criarLeitos({
    setorId: setor.id,
    quarto: '501',
    codigos: ['uco-501a', 'UCO-501B', 'UCO-501C', 'UCO-501D'],
    perfil: 'adulto',
    isolamento: false,
  });
  return { setor, leitos };
}

describe('Estrutura hospitalar (BL-30)', () => {
  it('BL-30.1/30.2: setor novo com 4 leitos entra no mapa, na ocupação e recebe internação', async () => {
    const antes = await obterIndicadoresLeitos();
    const { setor, leitos } = await unidadeCoronaria();
    expect(setor).toMatchObject({
      nome: 'Unidade Coronária',
      ordem: 2,
      departamentoId: 'cardiologia',
      versao: 1,
    });
    expect(leitos.map((l) => [l.codigo, l.quarto, l.status])).toEqual([
      ['UCO-501A', '501', 'livre'],
      ['UCO-501B', '501', 'livre'],
      ['UCO-501C', '501', 'livre'],
      ['UCO-501D', '501', 'livre'],
    ]);
    expect((await listarSetores()).map((s) => s.nome).slice(0, 3)).toEqual([
      'UTI',
      'Enfermaria',
      'Unidade Coronária',
    ]);
    const doMapa = await listarLeitos({ setorId: setor.id });
    expect(doMapa).toHaveLength(4);
    expect(doMapa[0]).toMatchObject({ setorNome: 'Unidade Coronária', setorTipo: 'internacao' });

    const depois = await obterIndicadoresLeitos();
    expect(depois.total).toBe(antes.total + 4);
    expect(depois.setores.find((s) => s.setorId === setor.id)).toMatchObject({
      nome: 'Unidade Coronária',
      total: 4,
      livres: 4,
      percentual: 0,
    });

    // L1 passo 6: os médicos do departamento ligado ao setor vêm primeiro.
    expect((await medicosResponsaveis(setor.id))[0]!.departamentoId).toBe('cardiologia');

    const p = pacienteLivre();
    const comp = await leitosCompativeis({
      pacienteId: p.id,
      precaucao: 'padrao',
      setorDesejado: setor.id,
    });
    expect(comp.find((a) => a.sugerido)!.leito.setorId).toBe(setor.id);
    await internar({
      pacienteId: p.id,
      origem: 'eletiva',
      precaucao: 'padrao',
      leitoId: leitos[0]!.id,
      medicoResponsavelId: medicoClinico().id,
      motivo: 'Infarto',
      inicio: agoraIso(),
    });
    expect(
      (await obterIndicadoresLeitos()).setores.find((s) => s.setorId === setor.id),
    ).toMatchObject({
      ocupados: 1,
      percentual: 25,
    });
    expect(
      repoAtividades.todos().some((a) => a.descricao === '4 leitos criados em Unidade Coronária'),
    ).toBe(true);
    esperarConsistente();
  });

  it('E-02: nome de setor e código de leito repetidos; erro no campo certo', async () => {
    let e = await erroDe(criarSetor({ nome: 'enfermaria', tipo: 'internacao', ordem: 5 }));
    expect(e).toBeInstanceOf(ErroConflito);
    expect(e).toMatchObject({ codigo: 'setor_duplicado', campo: 'nome' });
    e = await erroDe(
      criarLeitos({
        setorId: 'uti',
        codigos: ['UTI-31', 'UTI-01'],
        perfil: 'adulto',
        isolamento: false,
      }),
    );
    expect(e).toMatchObject({ codigo: 'leito_duplicado', campo: 'codigos.1' });
    e = await erroDe(criarLeitos({ setorId: 'uti', codigos: ['UTI 31'], perfil: 'adulto' }));
    expect(e).toBeInstanceOf(ErroValidacao);
    expect((e as unknown as ErroValidacao).campos).toHaveProperty('codigos.0');
  });

  it('R-ES2 (E-16): só desativa leito livre ou bloqueado; desativado sai do mapa, da ocupação e dos compatíveis', async () => {
    const ocupado = repoLeitos.todos().find((l) => l.status === 'ocupado' && l.internacaoId)!;
    const e = await erroDe(
      desativarLeito(ocupado.id, { motivo: 'Reforma do quarto' }, ocupado.versao),
    );
    expect(e).toMatchObject({ codigo: 'leito_em_uso' });

    const livre = leitoLivre('uti');
    const antes = await obterIndicadoresLeitos();
    const v = await desativarLeito(livre.id, { motivo: 'Monitor com defeito' }, livre.versao);
    expect(v).toMatchObject({
      status: 'desativado',
      desativacao: { motivo: 'Monitor com defeito', autor: 'Usuário de demonstração' },
    });
    expect((await listarLeitos()).some((l) => l.id === livre.id)).toBe(false);
    const depois = await obterIndicadoresLeitos();
    expect(depois.total).toBe(antes.total - 1);
    expect(depois.operacionais).toBe(antes.operacionais - 1);
    const p = pacienteLivre();
    const comp = await leitosCompativeis({ pacienteId: p.id, precaucao: 'padrao' });
    expect(comp.some((a) => a.leito.id === livre.id)).toBe(false);
    expect(repoAtividades.todos().some((a) => a.tipo === 'leito_desativado')).toBe(true);

    // Na estrutura continua (histórico) e volta como livre.
    expect((await obterEstrutura()).leitos.find((l) => l.id === livre.id)).toMatchObject({
      status: 'desativado',
    });
    const r = await reativarLeito(livre.id, v.versao);
    expect(r).toMatchObject({ status: 'livre' });
    expect(r.desativacao).toBeUndefined();
    expect(await erroDe(reativarLeito(livre.id, r.versao))).toMatchObject({
      codigo: 'transicao_invalida',
    });
    expect(await erroDe(reativarLeito(livre.id, 1))).toBeInstanceOf(ErroConcorrencia);
    esperarConsistente();
  });

  it('R-ES1: o código não muda depois do primeiro uso; antes, muda', async () => {
    const { leitos } = await unidadeCoronaria();
    const [a, b] = leitos;
    const editado = await editarLeito(
      a!.id,
      { codigo: 'UCO-01', quarto: '', perfil: 'pediatrico', isolamento: true },
      a!.versao,
    );
    expect(editado).toMatchObject({ codigo: 'UCO-01', perfil: 'pediatrico', isolamento: true });
    expect(editado.quarto).toBeUndefined();

    const p = pacienteLivre();
    const int = await internar({
      pacienteId: p.id,
      origem: 'eletiva',
      precaucao: 'padrao',
      leitoId: b!.id,
      medicoResponsavelId: medicoClinico().id,
      motivo: 'Angina',
      inicio: agoraIso(),
    });
    await darAlta(
      int.id,
      { diagnostico: { principal: 'J18.9' }, tipo: 'melhorada', em: agoraIso() },
      int.versao,
    );
    const usado = repoLeitos.obter(b!.id)!;
    const estrutura = await obterEstrutura();
    expect(estrutura.leitos.find((l) => l.id === b!.id)!.usado).toBe(true);
    expect(estrutura.leitos.find((l) => l.id === leitos[2]!.id)!.usado).toBe(false);
    const e = await erroDe(
      editarLeito(b!.id, { codigo: 'UCO-02', perfil: 'adulto' }, usado.versao),
    );
    expect(e).toMatchObject({ codigo: 'transicao_invalida', campo: 'codigo' });
    // Perfil e isolamento continuam editáveis.
    expect(
      await editarLeito(
        b!.id,
        { codigo: usado.codigo, perfil: 'adulto', isolamento: true },
        usado.versao,
      ),
    ).toMatchObject({
      isolamento: true,
    });
  });

  it('setor: só desativa sem leito ativo; desativado some das listas e recusa pedido de leito; reativa', async () => {
    const { setor, leitos } = await unidadeCoronaria();
    let e = await erroDe(desativarSetor(setor.id, { motivo: 'Reforma geral' }, setor.versao));
    expect(e).toMatchObject({ codigo: 'transicao_invalida' });
    expect((e as Error).message).toMatch(/4 leitos ativos/);
    for (const l of leitos) await desativarLeito(l.id, { motivo: 'Reforma geral' }, l.versao);
    const s1 = await desativarSetor(setor.id, { motivo: 'Reforma geral' }, setor.versao);
    expect(s1.desativacao).toMatchObject({ motivo: 'Reforma geral' });
    expect((await obterIndicadoresLeitos()).setores.some((s) => s.setorId === setor.id)).toBe(
      false,
    );
    // O leito do setor desativado não volta sozinho.
    e = await erroDe(reativarLeito(leitos[0]!.id, repoLeitos.obter(leitos[0]!.id)!.versao));
    expect((e as Error).message).toMatch(/Reative o setor/);
    e = await erroDe(criarLeitos({ setorId: setor.id, codigos: ['UCO-9'], perfil: 'adulto' }));
    expect(e).toMatchObject({ codigo: 'transicao_invalida' });

    const p = pacienteLivre();
    e = await erroDe(
      solicitarLeitoEletivo({
        pacienteId: p.id,
        setorDesejado: setor.id,
        precaucao: 'padrao',
        motivo: 'Cirurgia eletiva',
        dataPrevista: '2026-12-08',
        prioridade: 'verde',
      }),
    );
    expect(e).toBeInstanceOf(ErroValidacao);
    expect((e as unknown as ErroValidacao).campos).toHaveProperty('setorDesejado');
    e = await erroDe(
      solicitarLeitoEletivo({
        pacienteId: p.id,
        setorDesejado: 'observacao',
        precaucao: 'padrao',
        motivo: 'Cirurgia eletiva',
        dataPrevista: '2026-12-08',
        prioridade: 'verde',
      }),
    );
    expect((e as unknown as ErroValidacao).campos).toHaveProperty('setorDesejado');

    const s2 = await reativarSetor(setor.id, s1.versao);
    expect(s2.desativacao).toBeUndefined();
    expect(await erroDe(reativarSetor(setor.id, s2.versao))).toMatchObject({
      codigo: 'transicao_invalida',
    });
    esperarConsistente();
  });

  it('editar setor: renomeia no mapa; o tipo não muda com leitos; versão (R-G1)', async () => {
    const uti = repoSetores.obter('uti')!;
    const s = await editarSetor(
      'uti',
      { nome: 'UTI Adulto', tipo: 'internacao', ordem: 1 },
      uti.versao,
    );
    expect(s).toMatchObject({ nome: 'UTI Adulto', versao: uti.versao + 1 });
    expect((await listarLeitos({ setorId: 'uti' }))[0]!.setorNome).toBe('UTI Adulto');
    let e = await erroDe(
      editarSetor('uti', { nome: 'UTI', tipo: 'observacao', ordem: 1 }, s.versao),
    );
    expect(e).toMatchObject({ campo: 'tipo' });
    e = await erroDe(editarSetor('uti', { nome: 'UTI', tipo: 'internacao', ordem: 1 }, uti.versao));
    expect(e).toBeInstanceOf(ErroConcorrencia);
    e = await erroDe(
      editarSetor(
        'uti',
        { nome: 'UTI', tipo: 'internacao', ordem: 1, departamentoId: 'astrologia' },
        s.versao,
      ),
    );
    expect(e).toBeInstanceOf(ErroValidacao);
  });
});
