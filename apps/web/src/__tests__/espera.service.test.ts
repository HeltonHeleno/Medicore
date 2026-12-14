/** Fase 44 (BL-12, D47) — Encaixe e lista de espera no modo navegador (portado para a API). */
import { repoAtividades } from '../services/colecoes';
import { bloquearAgenda } from '../services/bloqueios';
import {
  agendarConsulta,
  cancelarConsulta,
  horariosLivres,
  reagendarConsulta,
} from '../services/consultas';
import {
  incluirEspera,
  listarEspera,
  listarVagasLiberadas,
  obterEspera,
  retirarEspera,
} from '../services/espera';
import { listarNotificacoes } from '../services/notificacoes';
import { ErroConcorrencia, ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import type { EntradaAgendamento } from '@medicore/dominio/schemas/consulta';
import type { EntradaFormEspera } from '@medicore/dominio/schemas/espera';
import { ajustarRelogio, erroDe, prepararServicos } from './utils/servicos';

// Dados de exemplo ocupam 02/11 a 16/11; os testes usam a semana de 23/11 (segunda).
prepararServicos('2026-11-09T08:00:00-03:00');

const PAULO = 'med-paulo-mendes'; // cardiologia, seg–sex 08–17, pausa 12–13, grade de 30
const RAFAEL = 'med-rafael-costa'; // cardiologia, ter–qui 13–19
const FERNANDA = 'med-fernanda-lima'; // neurologia

const consulta = (extra: Partial<EntradaAgendamento> = {}): EntradaAgendamento => ({
  pacienteId: 'pac-ana-silva',
  medicoId: PAULO,
  data: '2026-11-23',
  hora: '09:00',
  duracaoMin: 30,
  tipo: 'primeira_vez',
  ...extra,
});
const encaixe = (extra: Partial<EntradaAgendamento> = {}) =>
  consulta({
    pacienteId: 'pac-lucas-ferreira',
    hora: '09:15',
    duracaoMin: 15,
    encaixe: true,
    justificativaEncaixe: 'Retorno com exame pedido pelo médico',
    ...extra,
  });
const pedido = (extra: Partial<EntradaFormEspera> = {}): EntradaFormEspera => ({
  pacienteId: 'pac-lucas-ferreira',
  medicoId: PAULO,
  periodos: ['manha', 'tarde'],
  prioridade: 'normal',
  ...extra,
});

const codigo = async (p: Promise<unknown>) => {
  const e = await erroDe(p);
  expect(e).toBeInstanceOf(ErroConflito);
  return (e as unknown as ErroConflito).codigo;
};

describe('BL-12.1 — encaixe (R-EN1, R-EN2)', () => {
  it('sobre uma consulta, fora do expediente e na pausa; justificativa no evento e na atividade', async () => {
    await agendarConsulta(consulta());
    const e = await agendarConsulta(encaixe());
    expect(e).toMatchObject({
      encaixe: { justificativa: 'Retorno com exame pedido pelo médico' },
      inicio: '2026-11-23T12:15:00.000Z',
    });
    expect(e.eventos[0]).toMatchObject({
      tipo: 'agendada',
      detalhe: 'Encaixe: Retorno com exame pedido pelo médico',
    });
    expect(repoAtividades.todos().at(-1)).toMatchObject({
      tipo: 'encaixe_agendado',
      descricao: 'Encaixe de Lucas Ferreira com Dr. Paulo Mendes',
    });
    // Outro dia (o limite é por dia): fora do expediente e na pausa.
    await agendarConsulta(encaixe({ data: '2026-11-24', hora: '18:00' }));
    await agendarConsulta(
      encaixe({ data: '2026-11-24', hora: '12:15', pacienteId: 'pac-ana-silva' }),
    );
  });

  it('R-EN2: no máximo 2 por médico e dia; o cancelado não conta', async () => {
    const primeiro = await agendarConsulta(encaixe({ hora: '08:00' }));
    await agendarConsulta(encaixe({ hora: '10:00', pacienteId: 'pac-ana-silva' }));
    const e = await erroDe(
      agendarConsulta(encaixe({ hora: '11:00', pacienteId: 'pac-carlos-santos' })),
    );
    expect(e).toMatchObject({
      codigo: 'limite_encaixes',
      campo: 'encaixe',
      message: 'O médico já tem 2 encaixes neste dia. Escolha um horário livre ou outro dia.',
    });
    // Outro médico tem o próprio limite.
    await agendarConsulta(
      encaixe({ medicoId: FERNANDA, hora: '15:00', pacienteId: 'pac-carlos-santos' }),
    );
    await cancelarConsulta(primeiro.id, 'Paciente desmarcou', primeiro.versao);
    await agendarConsulta(
      encaixe({ hora: '11:00', pacienteId: 'pac-carlos-santos', data: '2026-11-23' }),
    );
  });

  it('R-EN1: nunca num bloqueio, mesmo fora do expediente; o paciente continua sem dois horários', async () => {
    await bloquearAgenda({
      medicoId: PAULO,
      de: '2026-11-25',
      ate: '2026-11-25',
      motivo: 'congresso',
    });
    expect(await codigo(agendarConsulta(encaixe({ data: '2026-11-25', hora: '19:00' })))).toBe(
      'agenda_bloqueada',
    );
    await agendarConsulta(
      consulta({ pacienteId: 'pac-lucas-ferreira', medicoId: FERNANDA, hora: '09:00' }),
    );
    expect(await codigo(agendarConsulta(encaixe()))).toBe('paciente_ocupado');
  });

  it('a consulta da grade não cai sobre um encaixe; justificativa obrigatória; reagendar pela grade tira o encaixe', async () => {
    const e = await agendarConsulta(encaixe({ hora: '10:00', duracaoMin: 30 }));
    expect(await codigo(agendarConsulta(consulta({ hora: '10:00' })))).toBe('medico_ocupado');
    const grade = await horariosLivres(PAULO, '2026-11-23', 30);
    expect(grade.find((h) => h.hora === '10:00')).toMatchObject({
      livre: false,
      motivo: 'medico_ocupado',
    });

    const sem = await erroDe(agendarConsulta(encaixe({ justificativaEncaixe: '' })));
    expect(sem).toBeInstanceOf(ErroValidacao);
    expect((sem as unknown as ErroValidacao).campos.justificativaEncaixe).toBeTruthy();

    const movida = await reagendarConsulta(
      e.id,
      { ...consulta({ pacienteId: 'pac-lucas-ferreira' }), hora: '14:00' },
      e.versao,
    );
    expect(movida.encaixe).toBeUndefined();
  });
});

describe('BL-12.2 / 12.4 — lista de espera', () => {
  it('incluir: detalhado, atividade; R-LE1 sem repetir; sem médico, o departamento', async () => {
    const i = await incluirEspera(pedido({ observacao: 'Prefere ligação à tarde' }));
    expect(i).toMatchObject({
      pacienteNome: 'Lucas Ferreira',
      medicoNome: 'Dr. Paulo Mendes',
      departamentoId: 'cardiologia',
      departamentoNome: 'Cardiologia',
      situacao: 'aguardando',
      venceEm: '2027-02-07',
      diasEsperando: 0,
      versao: 1,
    });
    expect(repoAtividades.todos().at(-1)).toMatchObject({
      tipo: 'espera_incluida',
      descricao: 'Lucas Ferreira entrou na lista de espera (Dr. Paulo Mendes)',
    });
    expect(await codigo(incluirEspera(pedido()))).toBe('espera_repetida');
    const porDepto = await incluirEspera(pedido({ medicoId: '', departamentoId: 'cardiologia' }));
    expect(porDepto).toMatchObject({ medicoId: null, departamentoNome: 'Cardiologia' });
    expect(porDepto.medicoNome).toBeUndefined();
    const semDepto = await erroDe(incluirEspera(pedido({ medicoId: '', departamentoId: '' })));
    expect(semDepto).toBeInstanceOf(ErroValidacao);
    const deptoInventado = await erroDe(
      incluirEspera(pedido({ medicoId: '', departamentoId: 'xyz' })),
    );
    expect(deptoInventado).toBeInstanceOf(ErroValidacao);
  });

  it('a lista sai na ordem de chamada; por médico, entram os pedidos do departamento dele', async () => {
    await incluirEspera(pedido());
    ajustarRelogio('2026-11-09T09:00:00-03:00');
    await incluirEspera(pedido({ pacienteId: 'pac-ana-silva', prioridade: 'urgente' }));
    await incluirEspera(
      pedido({ pacienteId: 'pac-carlos-santos', medicoId: '', departamentoId: 'cardiologia' }),
    );
    await incluirEspera(pedido({ pacienteId: 'pac-carlos-santos', medicoId: FERNANDA }));
    const doPaulo = await listarEspera({ medicoId: PAULO });
    expect(doPaulo.map((i) => [i.pacienteNome, i.medicoId])).toEqual([
      ['Ana Paula Silva', PAULO],
      ['Lucas Ferreira', PAULO],
      ['Carlos Santos', null],
    ]);
    expect(
      (await listarEspera({ departamentoId: 'neurologia' })).map((i) => i.pacienteNome),
    ).toEqual(['Carlos Santos']);
    expect((await listarEspera({ pacienteId: 'pac-carlos-santos' })).length).toBe(2);
  });

  it('retirar: "outro" pede detalhe; versão conferida; não sai duas vezes; fica nas encerradas', async () => {
    const i = await incluirEspera(pedido());
    expect(await erroDe(retirarEspera(i.id, { motivo: 'outro' }, i.versao))).toBeInstanceOf(
      ErroValidacao,
    );
    expect(await erroDe(retirarEspera(i.id, { motivo: 'desistiu' }, 99))).toBeInstanceOf(
      ErroConcorrencia,
    );
    const fora = await retirarEspera(i.id, { motivo: 'desistiu' }, i.versao);
    expect(fora).toMatchObject({ situacao: 'encerrada', saida: { motivo: 'desistiu' }, versao: 2 });
    expect(repoAtividades.todos().at(-1)?.descricao).toBe(
      'Lucas Ferreira saiu da lista de espera (Desistiu)',
    );
    expect(await codigo(retirarEspera(i.id, { motivo: 'desistiu' }, 2))).toBe('espera_encerrada');
    expect(await listarEspera()).toEqual([]);
    expect((await listarEspera({ situacao: 'encerradas' })).map((x) => x.id)).toEqual([i.id]);
    expect((await listarEspera({ situacao: 'todas' })).length).toBe(1);
    // Depois de sair, pode entrar de novo.
    await incluirEspera(pedido());
  });

  it('ao agendar, os pedidos que a consulta atende saem com "agendado"', async () => {
    const doPaulo = await incluirEspera(pedido());
    const doDepto = await incluirEspera(pedido({ medicoId: '', departamentoId: 'cardiologia' }));
    const outro = await incluirEspera(pedido({ medicoId: FERNANDA }));
    const c = await agendarConsulta(
      consulta({
        pacienteId: 'pac-lucas-ferreira',
        medicoId: RAFAEL,
        hora: '14:00',
        data: '2026-11-24',
      }),
    );
    expect((await obterEspera(doPaulo.id)).situacao).toBe('aguardando');
    expect(await obterEspera(doDepto.id)).toMatchObject({
      situacao: 'encerrada',
      saida: { motivo: 'agendado', consultaId: c.id },
    });
    await agendarConsulta(consulta({ pacienteId: 'pac-lucas-ferreira' }));
    expect((await obterEspera(doPaulo.id)).saida?.motivo).toBe('agendado');
    expect((await obterEspera(outro.id)).situacao).toBe('aguardando');
  });

  it('o pedido vence depois de 90 dias e deixa de ser sugerido', async () => {
    const i = await incluirEspera(pedido());
    ajustarRelogio('2027-02-08T08:00:00-03:00');
    expect((await obterEspera(i.id)).situacao).toBe('vencida');
    expect((await listarEspera()).map((x) => x.situacao)).toEqual(['vencida']);
  });
});

describe('BL-12.3 — horário liberado (A25)', () => {
  it('cancelar libera o horário: os compatíveis em ordem; agendar um deles ocupa a vaga', async () => {
    const c = await agendarConsulta(consulta({ hora: '10:00' }));
    await incluirEspera(pedido({ pacienteId: 'pac-lucas-ferreira' }));
    await incluirEspera(
      pedido({
        pacienteId: 'pac-carlos-santos',
        prioridade: 'urgente',
        medicoId: '',
        departamentoId: 'cardiologia',
      }),
    );
    await incluirEspera(pedido({ pacienteId: 'pac-joao-pereira', periodos: ['tarde'] }));
    await incluirEspera(pedido({ pacienteId: 'pac-camila-souza', medicoId: FERNANDA }));
    expect(await listarVagasLiberadas()).toEqual([]);

    await cancelarConsulta(c.id, 'Paciente desmarcou', c.versao);
    const vagas = await listarVagasLiberadas();
    expect(vagas).toHaveLength(1);
    expect(vagas[0]).toMatchObject({
      consultaId: c.id,
      medicoId: PAULO,
      medicoNome: 'Dr. Paulo Mendes',
      inicio: '2026-11-23T13:00:00.000Z',
      causa: 'cancelada',
      compativeis: 2,
    });
    expect(vagas[0]!.sugestoes.map((s) => s.pacienteNome)).toEqual([
      'Carlos Santos',
      'Lucas Ferreira',
    ]);
    expect(await listarVagasLiberadas({ consultaId: c.id })).toHaveLength(1);
    expect(await listarVagasLiberadas({ consultaId: 'outra' })).toEqual([]);

    // O sino da Recepção avisa, sem dado clínico.
    const sino = await listarNotificacoes();
    expect(sino.itens.find((n) => n.chave.startsWith('vaga-'))).toMatchObject({
      grupo: 'agenda',
      titulo: 'Horário liberado: 2 pacientes na lista de espera',
      link: `/consultas/espera?vaga=${c.id}`,
    });

    // A Recepção liga e agenda a primeira sugestão: a vaga some e o pedido sai.
    await agendarConsulta(consulta({ pacienteId: 'pac-carlos-santos', hora: '10:00' }));
    expect(await listarVagasLiberadas()).toEqual([]);
    // Mesma prioridade e mesmo instante (relógio parado): a ordem entre eles é a do id.
    expect((await listarEspera()).map((i) => i.pacienteNome).sort()).toEqual([
      'Camila Souza',
      'João Pereira',
      'Lucas Ferreira',
    ]);
  });

  it('reagendar libera o horário de antes', async () => {
    const c = await agendarConsulta(consulta({ hora: '15:00' }));
    await incluirEspera(pedido({ periodos: ['tarde'] }));
    await reagendarConsulta(c.id, consulta({ hora: '16:00' }), c.versao);
    const [vaga] = await listarVagasLiberadas();
    expect(vaga).toMatchObject({ causa: 'reagendada', inicio: '2026-11-23T18:00:00.000Z' });
  });
});
