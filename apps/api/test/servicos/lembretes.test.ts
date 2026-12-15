/** Porte de `apps/web/src/__tests__/lembretes.service.test.ts` (Fase 46): mesmas asserções, contra a API. */
import { ErroValidacao } from '@medicore/dominio/erros';
import type { EntradaPaciente } from '@medicore/dominio/schemas/paciente';
import { ajustarRelogio, erroDe, usarApi } from '../apoio/cliente';

const { cliente } = usarApi('2026-11-16T10:00:00-03:00');
const { atualizarPaciente, criarPaciente } = cliente;

const entrada = (extra: Partial<EntradaPaciente> = {}): EntradaPaciente => ({
  nome: 'Teste Lembrete',
  cpf: '529.982.247-25',
  dataNascimento: '1990-01-01',
  sexo: 'feminino',
  telefone: '(11) 98765-4321',
  email: 'teste@exemplo.com',
  convenio: { tipo: 'particular' },
  consentimentoLgpd: true,
  ...extra,
});

describe('BL-15.1 — consentimento de contato (R-LB1)', () => {
  it('grava os canais com data e autor; os mesmos canais mantêm o registro; vazio revoga', async () => {
    const p = await criarPaciente(entrada({ contatoLembretes: ['sms', 'email'] }));
    expect(p.consentimentoContato).toMatchObject({
      canais: ['sms', 'email'],
      em: '2026-11-16T13:00:00.000Z',
      autor: expect.any(String),
    });
    expect(p).not.toHaveProperty('contatoLembretes');
    ajustarRelogio('2026-11-16T11:00:00-03:00');
    const igual = await atualizarPaciente(
      p.id,
      entrada({ contatoLembretes: ['email', 'sms'] }),
      p.versao,
    );
    expect(igual.consentimentoContato?.em).toBe('2026-11-16T13:00:00.000Z');
    const revogado = await atualizarPaciente(p.id, entrada({ contatoLembretes: [] }), igual.versao);
    expect(revogado.consentimentoContato).toMatchObject({
      canais: [],
      em: '2026-11-16T14:00:00.000Z',
    });
  });

  it('sem nenhum canal, nada é gravado; o canal precisa do destino', async () => {
    const p = await criarPaciente(entrada({ contatoLembretes: [] }));
    expect(p.consentimentoContato).toBeUndefined();
    const e = await erroDe(
      criarPaciente(entrada({ cpf: '111.444.777-35', email: '', contatoLembretes: ['email'] })),
    );
    expect(e).toBeInstanceOf(ErroValidacao);
    expect((e as unknown as ErroValidacao).campos.contatoLembretes).toBe(
      'Para lembrar por e-mail, informe o e-mail do paciente.',
    );
  });
});
