import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import { useBuscaTuss } from '../../hooks/useConvenios';

const limpo = (codigo: string) => codigo.replace(/[\s.-]/g, '');

/**
 * Fase 45 (BL-14.3) — A descrição de um código TUSS digitado (ou o aviso de que não está na
 * tabela em vigor). Vazio: `vazio`.
 */
export function DescricaoTuss({ codigo, vazio }: { codigo: string; vazio?: string }) {
  const c = limpo(codigo);
  const busca = useBuscaTuss(c.length === 8 ? c : '');
  if (c === '') return vazio ? <>{vazio}</> : null;
  if (c.length !== 8) return <>{tcv.procedimentoDica}</>;
  if (!busca.data) return null;
  const achado = busca.data.find((p) => p.codigo === c);
  return achado ? (
    <>{achado.descricao}</>
  ) : (
    <span className="text-warning">{tcv.procedimentoDesconhecido}</span>
  );
}
