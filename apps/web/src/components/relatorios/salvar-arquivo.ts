/** Fase 36 — Entrega um arquivo gerado ao navegador (download), sem abrir outra aba. */
import type { ArquivoRelatorio } from '@medicore/dominio/types';

export function salvarArquivo(arquivo: Pick<ArquivoRelatorio, 'nome' | 'tipoMime' | 'conteudo'>) {
  const blob = new Blob([arquivo.conteudo as BlobPart], { type: arquivo.tipoMime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = arquivo.nome;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Dá tempo ao navegador de começar o download antes de soltar o endereço.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
