/**
 * Alertas operacionais (A12) — função pura, usada pelo Painel (navegador e API) e, desde a Fase 37,
 * pelas notificações do sino (D42: derivadas dos mesmos alertas). Até a Fase 36 ficava copiada em
 * `apps/web/src/services` e `apps/api/src/servicos/operacoes`.
 */
import { higienizacaoRefMin, parametro } from '../config/registro-parametros';
import { SETORES_PADRAO } from '../config/setores';
import { te } from '../i18n/pt-BR/emergencia';
import { to } from '../i18n/pt-BR/operacoes';
import type {
  AlertaOperacional,
  Atendimento,
  CampoSinal,
  Leito,
  Paciente,
  PrioridadeAlerta,
  Setor,
  SolicitacaoLeito,
} from '../types';
import { dataDoInstante, idade } from './datas';
import { nomeSetor } from './estrutura';
import { calcularIndicadoresLeitos } from './indicadores-operacionais';
import { avaliarSinais } from './sinais-vitais';
import { formatarDuracao, minutosDesde } from './tempos';

const o = to;

const PESO_PRIORIDADE: Record<PrioridadeAlerta, number> = { alta: 0, media: 1, baixa: 2 };

export interface DadosAlertas {
  leitos: readonly Leito[];
  atendimentos: readonly Atendimento[];
  solicitacoes: readonly SolicitacaoLeito[];
  pacientes: ReadonlyMap<string, Paciente>;
  /** Fase 34: os setores cadastrados (sem eles, os de partida). */
  setores?: readonly Setor[];
}

export function calcularAlertas(d: DadosAlertas, momento: Date): AlertaOperacional[] {
  const alertas: AlertaOperacional[] = [];
  const codigo = new Map(d.leitos.map((l) => [l.id, l]));
  const nome = (a: Atendimento) => {
    const p = a.pacienteId ? d.pacientes.get(a.pacienteId) : undefined;
    return p ? p.nomeSocial || p.nome : a.provisorio?.descricao;
  };
  const anos = (a: Atendimento) => {
    const p = a.pacienteId ? d.pacientes.get(a.pacienteId) : undefined;
    return p ? idade(p.dataNascimento, dataDoInstante(momento)) : a.provisorio?.idadeAproximada;
  };
  const local = (a: Atendimento) => {
    const l = a.leitoObservacaoId ? codigo.get(a.leitoObservacaoId) : undefined;
    return l && a.status !== 'encerrado'
      ? o.localLeito(te.alertas.localEmergencia, l.codigo)
      : o.localEmergencia(a.numero);
  };
  const minutos = (desde: string) => minutosDesde(desde, momento);
  const add = (a: Omit<AlertaOperacional, 'id'> & { chave: string }) => {
    const { chave, ...resto } = a;
    alertas.push({ id: chave, ...resto });
  };

  for (const a of d.atendimentos) {
    if (a.status === 'encerrado') continue;
    const ref = { tipo: 'atendimento' as const, id: a.id };
    const base = { local: local(a), responsavel: nome(a), referencia: ref };
    if (a.status === 'aguardando_atendimento' && a.risco === 'vermelho') {
      add({
        chave: `vermelho-${a.id}`,
        titulo: te.alertas.vermelhoAguardando,
        prioridade: 'alta',
        desde: a.chegadaEm,
        ...base,
      });
    } else if (
      a.status === 'aguardando_atendimento' &&
      a.risco &&
      a.prazo &&
      momento.getTime() > new Date(a.prazo).getTime()
    ) {
      add({
        chave: `prazo-${a.id}`,
        titulo: te.alertas.acimaDoPrazo(te.cores[a.risco], minutos(a.prazo)),
        prioridade: a.risco === 'laranja' ? 'alta' : 'media',
        desde: a.prazo,
        ...base,
      });
    }
    if (
      a.status === 'aguardando_triagem' &&
      minutos(a.chegadaEm) > parametro('emergencia.semTriagemAlertaMin')
    ) {
      add({
        chave: `triagem-${a.id}`,
        titulo: te.alertas.semTriagem(minutos(a.chegadaEm)),
        prioridade: 'alta',
        desde: a.chegadaEm,
        ...base,
      });
    }
    if (a.status === 'em_observacao' && a.leitoObservacaoId) {
      const desde =
        [...a.eventos].reverse().find((e) => e.tipo === 'observacao')?.em ?? a.chegadaEm;
      if (minutos(desde) > parametro('emergencia.observacaoAlertaH') * 60) {
        add({
          chave: `observacao-${a.id}`,
          titulo: te.alertas.observacaoLonga(codigo.get(a.leitoObservacaoId)?.codigo ?? '—'),
          prioridade: 'media',
          desde,
          ...base,
        });
      }
    }
    const registros = [
      ...a.triagens.map((x) => ({ em: x.em, s: x.sinais })),
      ...a.reavaliacoes.map((x) => ({ em: x.em, s: x.sinais })),
    ].sort((x, y) => x.em.localeCompare(y.em));
    const ultimo = registros[registros.length - 1];
    if (ultimo) {
      const campos = [
        ...new Set(
          avaliarSinais(ultimo.s, anos(a)).alertas.map(
            (x) => o.sinaisCurtos[x.campo as CampoSinal],
          ),
        ),
      ];
      if (campos.length > 0) {
        add({
          chave: `sinais-${a.id}`,
          titulo: te.alertas.sinaisAtencao(campos.join(', ')),
          prioridade: 'alta',
          desde: ultimo.em,
          ...base,
        });
      }
    }
    if (a.status === 'aguardando_leito') {
      const s = d.solicitacoes.find((x) => x.id === a.solicitacaoId);
      const desde = s?.criadoEm ?? a.chegadaEm;
      if (minutos(desde) > parametro('leitos.aguardandoLeitoAlertaH') * 60) {
        add({
          chave: `leito-${a.id}`,
          titulo: te.alertas.aguardandoLeito(formatarDuracao(minutos(desde))),
          prioridade: 'media',
          desde,
          ...base,
        });
      }
    }
  }

  const ind = calcularIndicadoresLeitos(
    { leitos: d.leitos, internacoes: [], solicitacoes: [], setores: d.setores },
    momento,
  );
  const uti = ind.setores.find((s) => s.setorId === 'uti');
  if (uti && uti.percentual >= parametro('leitos.utiAlertaOcupacao')) {
    add({
      chave: 'uti-ocupacao',
      titulo: te.alertas.utiOcupacao(uti.percentual),
      local: uti.nome,
      prioridade: 'media',
      desde: momento.toISOString(),
      referencia: { tipo: 'setor', id: 'uti' },
    });
  }
  for (const l of d.leitos) {
    const ref = { tipo: 'leito' as const, id: l.id };
    const setor = nomeSetor(d.setores ?? SETORES_PADRAO, l.setorId);
    if (
      l.status === 'higienizacao' &&
      minutos(l.desde) > 2 * higienizacaoRefMin(l.higienizacao?.tipo ?? 'terminal')
    ) {
      add({
        chave: `higienizacao-${l.id}`,
        titulo: te.alertas.higienizacaoAtrasada(l.codigo),
        local: o.localLeito(setor, l.codigo),
        prioridade: 'baixa',
        desde: l.desde,
        referencia: ref,
      });
    }
    if (l.status === 'reservado' && minutos(l.desde) > parametro('leitos.reservaDestaqueH') * 60) {
      add({
        chave: `reserva-${l.id}`,
        titulo: te.alertas.reservaLonga(formatarDuracao(minutos(l.desde)), l.codigo),
        local: o.localLeito(setor, l.codigo),
        prioridade: 'baixa',
        desde: l.desde,
        referencia: ref,
      });
    }
  }
  return alertas.sort(
    (a, b) =>
      PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade] ||
      a.desde.localeCompare(b.desde),
  );
}
