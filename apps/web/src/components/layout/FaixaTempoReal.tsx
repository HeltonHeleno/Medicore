import { ttr } from '@medicore/dominio/i18n/pt-BR/tempo-real';
import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  assinarEstadoTempoReal,
  estadoTempoReal,
  type EstadoTempoReal,
} from '../../services/tempo-real';

/**
 * Fase 42 (BL-06.4) — Faixa "Reconectando…" quando o canal de tempo real está fora há mais de
 * 10 s (quedas curtas não aparecem). Some sozinha quando a conexão volta. No modo navegador,
 * nunca aparece (não há servidor).
 */
export function FaixaTempoReal() {
  const [estado, setEstado] = useState<EstadoTempoReal>(estadoTempoReal);
  useEffect(() => assinarEstadoTempoReal(setEstado), []);
  return (
    <div role="status" aria-live="polite">
      {estado === 'reconectando' && (
        <p className="mb-5 flex items-start gap-3 rounded-lg border border-border bg-leito-higienizacao p-3 text-[13.5px] text-on-leito-higienizacao">
          <WifiOff size={18} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            <strong className="font-semibold">{ttr.reconectando}</strong> {ttr.reconectandoDetalhe}
          </span>
        </p>
      )}
    </div>
  );
}
