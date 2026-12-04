import { CalendarX, Pencil, Undo2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tbl } from '@medicore/dominio/i18n/pt-BR/bloqueios';
import { descreverPeriodo } from '@medicore/dominio/utils/bloqueios-texto';
import { useBloqueios } from '../../hooks/useBloqueios';
import { usePermissao } from '../../hooks/useSessao';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ErrorState } from '../ui/EmptyState';
import { MenuAcoes } from '../ui/lista/MenuAcoes';
import { SkeletonLinhas } from '../ui/Skeleton';
import { useAcoesBloqueio } from './useAcoesBloqueio';

const b = tbl;

/**
 * Fase 31 (BL-10.2) — No detalhe do médico: os bloqueios vigentes dele (e os do hospital todo) e o
 * botão "Bloquear agenda".
 */
export function BloqueiosMedico({
  medico,
}: {
  medico: { id: string; nomeExibicao: string; ativo: boolean };
}) {
  const lista = useBloqueios({ medicoId: medico.id });
  const podeBloquear = usePermissao('medicos.editar') && medico.ativo;
  const acoes = useAcoesBloqueio({ medicoFixo: medico });

  return (
    <Card
      titulo={b.doMedico}
      extra={
        podeBloquear && (
          <Button
            variante="contorno"
            tamanho="sm"
            iconeEsquerda={<CalendarX size={15} />}
            onClick={acoes.novo}
          >
            {b.novo}
          </Button>
        )
      }
    >
      {lista.erro ? (
        <ErrorState aoTentarNovamente={lista.recarregar} />
      ) : !lista.data ? (
        <SkeletonLinhas linhas={2} />
      ) : lista.data.length === 0 ? (
        <p className="text-[14px] text-text-muted">{b.semBloqueiosMedico}</p>
      ) : (
        <ul className="divide-y divide-border">
          {lista.data.map((bl) => {
            const quem = bl.medicoNome ?? tbl.hospitalTodo;
            return (
              <li key={bl.id} className="flex items-center gap-3 py-2.5 text-[14px]">
                <div className="min-w-0 flex-1">
                  <p className="font-medium tabular-nums">{descreverPeriodo(bl)}</p>
                  <p className="text-[13px] text-text-muted">
                    {b.motivos[bl.motivo]}
                    {bl.medicoId === null && ` · ${tbl.hospitalTodo}`}
                    {bl.consultasAtingidas > 0 &&
                      ` · ${t.agenda.atingidasAviso(bl.consultasAtingidas)}`}
                  </p>
                </div>
                <MenuAcoes
                  nome={b.acoesDe(quem, descreverPeriodo(bl))}
                  acoes={[
                    {
                      rotulo: b.acoes.editar,
                      icone: Pencil,
                      aoClicar: () => acoes.editar(bl),
                      permissao: 'medicos.editar',
                    },
                    {
                      rotulo: b.acoes.desfazer,
                      icone: Undo2,
                      aoClicar: () => void acoes.desfazer(bl),
                      perigo: true,
                      permissao: 'medicos.editar',
                    },
                  ]}
                />
              </li>
            );
          })}
        </ul>
      )}
      <Link
        to="/consultas/bloqueios"
        className="mt-3 inline-block rounded text-[13.5px] font-medium text-on-primary-light hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        {b.verTodos}
      </Link>
      {acoes.dialogo}
    </Card>
  );
}
