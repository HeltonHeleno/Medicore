import { vi } from 'vitest';
import { esquemaPaciente, type EntradaPaciente } from '../schemas/paciente';
import type { Paciente } from '../types/paciente';
import {
  chaveDocumento,
  cnsValido,
  distanciaEdicao,
  formatarNumeroDocumento,
  identificacaoDe,
  mascararCns,
  normalizarNome,
  normalizarNumeroDocumento,
  numeroDocumentoValido,
  ocultarNumeroDocumento,
  semDocumentoAinda,
  semelhancaNomes,
  sugerirDuplicados,
} from '../utils/documentos';

const erros = (r: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) => Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-27T12:00:00-03:00'));
});
afterEach(() => vi.useRealTimers());

describe('CNS (A20)', () => {
  it.each(['123456789012348', '223 4567 8901 2344', '710190134117639', '944421983534647'])(
    'aceita %s',
    (n) => expect(cnsValido(n)).toBe(true),
  );
  it.each(['123456789012349', '323456789012345', '12345678901234', '000000000000000'])(
    'recusa %s',
    (n) => expect(cnsValido(n)).toBe(false),
  );
  it('formata e oculta', () => {
    expect(mascararCns('123456789012348')).toBe('123 4567 8901 2348');
    expect(mascararCns('1234')).toBe('123 4');
    expect(ocultarNumeroDocumento({ tipo: 'cns', numero: '123456789012348' })).toBe(
      '*** **** **** 2348',
    );
    expect(formatarNumeroDocumento({ tipo: 'cns', numero: '123456789012348' })).toBe(
      '123 4567 8901 2348',
    );
  });
});

describe('passaporte e RNE', () => {
  it('normaliza sem acento, pontuação e espaços', () => {
    expect(normalizarNumeroDocumento('passaporte', ' ab-12.345 6 ')).toBe('AB123456');
    expect(normalizarNumeroDocumento('rne', 'v123456-7')).toBe('V1234567');
    expect(normalizarNumeroDocumento('cpf', '529.982.247-25')).toBe('52998224725');
  });
  it('valida o formato', () => {
    expect(numeroDocumentoValido('passaporte', 'AB123456')).toBe(true);
    expect(numeroDocumentoValido('passaporte', 'AB1')).toBe(false);
    expect(numeroDocumentoValido('rne', 'V123456-7')).toBe(true);
    expect(numeroDocumentoValido('rne', 'G123456J')).toBe(true);
    expect(numeroDocumentoValido('rne', '1234567')).toBe(false);
    expect(numeroDocumentoValido('cpf', '529.982.247-25')).toBe(true);
  });
  it('oculta tudo menos os 4 últimos', () => {
    expect(ocultarNumeroDocumento({ tipo: 'passaporte', numero: 'AB123456' })).toBe('****3456');
    expect(formatarNumeroDocumento({ tipo: 'rne', numero: 'v123456-7' })).toBe('V1234567');
  });
  it('a chave de unicidade separa os tipos (R-ID1)', () => {
    expect(chaveDocumento({ tipo: 'passaporte', numero: 'ab 123456' })).toBe('passaporte:AB123456');
    expect(chaveDocumento({ tipo: 'rne', numero: 'AB123456' })).not.toBe(
      chaveDocumento({ tipo: 'passaporte', numero: 'AB123456' }),
    );
  });
});

describe('identificação', () => {
  it('lê o tipo', () => {
    expect(identificacaoDe({ cpf: '52998224725' })).toBe('cpf');
    expect(identificacaoDe({ documento: { tipo: 'cns', numero: '1' } })).toBe('cns');
    expect(identificacaoDe({ semDocumento: { motivo: 'recem_nascido' } })).toBe('sem_documento');
    expect(semDocumentoAinda({ semDocumento: { motivo: 'nao_identificado' } })).toBe(true);
    expect(semDocumentoAinda({ cpf: '52998224725' })).toBe(false);
  });
});

const base = (): EntradaPaciente => ({
  nome: 'John Smith',
  dataNascimento: '1980-02-01',
  sexo: 'masculino',
  telefone: '(11) 98765-4321',
  convenio: { tipo: 'particular' },
  consentimentoLgpd: true,
});

describe('esquemaPaciente com documento (BL-13.1)', () => {
  it('sem o campo, continua no CPF (registros antigos e testes)', () => {
    const r = esquemaPaciente.safeParse({ ...base(), cpf: '529.982.247-25' });
    expect(r.success && r.data.cpf).toBe('52998224725');
    expect(r.success && r.data.documento).toBeUndefined();
    expect(erros(esquemaPaciente.safeParse(base())).cpf).toBe('Campo obrigatório');
    expect(erros(esquemaPaciente.safeParse({ ...base(), cpf: '111' })).cpf).toBe(
      'Informe um CPF válido',
    );
  });

  it('CNS: valida o dígito e descarta o CPF que sobrou no formulário', () => {
    const r = esquemaPaciente.safeParse({
      ...base(),
      identificacao: 'cns',
      cpf: '111',
      documento: { numero: '123 4567 8901 2348' },
    });
    expect(r.success).toBe(true);
    expect(r.success && r.data.cpf).toBeUndefined();
    expect(r.success && r.data.documento).toEqual({ tipo: 'cns', numero: '123456789012348' });
    expect(
      erros(
        esquemaPaciente.safeParse({
          ...base(),
          identificacao: 'cns',
          documento: { numero: '123456789012349' },
        }),
      )['documento.numero'],
    ).toBe('Informe um CNS válido (15 dígitos)');
  });

  it('passaporte exige o país emissor', () => {
    const sem = esquemaPaciente.safeParse({
      ...base(),
      identificacao: 'passaporte',
      documento: { numero: 'ab123456' },
    });
    expect(erros(sem)['documento.paisEmissor']).toBe('Campo obrigatório');
    const com = esquemaPaciente.safeParse({
      ...base(),
      identificacao: 'passaporte',
      documento: { numero: 'ab123456', paisEmissor: '  Estados   Unidos ' },
    });
    expect(com.success && com.data.documento).toEqual({
      tipo: 'passaporte',
      numero: 'AB123456',
      paisEmissor: 'Estados Unidos',
    });
    expect(
      erros(esquemaPaciente.safeParse({ ...base(), identificacao: 'rne', documento: {} }))[
        'documento.numero'
      ],
    ).toBe('Campo obrigatório');
    expect(
      erros(
        esquemaPaciente.safeParse({
          ...base(),
          identificacao: 'rne',
          documento: { numero: '1234567' },
        }),
      )['documento.numero'],
    ).toMatch(/RNE/);
  });

  it('sem documento: motivo obrigatório; "outro" pede a descrição; telefone opcional', () => {
    expect(
      erros(esquemaPaciente.safeParse({ ...base(), identificacao: 'sem_documento' }))[
        'semDocumento.motivo'
      ],
    ).toBe('Selecione uma opção');
    expect(
      erros(
        esquemaPaciente.safeParse({
          ...base(),
          identificacao: 'sem_documento',
          semDocumento: { motivo: 'outro', descricao: ' ' },
        }),
      )['semDocumento.descricao'],
    ).toBe('Campo obrigatório');
    expect(
      erros(
        esquemaPaciente.safeParse({
          ...base(),
          identificacao: 'sem_documento',
          semDocumento: { motivo: 'outro', descricao: 'x'.repeat(501), horaNascimento: '25:00' },
        }),
      ),
    ).toMatchObject({
      'semDocumento.descricao': 'Use no máximo 500 caracteres',
      'semDocumento.horaNascimento': 'Informe um horário válido (HH:mm)',
    });
    const r = esquemaPaciente.safeParse({
      ...base(),
      telefone: '',
      identificacao: 'sem_documento',
      semDocumento: {
        motivo: 'nao_identificado',
        descricao: ' tatuagem   no braço ',
        idadeEstimada: true,
      },
    });
    expect(r.success && r.data).toMatchObject({
      telefone: '',
      semDocumento: {
        motivo: 'nao_identificado',
        descricao: 'tatuagem no braço',
        idadeEstimada: true,
      },
    });
    expect(
      erros(esquemaPaciente.safeParse({ ...base(), cpf: '529.982.247-25', telefone: '' })).telefone,
    ).toBe('Campo obrigatório');
  });

  it('recém-nascido: responsável sem CPF e hora do nascimento', () => {
    const r = esquemaPaciente.safeParse({
      ...base(),
      nome: 'RN de Maria Souza',
      dataNascimento: '2026-10-27',
      telefone: '',
      identificacao: 'sem_documento',
      semDocumento: { motivo: 'recem_nascido', horaNascimento: '08:15' },
      responsavel: { nome: 'Maria Souza', cpf: '', parentesco: 'Mãe', telefone: '11987654321' },
    });
    expect(r.success).toBe(true);
    expect(r.success && r.data.responsavel?.cpf).toBeUndefined();
    expect(r.success && r.data.semDocumento?.horaNascimento).toBe('08:15');
  });
});

// ───────────────────────── A20 ─────────────────────────

const pac = (p: Partial<Paciente> & { id: string; nome: string }): Paciente =>
  ({
    dataNascimento: '1990-01-01',
    ativo: true,
    ...p,
  }) as Paciente;

describe('A20 — sugerir duplicados', () => {
  it('normaliza nomes sem acento e compara', () => {
    expect(normalizarNome('  José  da SILVA-Júnior ')).toBe('jose da silva junior');
    expect(distanciaEdicao('', 'abc')).toBe(3);
    expect(distanciaEdicao('abc', '')).toBe(3);
    expect(distanciaEdicao('kitten', 'sitting')).toBe(3);
    expect(semelhancaNomes('João Silva', 'Joao Silva')).toBe(1);
    expect(semelhancaNomes('', '')).toBe(1);
  });

  it('documento igual vem primeiro; nome parecido com a mesma data depois', () => {
    const alvo = pac({ id: 'a', nome: 'João da Silva', cpf: '52998224725' });
    const todos = [
      alvo,
      pac({ id: 'b', nome: 'Joao da Silva' }),
      pac({ id: 'c', nome: 'Outro Nome', cpf: '52998224725' }),
      pac({ id: 'd', nome: 'João da Silva', dataNascimento: '1991-01-01' }),
      pac({ id: 'e', nome: 'Maria Souza' }),
      pac({ id: 'f', nome: 'João da Silv' }),
    ];
    const r = sugerirDuplicados(alvo, todos);
    expect(r.map((s) => s.pacienteId)).toEqual(['c', 'b', 'f']);
    expect(r[0]).toEqual({ pacienteId: 'c', motivo: 'documento', semelhanca: 1 });
    expect(r[1]!.motivo).toBe('nome_nascimento');
  });

  it('documento de outro tipo, nome social e cadastros já unidos', () => {
    const alvo = pac({
      id: 'a',
      nome: 'Ana Lima',
      documento: { tipo: 'passaporte', numero: 'AB123456' },
    });
    const r = sugerirDuplicados(alvo, [
      pac({ id: 'b', nome: 'X Y', documento: { tipo: 'passaporte', numero: 'ab123456' } }),
      pac({ id: 'c', nome: 'X Y', documento: { tipo: 'rne', numero: 'AB123456' } }),
      pac({ id: 'd', nome: 'Carla Lima', nomeSocial: 'Ana Lima' }),
      pac({ id: 'e', nome: 'Ana Lima', unidoA: { pacienteId: 'z', em: '' } }),
    ]);
    expect(r.map((s) => s.pacienteId)).toEqual(['b', 'd']);
    const social = sugerirDuplicados(pac({ id: 'x', nome: 'Carla Lima', nomeSocial: 'Ana Lima' }), [
      pac({ id: 'y', nome: 'Ana Lima' }),
    ]);
    expect(social).toHaveLength(1);
  });

  it('gêmeos: mesma mãe e nomes diferentes ficam de fora; o mesmo nome continua', () => {
    const alvo = pac({ id: 'a', nome: 'Pedro Souza', maeId: 'm', dataNascimento: '2026-10-27' });
    const r = sugerirDuplicados(alvo, [
      pac({ id: 'b', nome: 'Paulo Souza', maeId: 'm', dataNascimento: '2026-10-27' }),
      pac({ id: 'c', nome: 'Pedro Souza', maeId: 'm', dataNascimento: '2026-10-27' }),
      pac({ id: 'd', nome: 'Pedro Sousa', maeId: 'outra', dataNascimento: '2026-10-27' }),
    ]);
    expect(r.map((s) => s.pacienteId)).toEqual(['c', 'd']);
  });
});

describe('esquemaPaciente — validar de novo dá o mesmo resultado', () => {
  it.each([
    { identificacao: 'cns', documento: { numero: '123 4567 8901 2348' } },
    { identificacao: 'passaporte', documento: { numero: 'ab123456', paisEmissor: 'Peru' } },
    { identificacao: 'sem_documento', semDocumento: { motivo: 'recem_nascido' }, telefone: '' },
    { cpf: '529.982.247-25' },
  ] as Partial<EntradaPaciente>[])('%o', (extra) => {
    const r1 = esquemaPaciente.parse({ ...base(), ...extra });
    const r2 = esquemaPaciente.parse({ ...r1, consentimentoLgpd: true } as EntradaPaciente);
    expect(r2).toEqual(r1);
  });
});
