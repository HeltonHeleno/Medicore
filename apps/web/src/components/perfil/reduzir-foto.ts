/**
 * Fase 39 (BL-51.1) — A foto escolhida (até 1 MB) vira um quadrado de 256 px em JPEG, recortado
 * no centro. Só a versão reduzida vai para a API.
 */
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';

export const FOTO_ARQUIVO_MAX = 1024 * 1024;
export const FOTO_LADO = 256;
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

/** O problema do arquivo, antes de abrir (tipo e tamanho). */
export function problemaDoArquivo(arquivo: File): string | null {
  if (!TIPOS.includes(arquivo.type)) return tpf.foto.tipo;
  if (arquivo.size > FOTO_ARQUIVO_MAX) return tpf.foto.grande;
  return null;
}

export async function reduzirFoto(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const lado = Math.min(img.naturalWidth, img.naturalHeight);
    if (!lado) throw new Error(tpf.foto.ilegivel);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = FOTO_LADO;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(tpf.foto.ilegivel);
    ctx.drawImage(
      img,
      (img.naturalWidth - lado) / 2,
      (img.naturalHeight - lado) / 2,
      lado,
      lado,
      0,
      0,
      FOTO_LADO,
      FOTO_LADO,
    );
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch (e) {
    throw e instanceof Error && e.message === tpf.foto.ilegivel ? e : new Error(tpf.foto.ilegivel);
  } finally {
    URL.revokeObjectURL(url);
  }
}
