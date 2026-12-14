/** Fase 46 (BL-15, D49) — A26, consentimento, texto, respostas, tentativas, sino e relatório. */
import { gerarRelatorio } from '../relatorios';
import { esquemaPaciente } from '../schemas/paciente';
import type { Consulta, Lembrete, Medico, Paciente } from '../types';
import {
  canalDoPaciente,
  consentimentoAtualizado,
  dentroDaJanela,
  interpretarResposta,
  lembreteVale,
  lembretesDevidos,
  textoConsentimento,
  proximaTentativa,
  situacaoDepoisDoRetorno,
  textoLembrete,
} from '../utils/lembretes';
import { gerarNotificacoes } from '../utils/notificacoes';

// 10:00 em São Paulo.
const AGORA = new Date('2026-11-16T13:00:00.000Z');
const horas = (h: number) => new Date(AGORA.getTime() + h * 3_600_000).toISOString();

const paciente = (extra: Partial<Paciente> = {}): Paciente =>
  ({
    id: 'p1',
    criadoEm: '2026-01-01T00:00:00.000Z',
    atualizadoEm: '2026-01-01T00:00:00.000Z',
    versao: 1,
    ativo: true,
    nome: 'Ana',
    telefone: '11987654321',
    email: 'ana@exemplo.com',
    consentimentoContato: { canais: ['sms', 'email'], em: '2026-01-01T00:00:00.000Z', autor: 'R' },
    ...extra,
  }) as Paciente;

const consulta = (id: string, inicio: string, extra: Partial<Consulta> = {}): Consulta =>
  ({
    id,
    criadoEm: '2026-01-01T00:00:00.000Z',
    atualizadoEm: '2026-01-01T00:00:00.000Z',
    versao: 1,
    pacienteId: 'p1',
    medicoId: 'm1',
    departamentoId: 'cardiologia',
    inicio,
    duracaoMin: 30,
    tipo: 'retorno',
    status: 'agendada',
    motivo: 'Dor no peito',
    eventos: [],
    ...extra,
  }) as Consulta;

const pacientes = new Map([['p1', paciente()]]);

describe('R-LB1 — canal e consentimento', () => {
  it('o primeiro canal aceito, na ordem WhatsApp, SMS, e-mail, com destino', () => {
    expect(canalDoPaciente(paciente())).toBe('sms');
    expect(
      canalDoPaciente(
        paciente({
          consentimentoContato: { canais: ['whatsapp', 'email'], em: 'x', autor: 'R' },
        }),
      ),
    ).toBe('whatsapp');
    expect(
      canalDoPaciente(
        paciente({ consentimentoContato: { canais: ['email'], em: 'x', autor: 'R' }, email: '' }),
      ),
    ).toBeUndefined();
    expect(canalDoPaciente(paciente({ consentimentoContato: undefined }))).toBeUndefined();
  });

  it('mesmos canais mantêm o registro; outros canais, registro novo; nada → nada', () => {
    const antes = paciente().consentimentoContato!;
    const autor = { autor: 'Recepção' };
    expect(consentimentoAtualizado(antes, ['email', 'sms'], 'T', autor)).toBe(antes);
    expect(consentimentoAtualizado(antes, undefined, 'T', autor)).toBe(antes);
    expect(consentimentoAtualizado(antes, ['sms'], 'T', autor)).toEqual({
      canais: ['sms'],
      em: 'T',
      autor: 'Recepção',
    });
    // Revogado: fica o registro, com a lista vazia.
    expect(consentimentoAtualizado(antes, [], 'T', autor)).toEqual({
      canais: [],
      em: 'T',
      autor: 'Recepção',
    });
    expect(consentimentoAtualizado(undefined, [], 'T', autor)).toBeUndefined();
  });

  it('o texto do registro: aceita, revogado, não informado', () => {
    expect(textoConsentimento(paciente().consentimentoContato)).toBe(
      'Aceita por SMS e E-mail — registrado em 31/12/2025 por R', // 00:00 UTC = 21:00 do dia anterior
    );
    expect(
      textoConsentimento({
        canais: ['whatsapp', 'sms', 'email'],
        em: '2026-01-01T12:00:00Z',
        autor: 'R',
      }),
    ).toBe('Aceita por WhatsApp, SMS e E-mail — registrado em 01/01/2026 por R');
    expect(
      textoConsentimento({ canais: [], em: '2026-01-01T12:00:00Z', autor: 'Paciente (lembrete)' }),
    ).toBe('Não aceita lembretes — desde 01/01/2026 (Paciente (lembrete))');
    expect(textoConsentimento(undefined)).toBe('Não aceita lembretes (nenhum canal marcado)');
  });

  it('o esquema pede o destino do canal', () => {
    const base = {
      nome: 'Teste da Silva',
      identificacao: 'cpf',
      cpf: '529.982.247-25',
      dataNascimento: '1990-01-01',
      sexo: 'feminino',
      telefone: '(11) 98765-4321',
      convenio: { tipo: 'particular' },
      consentimentoLgpd: true,
    };
    const r = esquemaPaciente.safeParse({ ...base, contatoLembretes: ['email'] });
    expect(r.success).toBe(false);
    expect(r.error?.issues).toEqual([expect.objectContaining({ path: ['contatoLembretes'] })]);
    const ok = esquemaPaciente.safeParse({ ...base, contatoLembretes: ['whatsapp'] });
    expect(ok.success && ok.data.contatoLembretes).toEqual(['whatsapp']);
  });
});

describe('A26 — lembretes devidos (R-LB2)', () => {
  it('só na janela das 8h às 20h', () => {
    expect(dentroDaJanela(new Date('2026-11-16T10:59:00.000Z'))).toBe(false); // 07:59
    expect(dentroDaJanela(new Date('2026-11-16T11:00:00.000Z'))).toBe(true); // 08:00
    expect(dentroDaJanela(new Date('2026-11-16T22:59:00.000Z'))).toBe(true); // 19:59
    expect(dentroDaJanela(new Date('2026-11-16T23:00:00.000Z'))).toBe(false); // 20:00
    expect(
      lembretesDevidos(
        [consulta('c', horas(20))],
        pacientes,
        [],
        new Date('2026-11-16T23:30:00.000Z'),
      ),
    ).toEqual([]);
  });

  it('a menor antecedência alcançada; nada longe, perto demais ou sem consentimento', () => {
    const lista = [
      consulta('c48', horas(47)),
      consulta('c24', horas(23)),
      consulta('c50', horas(50)),
      consulta('c1', horas(1)),
      consulta('cx', horas(23), { status: 'cancelada' }),
      consulta('cy', horas(23), { pacienteId: 'p2' }),
    ];
    const comP2 = new Map([
      ...pacientes,
      ['p2', paciente({ id: 'p2', consentimentoContato: undefined })],
    ]);
    expect(lembretesDevidos(lista, comP2, [], AGORA)).toEqual([
      {
        consultaId: 'c48',
        pacienteId: 'p1',
        canal: 'sms',
        antecedenciaHoras: 48,
        inicioConsulta: horas(47),
      },
      {
        consultaId: 'c24',
        pacienteId: 'p1',
        canal: 'sms',
        antecedenciaHoras: 24,
        inicioConsulta: horas(23),
      },
    ]);
  });

  it('não repete; espera 12 h entre dois; reagendada nasce de novo; paciente inativo fica de fora', () => {
    const c = consulta('c', horas(23));
    const existente = {
      consultaId: 'c',
      antecedenciaHoras: 24,
      inicioConsulta: horas(23),
      criadoEm: horas(-13),
    };
    expect(lembretesDevidos([c], pacientes, [existente], AGORA)).toEqual([]);
    const de48 = { ...existente, antecedenciaHoras: 48, criadoEm: horas(-6) };
    expect(lembretesDevidos([c], pacientes, [de48], AGORA)).toEqual([]);
    expect(
      lembretesDevidos([c], pacientes, [{ ...de48, criadoEm: horas(-13) }], AGORA),
    ).toHaveLength(1);
    const outroInicio = { ...existente, inicioConsulta: horas(30) };
    expect(lembretesDevidos([c], pacientes, [outroInicio], AGORA)).toHaveLength(1);
    expect(lembretesDevidos([c], new Map([['p1', paciente({ ativo: false })]]), [], AGORA)).toEqual(
      [],
    );
    expect(lembretesDevidos([c], pacientes, [], AGORA, [48, 0])).toEqual([
      expect.objectContaining({ antecedenciaHoras: 48 }),
    ]);
  });
});

describe('BL-15.2 e BL-15.3 — texto, resposta e situação', () => {
  it('data, hora, médico, endereço e link; nunca o motivo nem o nome', () => {
    const sms = textoLembrete({
      canal: 'sms',
      medicoNome: 'Dr. Paulo Mendes',
      inicio: '2026-11-17T13:00:00.000Z',
      endereco: 'Rua A, 1',
      link: 'https://app/lembrete/x',
    });
    expect(sms.texto).toBe(
      'MediCore: lembrete da sua consulta com Dr. Paulo Mendes em 17/11/2026 às 10:00, Rua A, 1. Responda 1 para confirmar, 2 para cancelar ou SAIR para não receber mais lembretes. Para confirmar ou cancelar: https://app/lembrete/x',
    );
    expect(sms.texto).not.toMatch(/Dor|Ana/);
    const email = textoLembrete({
      canal: 'email',
      medicoNome: 'Dr. P',
      inicio: '2026-11-17T13:00:00.000Z',
      endereco: 'E',
      link: 'L',
    });
    expect(email.assunto).toBe('Lembrete da sua consulta em 17/11/2026 às 10:00');
    expect(email.texto).not.toMatch(/Responda/);
  });

  it('interpreta as respostas', () => {
    expect(interpretarResposta(' 1 ')).toBe('confirmou');
    expect(interpretarResposta('Sim, confirmo')).toBe('confirmou');
    expect(interpretarResposta('2')).toBe('cancelou');
    expect(interpretarResposta('Não')).toBe('cancelou');
    expect(interpretarResposta('SAIR')).toBe('sair');
    expect(interpretarResposta('pare!')).toBe('sair');
    expect(interpretarResposta('qual o endereço?')).toBeUndefined();
    expect(interpretarResposta('')).toBeUndefined();
  });

  it('tentativas: 5, 30 e 120 min; depois, falhou', () => {
    expect(proximaTentativa(1, AGORA)).toBe(horas(5 / 60));
    expect(proximaTentativa(3, AGORA)).toBe(horas(2));
    expect(proximaTentativa(4, AGORA)).toBeUndefined();
  });

  it('o retorno só avança; falha depois de lido não vale', () => {
    expect(situacaoDepoisDoRetorno('enviado', 'entregue')).toBe('entregue');
    expect(situacaoDepoisDoRetorno('lido', 'entregue')).toBeUndefined();
    expect(situacaoDepoisDoRetorno('entregue', 'falhou')).toBe('falhou');
    expect(situacaoDepoisDoRetorno('lido', 'falhou')).toBeUndefined();
    expect(situacaoDepoisDoRetorno('cancelado', 'lido')).toBeUndefined();
    expect(situacaoDepoisDoRetorno('pendente', 'enviado')).toBeUndefined();
    expect(lembreteVale({ inicioConsulta: horas(23) }, consulta('c', horas(23)))).toBe(true);
    expect(lembreteVale({ inicioConsulta: horas(22) }, consulta('c', horas(23)))).toBe(false);
  });
});

describe('BL-15.4 — sino e relatório', () => {
  const medico = { id: 'm1', nome: 'Paulo Mendes', ativo: true } as Medico;
  const lembrete = (extra: Partial<Lembrete>): Lembrete =>
    ({
      id: 'l1',
      consultaId: 'c',
      pacienteId: 'p1',
      canal: 'sms',
      antecedenciaHoras: 24,
      inicioConsulta: horas(23),
      situacao: 'falhou',
      tentativas: 3,
      criadoEm: horas(-1),
      atualizadoEm: horas(-1),
      versao: 2,
      ...extra,
    }) as Lembrete;

  it('o lembrete não entregue vira "ligar para o paciente", sem o nome', () => {
    const d = { consultas: [consulta('c', horas(23))], medicos: [medico] };
    const n = gerarNotificacoes({ ...d, lembretes: [lembrete({})] }, ['agenda'], AGORA);
    expect(n).toEqual([
      expect.objectContaining({
        chave: 'lembrete-l1',
        titulo: 'Lembrete não entregue: ligar para o paciente',
        link: '/consultas/c',
      }),
    ]);
    expect(JSON.stringify(n)).not.toMatch(/Ana/);
    expect(
      gerarNotificacoes(
        { ...d, lembretes: [lembrete({ situacao: 'entregue' })] },
        ['agenda'],
        AGORA,
      ),
    ).toEqual([]);
    expect(
      gerarNotificacoes(
        { ...d, lembretes: [lembrete({ inicioConsulta: horas(30) })] },
        ['agenda'],
        AGORA,
      ),
    ).toEqual([]);
  });

  it('faltas com e sem lembrete; confirmadas à parte', () => {
    const lista = [
      consulta('a', '2026-11-03T13:00:00.000Z', {
        status: 'concluida',
        confirmacao: { em: 'x', origem: 'link', canal: 'sms' },
      }),
      consulta('b', '2026-11-04T13:00:00.000Z', { status: 'faltou' }),
      consulta('c', '2026-11-05T13:00:00.000Z', { status: 'faltou' }),
      consulta('d', '2026-11-06T13:00:00.000Z', { status: 'cancelada' }),
    ];
    const r = gerarRelatorio(
      'agenda',
      { de: '2026-11-01', ate: '2026-11-10' },
      {
        consultas: lista,
        medicos: [medico],
        lembretes: [
          { consultaId: 'a', situacao: 'lido' },
          { consultaId: 'b', situacao: 'entregue' },
          { consultaId: 'c', situacao: 'falhou' },
        ],
      },
      AGORA,
    );
    expect(r.secoes.find((s) => s.id === 'faltas-lembrete')?.linhas).toEqual([
      ['Com lembrete enviado', 2, 1, 50],
      ['Sem lembrete', 1, 1, 100],
      ['Confirmadas pelo paciente', 1, 0, 0],
    ]);
  });
});
