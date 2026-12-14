/** Fase 45 (BL-14, D48) — Convênios e procedimentos no modo navegador (portado para a API). */
import { repoAtividades } from '../services/colecoes';
import { agendarConsulta, reagendarConsulta } from '../services/consultas';
import {
  buscarProcedimentos,
  criarOperadora,
  desativarOperadora,
  editarOperadora,
  informarAutorizacao,
  listarOperadoras,
  obterOperadora,
  obterPadroes,
  reativarOperadora,
  salvarPadroes,
  salvarPlano,
  versaoTuss,
} from '../services/convenios';
import { criarPaciente } from '../services/pacientes';
import { ErroConcorrencia, ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import type { EntradaAgendamento } from '@medicore/dominio/schemas/consulta';
import type { EntradaPaciente } from '@medicore/dominio/schemas/paciente';
import { erroDe, prepararServicos } from './utils/servicos';

prepararServicos('2026-11-09T08:00:00-03:00');

const ultimaAtividade = async () => repoAtividades.todos().at(-1);

const VIDA = 'op-vida-plena'; // planos: pl-vp-essencial (exige 10101020) e pl-vp-completo
const CUIDAR = 'op-cuidar-mais'; // plano: pl-cm-ambulatorial (exige 10101020 e 10102019)

const paciente = (convenio: EntradaPaciente['convenio']): EntradaPaciente => ({
  nome: 'Teste Convênio',
  cpf: '529.982.247-25',
  dataNascimento: '1990-01-01',
  sexo: 'feminino',
  telefone: '(11) 98765-4321',
  convenio,
  consentimentoLgpd: true,
});
const doPlano = (operadoraId: string, planoId: string) =>
  paciente({ tipo: 'convenio', nome: 'Operadora', carteirinha: '123456', operadoraId, planoId });

const consulta = (pacienteId: string, extra: Partial<EntradaAgendamento> = {}) => ({
  pacienteId,
  medicoId: 'med-paulo-mendes',
  data: '2026-11-23',
  hora: '09:00',
  duracaoMin: 30,
  tipo: 'primeira_vez' as const,
  ...extra,
});

const codigo = async (p: Promise<unknown>) => {
  const e = await erroDe(p);
  expect(e).toBeInstanceOf(ErroConflito);
  return (e as unknown as ErroConflito).codigo;
};
const campos = async (p: Promise<unknown>) => {
  const e = await erroDe(p);
  expect(e).toBeInstanceOf(ErroValidacao);
  return (e as unknown as ErroValidacao).campos;
};

describe('BL-14.1 — operadoras e planos (R-CV1, R-CV2)', () => {
  it('lista as de demonstração, ativas primeiro, com a contagem de pacientes', async () => {
    const lista = await listarOperadoras();
    expect(lista.map((o) => o.id)).toEqual([CUIDAR, VIDA]);
    expect(lista[1]).toMatchObject({ registroAns: '999901', ativa: true, pacientes: 0 });
    await criarPaciente(doPlano(VIDA, 'pl-vp-essencial'));
    expect((await obterOperadora(VIDA)).pacientes).toBe(1);
  });

  it('cria com o registro normalizado; registro repetido é conflito', async () => {
    const o = await criarOperadora({ nome: 'Nova Saúde', registroAns: '99.990-3' });
    expect(o).toMatchObject({ registroAns: '999903', ativa: true, planos: [], versao: 1 });
    expect(await codigo(criarOperadora({ nome: 'Outra', registroAns: '999903' }))).toBe(
      'registro_ans_repetido',
    );
    expect((await campos(criarOperadora({ nome: 'Outra', registroAns: '12' }))).registroAns).toBe(
      'Informe os 6 dígitos do registro na ANS.',
    );
    expect(await codigo(editarOperadora(VIDA, { nome: 'Vida', registroAns: '999903' }, 1))).toBe(
      'registro_ans_repetido',
    );
  });

  it('edita, desativa e reativa conferindo a versão', async () => {
    const v2 = await editarOperadora(VIDA, { nome: 'Vida Plena', registroAns: '999901' }, 1);
    expect(v2).toMatchObject({ nome: 'Vida Plena', versao: 2 });
    expect(await erroDe(desativarOperadora(VIDA, 1))).toBeInstanceOf(ErroConcorrencia);
    expect(await desativarOperadora(VIDA, 2)).toMatchObject({ ativa: false, versao: 3 });
    expect((await listarOperadoras()).map((o) => o.id)).toEqual([CUIDAR, VIDA]);
    expect(await reativarOperadora(VIDA, 3)).toMatchObject({ ativa: true });
  });

  it('planos: nome único na operadora; códigos de autorização na tabela em vigor', async () => {
    const o = await salvarPlano(
      CUIDAR,
      null,
      { nome: 'Hospitalar', exigemAutorizacao: '10102019\n10101039' },
      1,
    );
    const novo = o.planos.find((p) => p.nome === 'Hospitalar')!;
    expect(novo).toMatchObject({ ativo: true, exigemAutorizacao: ['10101039', '10102019'] });
    expect(
      await codigo(
        salvarPlano(CUIDAR, null, { nome: ' hospitalar ', exigemAutorizacao: '' }, o.versao),
      ),
    ).toBe('plano_repetido');
    expect(
      (
        await campos(
          salvarPlano(
            CUIDAR,
            novo.id,
            { nome: 'Hospitalar', exigemAutorizacao: '40301010' },
            o.versao,
          ),
        )
      ).exigemAutorizacao,
    ).toBe('Fora da tabela TUSS em vigor: 40301010.');
    expect(
      (await campos(salvarPlano(CUIDAR, null, { nome: 'X', exigemAutorizacao: '123' }, o.versao)))
        .exigemAutorizacao,
    ).toBe('Códigos TUSS têm 8 dígitos: 123.');
    const editado = await salvarPlano(
      CUIDAR,
      novo.id,
      { nome: 'Hospitalar', exigemAutorizacao: '', ativo: false },
      o.versao,
    );
    expect(editado.planos.find((p) => p.id === novo.id)).toMatchObject({
      ativo: false,
      exigemAutorizacao: [],
    });
  });
});

describe('BL-14.2 — convênio do paciente (R-CV3)', () => {
  it('grava o nome da operadora; operadora ou plano desativado é conflito no campo', async () => {
    const p = await criarPaciente(doPlano(VIDA, 'pl-vp-completo'));
    expect(p.convenio).toMatchObject({
      tipo: 'convenio',
      nome: 'Vida Plena Saúde (demonstração)',
      operadoraId: VIDA,
      planoId: 'pl-vp-completo',
    });
    await desativarOperadora(CUIDAR, 1);
    const e = await erroDe(
      criarPaciente({ ...doPlano(CUIDAR, 'pl-cm-ambulatorial'), cpf: '111.444.777-35' }),
    );
    expect(e).toMatchObject({ codigo: 'convenio_inativo', campo: 'convenio.operadoraId' });
    expect(
      (await campos(criarPaciente({ ...doPlano(VIDA, 'pl-nao-existe'), cpf: '390.533.447-05' })))[
        'convenio.planoId'
      ],
    ).toBe('Plano não encontrado nesta operadora.');
  });

  it('o texto livre de antes continua aceito (fica "a revisar")', async () => {
    const p = await criarPaciente(
      paciente({ tipo: 'convenio', nome: 'Convênio Antigo', carteirinha: '999' }),
    );
    expect(p.convenio).toEqual({ tipo: 'convenio', nome: 'Convênio Antigo', carteirinha: '999' });
  });
});

describe('BL-14.3 — procedimentos (TUSS) e padrões por tipo', () => {
  it('busca na amostra por código ou descrição; mostra a versão', async () => {
    expect(await versaoTuss()).toMatchObject({ versao: 'amostra', codigos: 4 });
    expect((await buscarProcedimentos('domicilio')).map((p) => p.codigo)).toEqual(['10101020']);
    expect((await buscarProcedimentos('1010101')).map((p) => p.codigo)).toEqual(['10101012']);
  });

  it('padrões: os do domínio até alguém mudar; código fora da tabela é recusado', async () => {
    expect(await obterPadroes()).toEqual({
      primeira_vez: '10101012',
      retorno: '10101012',
      exame: null,
      teleconsulta: '10101012',
    });
    expect(
      (await campos(salvarPadroes({ ...(await obterPadroes()), exame: '40301010' }))).exame,
    ).toBe('Código fora da tabela em vigor.');
    const novos = await salvarPadroes({
      primeira_vez: '10101012',
      retorno: null,
      exame: null,
      teleconsulta: '10101020',
    });
    expect(novos).toMatchObject({ retorno: null, teleconsulta: '10101020' });
    expect(await obterPadroes()).toEqual(novos);
  });
});

describe('BL-14.4 — autorização prévia', () => {
  it('o padrão do tipo entra sozinho; sem regra no plano, nada de autorização', async () => {
    const p = await criarPaciente(doPlano(VIDA, 'pl-vp-essencial'));
    const c = await agendarConsulta(consulta(p.id));
    expect(c.procedimento).toEqual({
      codigo: '10101012',
      descricao: 'Consulta em consultório (no horário normal ou preestabelecido)',
    });
    expect(c.autorizacao).toBeUndefined();
    expect(await codigo(informarAutorizacao(c.id, '12345', c.versao))).toBe(
      'autorizacao_nao_exigida',
    );
    const exame = await agendarConsulta(consulta(p.id, { hora: '10:00', tipo: 'exame' }));
    expect(exame.procedimento).toBeUndefined();
  });

  it('procedimento que o plano exige: aguarda o número; informado, sai da espera', async () => {
    const p = await criarPaciente(doPlano(VIDA, 'pl-vp-essencial'));
    const c = await agendarConsulta(consulta(p.id, { procedimentoCodigo: '1010.102-0' }));
    expect(c.procedimento?.codigo).toBe('10101020');
    expect(c.autorizacao).toMatchObject({ operadoraId: VIDA, planoId: 'pl-vp-essencial' });
    expect(c.autorizacao?.numero).toBeUndefined();

    expect(await erroDe(informarAutorizacao(c.id, '12345', c.versao + 1))).toBeInstanceOf(
      ErroConcorrencia,
    );
    const com = await informarAutorizacao(c.id, 'AUT-778899', c.versao);
    expect(com.autorizacao).toMatchObject({
      numero: 'AUT-778899',
      informadaEm: expect.any(String),
    });
    expect(await ultimaAtividade()).toMatchObject({
      tipo: 'autorizacao_informada',
      descricao: 'Autorização do convênio de Teste Convênio informada',
      referenciaId: c.id,
    });

    // Reagendada com o mesmo procedimento, o número continua valendo.
    const movida = await reagendarConsulta(c.id, consulta(p.id, { hora: '11:00' }), com.versao);
    expect(movida.procedimento?.codigo).toBe('10101020');
    expect(movida.autorizacao?.numero).toBe('AUT-778899');
  });

  it('o número pode vir já no agendamento; código fora da tabela é erro no campo', async () => {
    const p = await criarPaciente(doPlano(CUIDAR, 'pl-cm-ambulatorial'));
    const c = await agendarConsulta(
      consulta(p.id, { procedimentoCodigo: '10102019', numeroAutorizacao: 'A-1' }),
    );
    expect(c.autorizacao).toMatchObject({ numero: 'A-1' });
    expect(
      (
        await campos(
          agendarConsulta(consulta(p.id, { hora: '10:00', procedimentoCodigo: '40301010' })),
        )
      ).procedimentoCodigo,
    ).toBe('Código fora da tabela em vigor.');
  });

  it('particular não pede autorização', async () => {
    const c = await agendarConsulta(consulta('pac-ana-silva', { procedimentoCodigo: '10101020' }));
    expect(c.procedimento?.codigo).toBe('10101020');
    expect(c.autorizacao).toBeUndefined();
  });
});
