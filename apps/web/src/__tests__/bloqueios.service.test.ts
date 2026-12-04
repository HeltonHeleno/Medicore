/**
 * Fase 31 (BL-10.2–10.4, R-AG2, A19) — Bloqueios de agenda no modo navegador. O mesmo roteiro roda
 * contra a API em `apps/api/test/servicos/bloqueios.test.ts`.
 */
import { repoAtividades } from '../services/colecoes';
import {
  bloquearAgenda,
  editarBloqueio,
  excluirBloqueio,
  listarBloqueios,
  listarConsultasAtingidas,
  obterBloqueio,
  previaBloqueio,
} from '../services/bloqueios';
import {
  agendarConsulta,
  cancelarConsulta,
  horariosLivres,
  obterConsulta,
  reagendarConsulta,
} from '../services/consultas';
import {
  ErroConcorrencia,
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
} from '@medicore/dominio/erros';
import type { EntradaFormBloqueio } from '@medicore/dominio/schemas/bloqueio';
import type { EntradaAgendamento } from '@medicore/dominio/schemas/consulta';
import { erroDe, prepararServicos } from './utils/servicos';

// Relógio em 09/11; os testes usam a semana de 23/11 (segunda), sem consultas de exemplo.
prepararServicos('2026-11-09T08:00:00-03:00');

const PAULO = 'med-paulo-mendes'; // seg–sex 08–12 e 13–17, grade de 30
const FERNANDA = 'med-fernanda-lima'; // seg–qui 09–18
const SERGIO = 'med-sergio-tavares'; // inativo

const consulta = (extra: Partial<EntradaAgendamento> = {}): EntradaAgendamento => ({
  pacienteId: 'pac-ana-silva',
  medicoId: PAULO,
  data: '2026-11-23',
  hora: '09:00',
  duracaoMin: 30,
  tipo: 'retorno',
  ...extra,
});

const ferias = (extra: Partial<EntradaFormBloqueio> = {}): EntradaFormBloqueio => ({
  medicoId: PAULO,
  de: '2026-11-23',
  ate: '2026-11-27',
  motivo: 'ferias',
  ...extra,
});

describe('BL-10.2 — bloquear a agenda (R-AG2: nada é cancelado)', () => {
  it('mostra antes quantas consultas atinge, grava e deixa as consultas agendadas', async () => {
    const a = await agendarConsulta(consulta());
    const b = await agendarConsulta(
      consulta({ pacienteId: 'pac-lucas-ferreira', data: '2026-11-24', hora: '10:00' }),
    );
    const outra = await agendarConsulta(
      consulta({ medicoId: FERNANDA, data: '2026-11-23', hora: '10:00' }),
    );
    expect(await listarBloqueios()).toEqual([]);
    expect(await previaBloqueio(ferias())).toBe(2);

    const r = await bloquearAgenda(ferias({ observacao: 'Férias coletivas' }));
    expect(r.consultasAtingidas).toBe(2);
    expect(r.bloqueio).toMatchObject({
      medicoId: PAULO,
      inicio: '2026-11-23T03:00:00.000Z',
      fim: '2026-11-28T03:00:00.000Z',
      motivo: 'ferias',
      observacao: 'Férias coletivas',
      versao: 1,
    });
    // Nenhuma consulta mudou; as do período ganham o selo "Em bloqueio".
    expect(await obterConsulta(a.id)).toMatchObject({ status: 'agendada', emBloqueio: true });
    expect(await obterConsulta(b.id)).toMatchObject({ status: 'agendada', emBloqueio: true });
    expect(await obterConsulta(outra.id)).toMatchObject({ emBloqueio: false });

    const lista = await listarBloqueios();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ medicoNome: 'Dr. Paulo Mendes', consultasAtingidas: 2 });
    expect(await obterBloqueio(r.bloqueio.id)).toMatchObject({ consultasAtingidas: 2 });
    expect(repoAtividades.todos().find((x) => x.tipo === 'agenda_bloqueada')?.descricao).toBe(
      'Agenda bloqueada: Dr. Paulo Mendes, 23/11/2026 a 27/11/2026 (2 consultas a reagendar)',
    );
  });

  it('A19: os horários bloqueados somem do agendamento; agendar neles é recusado', async () => {
    await bloquearAgenda(
      ferias({ de: '2026-11-23', horaDe: '14:00', ate: '2026-11-23', horaAte: '16:00' }),
    );
    const h = await horariosLivres(PAULO, '2026-11-23', 30);
    expect(h.find((x) => x.hora === '13:30')?.livre).toBe(true);
    expect(h.filter((x) => x.motivo === 'bloqueio').map((x) => x.hora)).toEqual([
      '14:00',
      '14:30',
      '15:00',
      '15:30',
    ]);
    const e = await erroDe(agendarConsulta(consulta({ hora: '14:30' })));
    expect(e).toBeInstanceOf(ErroConflito);
    expect(e).toMatchObject({ codigo: 'agenda_bloqueada', campo: 'hora' });
    // Outro médico, mesmo horário: livre.
    await expect(
      agendarConsulta(consulta({ medicoId: FERNANDA, hora: '14:30' })),
    ).resolves.toMatchObject({ status: 'agendada' });
  });

  it('do hospital todo (feriado): vale para todos os médicos', async () => {
    const f = await agendarConsulta(
      consulta({ medicoId: FERNANDA, data: '2026-11-25', hora: '10:00' }),
    );
    const r = await bloquearAgenda({
      medicoId: '',
      de: '2026-11-25',
      ate: '2026-11-25',
      motivo: 'feriado',
    });
    expect(r.bloqueio.medicoId).toBeNull();
    expect(r.consultasAtingidas).toBe(1);
    expect(await obterConsulta(f.id)).toMatchObject({ emBloqueio: true });
    expect(
      (await horariosLivres(PAULO, '2026-11-25', 30)).every((x) => x.motivo === 'bloqueio'),
    ).toBe(true);
    // A lista de um médico inclui os bloqueios do hospital todo.
    expect(await listarBloqueios({ medicoId: PAULO })).toHaveLength(1);
    expect((await listarBloqueios())[0]!.medicoNome).toBeUndefined();
  });

  it('E-01: fim antes do início, bloqueio já terminado; médico inativo; médico inexistente', async () => {
    expect(await erroDe(bloquearAgenda(ferias({ ate: '2026-11-20' })))).toMatchObject({
      campos: { ate: 'O fim do bloqueio deve ser depois do início' },
    });
    const passado = await erroDe(bloquearAgenda(ferias({ de: '2026-11-02', ate: '2026-11-06' })));
    expect(passado).toBeInstanceOf(ErroValidacao);
    expect(passado).toMatchObject({
      campos: { ate: 'O bloqueio precisa terminar depois de agora' },
    });
    expect(await erroDe(bloquearAgenda(ferias({ medicoId: SERGIO })))).toMatchObject({
      codigo: 'medico_inativo',
    });
    expect(await erroDe(bloquearAgenda(ferias({ medicoId: 'nao-existe' })))).toBeInstanceOf(
      ErroNaoEncontrado,
    );
    expect(await listarBloqueios({ vigentes: false })).toEqual([]);
  });
});

describe('BL-10.3 — consultas a reagendar', () => {
  it('lista as atingidas; reagendar ou cancelar cada uma tira da lista', async () => {
    const a = await agendarConsulta(consulta());
    const b = await agendarConsulta(
      consulta({ pacienteId: 'pac-lucas-ferreira', data: '2026-11-24', hora: '10:00' }),
    );
    const { bloqueio } = await bloquearAgenda(ferias());
    expect((await listarConsultasAtingidas()).map((c) => c.id)).toEqual([a.id, b.id]);
    expect(await listarConsultasAtingidas({ bloqueioId: bloqueio.id })).toHaveLength(2);
    expect(await listarConsultasAtingidas({ medicoId: FERNANDA })).toEqual([]);

    const reagendada = await reagendarConsulta(a.id, consulta({ data: '2026-11-30' }), a.versao);
    expect(reagendada.emBloqueio).toBe(false);
    expect((await listarConsultasAtingidas()).map((c) => c.id)).toEqual([b.id]);

    await cancelarConsulta(b.id, 'Agenda bloqueada', b.versao);
    expect(await listarConsultasAtingidas()).toEqual([]);
    expect((await obterBloqueio(bloqueio.id)).consultasAtingidas).toBe(0);
  });
});

describe('BL-10.4 — encurtar e desfazer', () => {
  it('encurtar: a consulta que sai do período volta ao normal', async () => {
    const terca = await agendarConsulta(consulta({ data: '2026-11-24' }));
    const { bloqueio } = await bloquearAgenda(ferias());
    expect(await obterConsulta(terca.id)).toMatchObject({ emBloqueio: true });

    const r = await editarBloqueio(bloqueio.id, ferias({ ate: '2026-11-23' }), bloqueio.versao);
    expect(r).toMatchObject({ consultasAtingidas: 0, bloqueio: { versao: 2 } });
    expect(await obterConsulta(terca.id)).toMatchObject({ emBloqueio: false });
    expect(await erroDe(editarBloqueio(bloqueio.id, ferias(), 1))).toBeInstanceOf(ErroConcorrencia);
  });

  it('desfazer: os horários voltam; a atividade guarda o motivo', async () => {
    const a = await agendarConsulta(consulta());
    const { bloqueio } = await bloquearAgenda(ferias());
    expect(await erroDe(excluirBloqueio(bloqueio.id, 9))).toBeInstanceOf(ErroConcorrencia);
    await excluirBloqueio(bloqueio.id, bloqueio.versao, 'Férias adiadas');
    expect(await listarBloqueios()).toEqual([]);
    expect(await obterConsulta(a.id)).toMatchObject({ emBloqueio: false });
    expect(
      (await horariosLivres(PAULO, '2026-11-23', 30)).some((x) => x.motivo === 'bloqueio'),
    ).toBe(false);
    expect(repoAtividades.todos().find((x) => x.tipo === 'bloqueio_desfeito')?.descricao).toBe(
      'Bloqueio desfeito: Dr. Paulo Mendes, 23/11/2026 a 27/11/2026 (Férias adiadas)',
    );
    expect(await erroDe(obterBloqueio(bloqueio.id))).toBeInstanceOf(ErroNaoEncontrado);
    expect(await erroDe(listarConsultasAtingidas({ bloqueioId: bloqueio.id }))).toBeInstanceOf(
      ErroNaoEncontrado,
    );
  });
});
