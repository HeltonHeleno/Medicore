import { GitMerge } from 'lucide-react';
import { Link } from 'react-router-dom';
import { tdoc } from '@medicore/dominio/i18n/pt-BR/documentos';
import { formatarData } from '@medicore/dominio/utils/datas';
import { useAsync } from '../../hooks/useAsync';
import { duplicadosDoPaciente } from '../../services/pacientes';
import { SePode } from '../acesso/SePode';
import { ButtonLink } from '../ui/Button';
import { Card } from '../ui/Card';

const d = tdoc.duplicados;

/**
 * Fase 32 (A20): cadastros que podem ser o mesmo paciente, com o atalho para comparar e unir.
 * Só aparece quando há algum.
 */
export function CardDuplicados({ pacienteId }: { pacienteId: string }) {
  const { data } = useAsync(() => duplicadosDoPaciente(pacienteId), [pacienteId]);
  if (!data || data.length === 0) return null;
  return (
    <Card titulo={d.titulo}>
      <p className="mb-3 text-[13.5px] text-text-muted">{d.descricao}</p>
      <ul className="divide-y divide-border">
        {data.map((s) => (
          <li
            key={s.pacienteId}
            className="flex flex-wrap items-center justify-between gap-3 py-2.5"
          >
            <div className="min-w-0">
              <Link
                to={`/pacientes/${s.pacienteId}`}
                className="font-medium text-text hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {s.nomeExibicao}
              </Link>
              {!s.ativo && (
                <span className="ml-2 text-[12.5px] text-text-muted">({d.inativo})</span>
              )}
              <p className="text-[13px] text-text-muted">
                {formatarData(s.dataNascimento)} ·{' '}
                <span className="tabular-nums">{s.documento}</span> ·{' '}
                {s.motivo === 'documento'
                  ? d.motivo.documento
                  : d.motivo.nome_nascimento(Math.round(s.semelhanca * 100))}
              </p>
            </div>
            <SePode acao="pacientes.unir">
              <ButtonLink
                to={`/pacientes/${pacienteId}/unir?outro=${s.pacienteId}`}
                variante="contorno"
                iconeEsquerda={<GitMerge size={16} />}
              >
                {d.comparar}
              </ButtonLink>
            </SePode>
          </li>
        ))}
      </ul>
    </Card>
  );
}
