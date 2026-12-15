/**
 * Fase 48 (BL-21, D51) — Prescrição no modo navegador: prescrever (o médico escolhido assina),
 * os alertas, aprazar (A21), checar, o plano do plantão, a dispensação pela prescrição, a alta que
 * encerra e a alta desfeita que reabre, assumir, renovar, a dose máxima no cadastro e o sino (A12).
 */
import { repoAtividades } from '../services/colecoes';
import {
  repoDispensacoes,
  repoInternacoes,
  repoLotes,
  repoMedicamentos,
  repoPrescricoes,
} from '../services/colecoes-operacoes';
import { criarMedicamento, dispensar, editarMedicamento } from '../services/farmacia';
import { darAlta, desfazerAlta } from '../services/leitos';
import { listarNotificacoes } from '../services/notificacoes';
import {
  administrar,
  ajustarHorario,
  aprazarItem,
  assumir,
  listarPrescricoes,
  obterPrescricao,
  planoDeCuidados,
  prescrever,
  renovar,
  sugestaoDispensacao,
  suspenderItem,
} from '../services/prescricao';
import type { Internacao, Medicamento } from '@medicore/dominio/types';
import { agora } from '@medicore/dominio/utils/relogio';
import { esperarConsistente, prepararOperacoes } from './utils/operacoes';
import { ajustarRelogio, erroDe } from './utils/servicos';

prepararOperacoes('2026-11-10T10:30:00-03:00');

const ativa = (): Internacao =>
  repoInternacoes
    .todos()
    .filter((i) => i.status === 'ativa')
    .sort((a, b) => a.id.localeCompare(b.id))[0]!;

/** Medicamentos ativos com saldo, não controlados. */
const comEstoque = (): Medicamento[] => {
  const ids = new Set(
    repoLotes
      .todos()
      .filter((l) => l.quantidadeAtual > 50)
      .map((l) => l.medicamentoId),
  );
  return repoMedicamentos
    .todos()
    .filter((m) => m.ativo && ids.has(m.id) && !m.controlado)
    .sort((a, b) => a.id.localeCompare(b.id));
};

const item = (medicamentoId: string, extra: Record<string, unknown> = {}) => ({
  medicamentoId,
  dose: 500,
  unidade: 'mg' as const,
  via: 'oral' as const,
  frequencia: { tipo: 'intervalo' as const, horas: 8 },
  ...extra,
});

async function prescreverPadrao() {
  const int = ativa();
  const [m1, m2] = comEstoque();
  const p = await prescrever(
    {
      internacaoId: int.id,
      medicoId: int.medicoResponsavelId,
      itens: [
        item(m1!.id),
        item(m2!.id, { frequencia: { tipo: 'se_necessario', condicao: 'dor' } }),
      ],
    },
    {},
  );
  return { p, int, m1: m1!, m2: m2! };
}

describe('prescrever (BL-21.1, D51)', () => {
  it('assina com o médico escolhido; vale 24 h; uma ativa por internação; atividade', async () => {
    const { p, int } = await prescreverPadrao();
    expect(p).toMatchObject({
      internacaoId: int.id,
      medicoId: int.medicoResponsavelId,
      responsavelId: int.medicoResponsavelId,
      situacaoAtual: 'ativa',
      validaAte: new Date(agora().getTime() + 24 * 3600_000).toISOString(),
    });
    expect(p.leitoCodigo).toBeTruthy();
    expect(repoAtividades.todos().some((a) => a.tipo === 'prescricao_assinada')).toBe(true);
    expect(
      await erroDe(
        prescrever(
          {
            internacaoId: int.id,
            medicoId: int.medicoResponsavelId,
            itens: [item(p.itens[0]!.medicamentoId)],
          },
          {},
        ),
      ),
    ).toMatchObject({ codigo: 'prescricao_ativa' });
    expect(await listarPrescricoes(int.id)).toHaveLength(1);
  });

  it('sem médico, item repetido, internação encerrada e medicamento inativo', async () => {
    const int = ativa();
    const [m] = comEstoque();
    expect(
      (await erroDe(prescrever({ internacaoId: int.id, itens: [item(m!.id)] }, {}))).campos,
    ).toHaveProperty('medicoId');
    expect(
      (
        await erroDe(
          prescrever(
            {
              internacaoId: int.id,
              medicoId: int.medicoResponsavelId,
              itens: [item(m!.id), item(m!.id)],
            },
            {},
          ),
        )
      ).campos,
    ).toHaveProperty(['itens.1.medicamentoId']);
    const encerrada = repoInternacoes.todos().find((i) => i.status === 'encerrada')!;
    expect(
      await erroDe(
        prescrever(
          { internacaoId: encerrada.id, medicoId: int.medicoResponsavelId, itens: [item(m!.id)] },
          {},
        ),
      ),
    ).toMatchObject({ codigo: 'transicao_invalida' });
    const inativo = repoMedicamentos.todos().find((x) => !x.ativo);
    if (inativo) {
      expect(
        await erroDe(
          prescrever(
            { internacaoId: int.id, medicoId: int.medicoResponsavelId, itens: [item(inativo.id)] },
            {},
          ),
        ),
      ).toMatchObject({ codigo: 'medicamento_inativo' });
    }
  });

  it('dose máxima no cadastro (farmácia) e a justificativa na prescrição', async () => {
    const int = ativa();
    const [m] = comEstoque();
    const editado = await editarMedicamento(
      m!.id,
      {
        nome: m!.nome,
        principioAtivo: m!.principioAtivo,
        concentracao: m!.concentracao,
        forma: m!.forma,
        unidade: m!.unidade,
        estoqueMinimo: m!.estoqueMinimo,
        ...(m!.unidadesPorEmbalagem ? { unidadesPorEmbalagem: m!.unidadesPorEmbalagem } : {}),
        doseMaximaValor: 1,
        doseMaximaUnidade: 'g',
      } as never,
      m!.versao,
    );
    expect(editado.doseMaxima).toEqual({ valor: 1, unidade: 'g' });
    const novo = await criarMedicamento({
      nome: 'Teste Dose',
      principioAtivo: 'Princípio de teste',
      concentracao: '1 mg',
      forma: 'comprimido',
      unidade: 'comprimido',
      estoqueMinimo: 0,
      doseMaximaValor: '2,5'.replace(',', '.'),
      doseMaximaUnidade: 'mg',
    } as never);
    expect(novo.doseMaxima).toEqual({ valor: 2.5, unidade: 'mg' });
    const base = { internacaoId: int.id, medicoId: int.medicoResponsavelId };
    expect(
      (await erroDe(prescrever({ ...base, itens: [item(m!.id, { dose: 2, unidade: 'g' })] }, {})))
        .campos,
    ).toHaveProperty(['itens.0.justificativaDose']);
    const p = await prescrever(
      {
        ...base,
        itens: [item(m!.id, { dose: 2, unidade: 'g', justificativaDose: 'Dose de ataque' })],
      },
      {},
    );
    expect(p.itens[0]!.alertas.doseMaxima?.maxima).toBe('1 g');
  });
});

describe('aprazar, checar e o plano (BL-21.2, BL-21.3)', () => {
  it('A21, a checagem e o plano do plantão; o atraso vai para o sino (A12)', async () => {
    const { p } = await prescreverPadrao();
    const [i1, i2] = p.itens;
    let x = await aprazarItem(p.id, i1!.id, '2026-11-10T14:00:00.000Z', p.versao);
    const horarios = x.itens[0]!.aprazamento!.horarios;
    expect(horarios).toEqual([
      '2026-11-10T14:00:00.000Z',
      '2026-11-10T22:00:00.000Z',
      '2026-11-11T06:00:00.000Z',
    ]);
    let plano = await planoDeCuidados();
    expect(plano.plantao.nome).toBe('diurno');
    // Diurno (7h–19h): só a das 11:00; as outras são do noturno.
    expect(plano.doses.filter((d) => d.prescricaoId === p.id).map((d) => d.situacao)).toEqual([
      'pendente',
    ]);
    expect(plano.seNecessario.some((s) => s.itemId === i2!.id)).toBe(true);
    // Outro setor: nada.
    expect((await planoDeCuidados('setor-que-nao-existe')).doses).toEqual([]);

    // 1h10 depois do horário: atrasada, no sino da enfermagem.
    ajustarRelogio('2026-11-10T12:10:00-03:00');
    const sino = await listarNotificacoes();
    expect(
      sino.itens.some((n) => n.grupo === 'aprazamento' && n.link === '/leitos/aprazamento'),
    ).toBe(true);

    x = await administrar(
      p.id,
      i1!.id,
      { horario: horarios[0], situacao: 'administrado' },
      x.versao,
    );
    plano = await planoDeCuidados();
    expect(plano.doses.find((d) => d.horario === horarios[0])).toMatchObject({
      situacao: 'administrado',
    });
    expect(
      await erroDe(
        administrar(p.id, i1!.id, { horario: horarios[0], situacao: 'administrado' }, x.versao),
      ),
    ).toMatchObject({ codigo: 'dose_registrada' });
    expect(
      await erroDe(
        administrar(p.id, i1!.id, { horario: horarios[1], situacao: 'administrado' }, p.versao),
      ),
    ).toBeInstanceOf(Error);
    x = await administrar(
      p.id,
      i1!.id,
      { horario: horarios[1], situacao: 'adiado', adiadoPara: '2026-11-10T23:00:00.000Z' },
      x.versao,
    );
    x = await ajustarHorario(
      p.id,
      i1!.id,
      { de: horarios[2]!, para: '2026-11-11T07:00:00.000Z', motivo: 'Exame de imagem' },
      x.versao,
    );
    expect(x.itens[0]!.aprazamento!.ajustes).toHaveLength(1);
    x = await administrar(p.id, i2!.id, { situacao: 'administrado' }, x.versao);
    x = await suspenderItem(p.id, i1!.id, 'Afebril há 24 h', x.versao);
    expect(x.itens[0]!.suspensao?.motivo).toBe('Afebril há 24 h');
    expect((await planoDeCuidados()).doses.filter((d) => d.prescricaoId === p.id)).toEqual([]);
    esperarConsistente();
  });
});

describe('renovar e assumir (R-RX1, D51)', () => {
  it('renovar continua o aprazamento; assumir troca o responsável; vence sozinha', async () => {
    const { p, int, m1 } = await prescreverPadrao();
    const ap = await aprazarItem(p.id, p.itens[0]!.id, '2026-11-10T14:00:00.000Z', p.versao);
    const outro = repoInternacoes
      .todos()
      .find((i) => i.medicoResponsavelId !== int.medicoResponsavelId)!.medicoResponsavelId;
    const assumida = await assumir(p.id, ap.versao, outro);
    expect(assumida).toMatchObject({ responsavelId: outro, medicoId: int.medicoResponsavelId });
    expect(await erroDe(assumir(p.id, assumida.versao, outro))).toMatchObject({
      codigo: 'prescricao_inativa',
    });
    expect((await erroDe(assumir(p.id, assumida.versao))).campos).toHaveProperty('medicoId');

    // Perto do fim da validade, o médico renova.
    ajustarRelogio('2026-11-11T09:30:00-03:00');
    const nova = await renovar(
      p.id,
      { internacaoId: int.id, medicoId: outro, itens: [item(m1.id)] },
      {},
      assumida.versao,
    );
    expect(nova).toMatchObject({ renovadaDe: p.id, medicoId: outro });
    expect(nova.itens[0]!.aprazamento?.horarios[0]).toBe('2026-11-11T14:00:00.000Z');
    expect((await obterPrescricao(p.id)).situacaoAtual).toBe('substituida');
    expect(
      await erroDe(
        renovar(
          p.id,
          { internacaoId: int.id, medicoId: outro, itens: [item(m1.id)] },
          {},
          (await obterPrescricao(p.id)).versao,
        ),
      ),
    ).toMatchObject({ codigo: 'prescricao_inativa' });

    ajustarRelogio('2026-11-12T09:31:00-03:00');
    expect((await obterPrescricao(nova.id)).situacaoAtual).toBe('vencida');
    expect(await erroDe(sugestaoDispensacao(nova.id))).toMatchObject({
      codigo: 'prescricao_inativa',
    });
  });
});

describe('farmácia e alta (BL-21.4)', () => {
  it('dispensa pela prescrição; fora dela pede justificativa; de outro paciente, não', async () => {
    const { p, int, m1, m2 } = await prescreverPadrao();
    const sug = await sugestaoDispensacao(p.id);
    expect(sug.itens).toEqual([
      { medicamentoId: m1.id, quantidade: 3 },
      { medicamentoId: m2.id, quantidade: 1 },
    ]);
    const [, , m3] = comEstoque();
    const base = {
      pacienteId: int.pacienteId,
      medicoSolicitanteId: p.medicoId,
      prescricaoId: p.id,
      itens: [
        { medicamentoId: m1.id, quantidade: 3 },
        { medicamentoId: m3!.id, quantidade: 1 },
      ],
    };
    expect((await erroDe(dispensar(base))).campos).toHaveProperty(['itens.1.medicamentoId']);
    const d = await dispensar({
      ...base,
      alertasConfirmados: [
        { tipo: 'fora_da_prescricao', medicamentoId: m3!.id, justificativa: 'Pedido do plantão' },
      ],
    });
    expect(repoDispensacoes.obter(d.id)).toMatchObject({
      prescricaoId: p.id,
      alertasConfirmados: [expect.objectContaining({ tipo: 'fora_da_prescricao' })],
    });
    const outra = repoInternacoes.todos().find((i) => i.status === 'ativa' && i.id !== int.id)!;
    expect(
      (await erroDe(dispensar({ ...base, pacienteId: outra.pacienteId, itens: [base.itens[0]!] })))
        .campos,
    ).toHaveProperty('prescricaoId');
  });

  it('a alta encerra; desfazer a alta reabre', async () => {
    const { p, int } = await prescreverPadrao();
    const r = await darAlta(
      int.id,
      { tipo: 'obito', em: agora().toISOString(), diagnostico: { principal: 'J18.9' } },
      int.versao,
    );
    expect(repoPrescricoes.obter(p.id)).toMatchObject({
      situacao: 'encerrada',
      encerramento: { motivo: 'obito' },
    });
    await desfazerAlta(int.id, 'Registro no paciente errado', r.internacao.versao);
    expect((await obterPrescricao(p.id)).situacaoAtual).toBe('ativa');
    esperarConsistente();
  });
});
