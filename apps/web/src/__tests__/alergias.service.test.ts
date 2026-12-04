/**
 * Fase 33 (BL-18) — Alergias estruturadas nos serviços (modo navegador): registrar, inativar,
 * "sem alergias", revisar o texto antigo, a lista a revisar, os resumos das telas e o A18 na
 * dispensação (com o segundo profissional na anafilaxia).
 */
import {
  ErroConcorrencia,
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
} from '@medicore/dominio/erros';
import { repoPacientes } from '../services/colecoes';
import {
  inativarAlergia,
  marcarSemAlergias,
  pacientesComAlergiasARevisar,
  registrarAlergia,
  revisarAlergias,
} from '../services/alergias';
import { dispensar, verificarAlergia } from '../services/farmacia';
import { internar, obterInternacao } from '../services/leitos';
import { listarPacientes } from '../services/pacientes';
import {
  agoraIso,
  esperarConsistente,
  leitoLivre,
  medicoClinico,
  pacienteLivre,
  prepararOperacoes,
} from './utils/operacoes';
import { erroDe } from './utils/servicos';

prepararOperacoes('2026-11-10T10:30:00-03:00');

const AMOXICILINA = 'med-amoxicilina-500';
const IBUPROFENO = 'med-ibuprofeno-600';

const penicilinas = {
  substancia: { codigo: 'classe:penicilinas', nome: 'Penicilinas' },
  tipo: 'medicamento',
  gravidade: 'anafilaxia',
  origem: 'confirmada',
  reacao: 'Edema de glote',
} as const;

const versao = (id: string) => repoPacientes.obter(id)!.versao;

async function internado() {
  const p = pacienteLivre();
  const int = await internar({
    pacienteId: p.id,
    origem: 'eletiva',
    precaucao: 'padrao',
    leitoId: leitoLivre('enfermaria', { isolamento: false }).id,
    medicoResponsavelId: medicoClinico().id,
    motivo: 'Pneumonia',
    inicio: agoraIso(),
  });
  return { p: repoPacientes.obter(p.id)!, int };
}

describe('BL-18.1–18.3 — registrar, inativar e "sem alergias"', () => {
  it('registra, recusa repetida (R-AL1), inativa com motivo (R-AL3)', async () => {
    const p = pacienteLivre();
    const r = await registrarAlergia(p.id, penicilinas, p.versao);
    expect(r.versao).toBe(p.versao + 1);
    expect(r.alergiasLista).toEqual([
      expect.objectContaining({
        substancia: penicilinas.substancia,
        gravidade: 'anafilaxia',
        reacao: 'Edema de glote',
        situacao: 'ativa',
      }),
    ]);
    expect(await erroDe(registrarAlergia(p.id, penicilinas, r.versao))).toMatchObject({
      codigo: 'alergia_repetida',
    });
    expect(await erroDe(registrarAlergia(p.id, penicilinas, p.versao))).toBeInstanceOf(
      ErroConcorrencia,
    );
    expect(
      await erroDe(registrarAlergia(p.id, { ...penicilinas, gravidade: '' as never }, r.versao)),
    ).toBeInstanceOf(ErroValidacao);
    const id = r.alergiasLista![0]!.id;
    expect(await erroDe(inativarAlergia(p.id, id, { motivo: 'x' }, r.versao))).toBeInstanceOf(
      ErroValidacao,
    );
    const i = await inativarAlergia(p.id, id, { motivo: 'Teste de provocação negativo' }, r.versao);
    expect(i.alergiasLista![0]).toMatchObject({
      situacao: 'inativa',
      inativacao: { motivo: 'Teste de provocação negativo' },
    });
    expect(
      await erroDe(inativarAlergia(p.id, 'nao', { motivo: 'Motivo qualquer' }, i.versao)),
    ).toBeInstanceOf(ErroNaoEncontrado);
  });

  it('"sem alergias conhecidas" só sem alergia ativa; some ao registrar (R-AL2)', async () => {
    const p = pacienteLivre();
    expect(p.alergias).toBeUndefined();
    const s = await marcarSemAlergias(p.id, p.versao);
    expect(s.semAlergiasConhecidas).toMatchObject({ autor: expect.any(String) });
    const r = await registrarAlergia(p.id, penicilinas, s.versao);
    expect(r.semAlergiasConhecidas).toBeUndefined();
    expect(await erroDe(marcarSemAlergias(p.id, r.versao))).toBeInstanceOf(ErroConflito);
    const lista = await listarPacientes({ busca: p.nome });
    expect(lista.itens.find((x) => x.id === p.id)?.temAlergias).toBe(true);
  });

  it('cadastro unido a outro não recebe alergias', async () => {
    const p = pacienteLivre();
    repoPacientes.atualizar(p.id, { unidoA: { pacienteId: 'x', em: agoraIso() } });
    expect(await erroDe(registrarAlergia(p.id, penicilinas, versao(p.id)))).toMatchObject({
      codigo: 'paciente_inativo',
    });
  });
});

describe('BL-18.4 — revisar o texto antigo', () => {
  it('a lista mostra os cadastros com texto; a revisão grava os itens e tira da lista', async () => {
    const antes = await pacientesComAlergiasARevisar();
    const alvo = antes.find((x) => x.texto.includes('Penicilina'))!;
    expect(alvo).toBeDefined();
    expect(antes.every((x) => repoPacientes.obter(x.id)!.ativo)).toBe(true);
    const p = repoPacientes.obter(alvo.id)!;
    const revisado = await revisarAlergias(
      p.id,
      { itens: [{ ...penicilinas, gravidade: 'grave' }] },
      p.versao,
    );
    expect(revisado.alergiasRevisadas).toBeDefined();
    expect(revisado.alergias).toBe(p.alergias); // o texto fica, para o histórico
    expect(revisado.alergiasLista).toEqual([expect.objectContaining({ doTextoAntigo: true })]);
    expect((await pacientesComAlergiasARevisar()).map((x) => x.id)).not.toContain(p.id);
    expect(await erroDe(revisarAlergias(p.id, { itens: [] }, revisado.versao))).toBeInstanceOf(
      ErroConflito,
    );
  });
});

describe('A18 e as telas', () => {
  it('internação mostra as registradas; "sem alergias" ≠ não informadas', async () => {
    const { p, int } = await internado();
    expect(await obterInternacao(int.id)).not.toHaveProperty('pacienteAlergias');
    const s = await marcarSemAlergias(p.id, versao(p.id));
    expect(await obterInternacao(int.id)).toMatchObject({ pacienteSemAlergias: true });
    await registrarAlergia(p.id, penicilinas, s.versao);
    const d = await obterInternacao(int.id);
    expect(d).toMatchObject({ pacienteAlergias: 'Penicilinas' });
    expect(d).not.toHaveProperty('pacienteSemAlergias');
    esperarConsistente();
  });

  it('dispensação: classe pega a amoxicilina; anafilaxia pede o segundo profissional', async () => {
    const { p } = await internado();
    await registrarAlergia(p.id, penicilinas, versao(p.id));
    expect(await verificarAlergia(p.id, AMOXICILINA)).toMatchObject({
      origem: 'codigo',
      campo: 'classe',
      gravidade: 'anafilaxia',
    });
    expect(await verificarAlergia(p.id, IBUPROFENO)).toBeNull();
    const pedido = (alerta: Record<string, unknown>) => ({
      pacienteId: p.id,
      medicoSolicitanteId: medicoClinico().id,
      itens: [{ medicamentoId: AMOXICILINA, quantidade: 2 }],
      alertasConfirmados: [
        {
          tipo: 'alergia',
          medicamentoId: AMOXICILINA,
          justificativa: 'Dessensibilização prescrita',
          ...alerta,
        },
      ] as never,
    });
    const erro = await erroDe(dispensar(pedido({})));
    expect(erro).toBeInstanceOf(ErroValidacao);
    expect((erro as unknown as ErroValidacao).campos).toHaveProperty('itens.0.segundoProfissional');
    const d = await dispensar(pedido({ segundoProfissional: 'Enf. Carla Souza' }));
    expect(d.alertasConfirmados[0]).toMatchObject({
      termo: 'Penicilinas',
      segundoProfissional: 'Enf. Carla Souza',
    });
    esperarConsistente();
  });
});
