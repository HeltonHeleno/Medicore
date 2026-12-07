/**
 * Fase 36 (BL-40, R-RL3) — Filtros do relatório: o período (com atalhos) e os filtros do tipo. Os
 * erros de período (E-01) aparecem no campo.
 */
import { DEPARTAMENTOS } from '@medicore/dominio/config/departamentos';
import { trl } from '@medicore/dominio/i18n/pt-BR/relatorios';
import { FILTROS_DO_TIPO } from '@medicore/dominio/relatorios/comum';
import type { CampoFiltro, TipoRelatorio } from '@medicore/dominio/types';
import { CORES_RISCO } from '@medicore/dominio/types/emergencia';
import { somarDias } from '@medicore/dominio/utils/datas';
import { useMemo } from 'react';
import { useListaMedicos } from '../../hooks/useDados';
import { useEstoque, useOpcoesSetores } from '../../hooks/useDadosOperacoes';
import { Button } from '../ui/Button';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { Select } from '../ui/form/Select';
import { atalhosDePeriodo, LISTAS, type ValoresFiltro } from './filtros';

const fl = trl.filtros;

interface PropsCampo {
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
}

const ROTULOS: Record<CampoFiltro, string> = {
  setorId: fl.setor,
  cor: fl.cor,
  medicamentoId: fl.medicamento,
  lista: fl.lista,
  medicoId: fl.medico,
  departamentoId: fl.departamento,
};

function CampoSelect({
  campo,
  opcoes,
  valor,
  aoMudar,
  erro,
}: PropsCampo & { campo: CampoFiltro; opcoes: readonly { valor: string; rotulo: string }[] }) {
  const todos = campo === 'cor' ? fl.todas : fl.todos;
  return (
    <Campo rotulo={ROTULOS[campo]} erro={erro} className="min-w-[11rem] flex-1 sm:max-w-[16rem]">
      <Select
        value={valor}
        vazia={todos}
        opcoes={opcoes}
        onChange={(e) => aoMudar(e.target.value)}
      />
    </Campo>
  );
}

function CampoSetor(p: PropsCampo) {
  return <CampoSelect campo="setorId" opcoes={useOpcoesSetores('internacao')} {...p} />;
}

function CampoMedico(p: PropsCampo) {
  const { data } = useListaMedicos({ porPagina: 100, ordenarPor: 'nome', status: 'todos' });
  const opcoes = useMemo(
    () => (data?.itens ?? []).map((m) => ({ valor: m.id, rotulo: m.nomeExibicao })),
    [data],
  );
  return <CampoSelect campo="medicoId" opcoes={opcoes} {...p} />;
}

function CampoMedicamento(p: PropsCampo) {
  const { data } = useEstoque({ status: 'todos', porPagina: 500 });
  const opcoes = useMemo(
    () =>
      (data?.itens ?? []).map((x) => ({
        valor: x.medicamento.id,
        rotulo: `${x.medicamento.nome} ${x.medicamento.concentracao}`,
      })),
    [data],
  );
  return <CampoSelect campo="medicamentoId" opcoes={opcoes} {...p} />;
}

const OPCOES_COR = CORES_RISCO.map((c) => ({ valor: c, rotulo: trl.emergencia.cores[c] }));
const OPCOES_LISTA = [
  { valor: 'controlados', rotulo: fl.controlados },
  ...LISTAS.map((l) => ({ valor: l, rotulo: fl.listaN(l) })),
];
const OPCOES_DEPARTAMENTO = DEPARTAMENTOS.map((d) => ({ valor: d.id, rotulo: d.nome }));

function CampoDoFiltro({ campo, ...p }: PropsCampo & { campo: CampoFiltro }) {
  switch (campo) {
    case 'setorId':
      return <CampoSetor {...p} />;
    case 'medicoId':
      return <CampoMedico {...p} />;
    case 'medicamentoId':
      return <CampoMedicamento {...p} />;
    case 'cor':
      return <CampoSelect campo={campo} opcoes={OPCOES_COR} {...p} />;
    case 'lista':
      return <CampoSelect campo={campo} opcoes={OPCOES_LISTA} {...p} />;
    case 'departamentoId':
      return <CampoSelect campo={campo} opcoes={OPCOES_DEPARTAMENTO} {...p} />;
  }
}

/** Só renderiza os campos que pedem dados quando o tipo os usa (os hooks ficam dentro deles). */
export function FiltrosRelatorio({
  tipo,
  valores,
  definir,
  hoje,
  erros,
}: {
  tipo: TipoRelatorio;
  valores: ValoresFiltro;
  definir: (v: Partial<ValoresFiltro>) => void;
  hoje: string;
  erros: Record<string, string>;
}) {
  const atalhos = atalhosDePeriodo(hoje);
  const deEfetivo = valores.de || somarDias(valores.ate || hoje, -29);
  const ateEfetivo = valores.ate || hoje;
  return (
    <section aria-label={fl.rotulo} className="space-y-3 print:hidden">
      <div className="flex flex-wrap items-start gap-3">
        <Campo rotulo={fl.de} erro={erros.de} className="w-[11rem]">
          <Input
            type="date"
            value={deEfetivo}
            max={hoje}
            onChange={(e) => definir({ de: e.target.value })}
          />
        </Campo>
        <Campo rotulo={fl.ate} erro={erros.ate} className="w-[11rem]">
          <Input
            type="date"
            value={ateEfetivo}
            max={hoje}
            onChange={(e) => definir({ ate: e.target.value })}
          />
        </Campo>
        {FILTROS_DO_TIPO[tipo].map((campo) => (
          <CampoDoFiltro
            key={campo}
            campo={campo}
            valor={valores[campo]}
            aoMudar={(v) => definir({ [campo]: v })}
            erro={erros[campo]}
          />
        ))}
      </div>
      <div role="group" aria-label={fl.atalhos} className="flex flex-wrap gap-2">
        {atalhos.map((a) => {
          const ativo = a.de === deEfetivo && a.ate === ateEfetivo;
          return (
            <Button
              key={a.rotulo}
              variante={ativo ? 'primario' : 'contorno'}
              tamanho="sm"
              aria-pressed={ativo}
              onClick={() => definir({ de: a.de, ate: a.ate })}
            >
              {a.rotulo}
            </Button>
          );
        })}
      </div>
    </section>
  );
}
