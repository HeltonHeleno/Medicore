import type { Paciente } from '../types/paciente';
import {
  camposUnidos,
  campoDiverge,
  conflitosDaUniao,
  escolhasPadrao,
  resumoDaUniao,
  somarTextos,
  valorDoCampo,
  type RegistrosDoPaciente,
} from '../utils/uniao';

const pac = (p: Partial<Paciente>): Paciente =>
  ({
    id: 'x',
    nome: 'Fulano de Tal',
    dataNascimento: '1990-01-01',
    sexo: 'masculino',
    telefone: '',
    convenio: { tipo: 'particular' },
    ativo: true,
    criadoEm: '',
    atualizadoEm: '',
    versao: 1,
    ...p,
  }) as Paciente;

describe('união — campos (BL-13.4)', () => {
  const antigo = pac({
    id: 'a',
    nome: 'João da Silva',
    cpf: '52998224725',
    telefone: '11987654321',
    alergias: 'Dipirona',
    observacoes: 'Prefere manhã',
    consentimentoLgpd: { aceito: true, em: '2025-01-01T00:00:00Z' },
  });
  const ni = pac({
    id: 'b',
    nome: 'Não identificado 0001',
    semDocumento: { motivo: 'nao_identificado', descricao: 'Tatuagem' },
    alergias: 'dipirona',
    tipoSanguineo: 'O+',
    obito: { em: '2026-01-01T00:00:00Z', referencia: { tipo: 'atendimento', id: 'at' } },
  });

  it('padrão: o que fica, a não ser que esteja vazio; documento vence "sem documento"', () => {
    expect(escolhasPadrao(antigo, ni)).toMatchObject({
      nome: 'manter',
      identificacao: 'manter',
      tipoSanguineo: 'outro',
      telefone: 'manter',
    });
    expect(escolhasPadrao(ni, antigo)).toMatchObject({ identificacao: 'outro', telefone: 'outro' });
  });

  it('soma alergias sem repetir e preserva consentimento e óbito', () => {
    const { mudancas, identificacaoDoOutro } = camposUnidos(antigo, ni);
    expect(mudancas).toMatchObject({
      nome: 'João da Silva',
      cpf: '52998224725',
      tipoSanguineo: 'O+',
      alergias: 'Dipirona',
      observacoes: 'Prefere manhã',
      consentimentoLgpd: { aceito: true, em: '2025-01-01T00:00:00Z' },
      obito: ni.obito,
    });
    expect(mudancas.semDocumento).toBeUndefined();
    expect(identificacaoDoOutro).toBe(false);
  });

  it('identificação do outro: o documento passa e o "sem documento" sai', () => {
    const { mudancas, identificacaoDoOutro } = camposUnidos(ni, antigo, { nome: 'outro' });
    expect(mudancas).toMatchObject({ nome: 'João da Silva', cpf: '52998224725' });
    expect(mudancas.semDocumento).toBeUndefined();
    expect(identificacaoDoOutro).toBe(true);
    const manterSem = camposUnidos(ni, pac({ id: 'c', semDocumento: { motivo: 'outro' } }));
    expect(manterSem.mudancas.semDocumento).toEqual(ni.semDocumento);
    expect(manterSem.identificacaoDoOutro).toBe(false);
  });

  it('compara campos', () => {
    expect(valorDoCampo(ni, 'identificacao')).toEqual(ni.semDocumento);
    expect(campoDiverge(antigo, ni, 'nome')).toBe(true);
    expect(campoDiverge(antigo, ni, 'sexo')).toBe(false);
    expect(somarTextos(undefined, ' ')).toBeUndefined();
    expect(somarTextos('A', 'B')).toBe('A · B');
  });
});

const vazio = (): RegistrosDoPaciente => ({
  consultas: [],
  internacoes: [],
  atendimentos: [],
  dispensacoes: [],
  solicitacoes: [],
  filhos: [],
});

describe('união — conflitos e resumo', () => {
  it('sem nada em comum não há conflito', () => {
    expect(conflitosDaUniao(vazio(), vazio())).toEqual([]);
  });

  it('E-14: internação ativa nos dois; atendimento e pedido de leito abertos nos dois', () => {
    const a = {
      ...vazio(),
      internacoes: [{ id: 'i1', status: 'ativa' }],
      atendimentos: [{ id: 'at1', status: 'em_observacao' }],
      solicitacoes: [{ id: 's1', status: 'pendente' }],
    };
    const b = {
      ...vazio(),
      internacoes: [
        { id: 'i0', status: 'encerrada' },
        { id: 'i2', status: 'ativa' },
      ],
      atendimentos: [{ id: 'at2', status: 'aguardando_triagem' }],
      solicitacoes: [{ id: 's2', status: 'reservada' }],
    };
    expect(conflitosDaUniao(a, b)).toEqual([
      { tipo: 'internacao_ativa', manter: 'i1', outro: 'i2' },
      { tipo: 'atendimento_aberto', manter: 'at1', outro: 'at2' },
      { tipo: 'solicitacao_aberta', manter: 's1', outro: 's2' },
    ]);
    expect(
      conflitosDaUniao(a, { ...b, internacoes: [{ id: 'i0', status: 'encerrada' }] }).map(
        (c) => c.tipo,
      ),
    ).not.toContain('internacao_ativa');
  });

  it('consultas agendadas que se cruzam', () => {
    const c = (id: string, inicio: string, status = 'agendada') => ({
      id,
      status,
      inicio,
      duracaoMin: 30,
    });
    const a = { ...vazio(), consultas: [c('c1', '2026-11-01T13:00:00Z')] };
    const b = {
      ...vazio(),
      consultas: [
        c('c2', '2026-11-01T13:30:00Z'),
        c('c3', '2026-11-01T13:15:00Z', 'cancelada'),
        c('c4', '2026-11-01T12:45:00Z'),
      ],
      dispensacoes: [{ id: 'd' }],
      filhos: [{ id: 'f' }],
    };
    expect(conflitosDaUniao(a, b)).toEqual([
      { tipo: 'consultas_sobrepostas', manter: 'c1', outro: 'c4' },
    ]);
    expect(resumoDaUniao(b)).toEqual({
      consultas: 3,
      internacoes: 0,
      atendimentos: 0,
      dispensacoes: 1,
      solicitacoes: 0,
      filhos: 1,
    });
  });
});
