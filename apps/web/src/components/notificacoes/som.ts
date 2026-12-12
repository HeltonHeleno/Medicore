/**
 * Fase 42 (BL-06.3) — Aviso sonoro opcional (preferência "somAlertas", desligada por padrão): dois
 * bipes curtos gerados no navegador (sem arquivo de áudio). O navegador só toca depois de a pessoa
 * ter interagido com a página; sem isso, ou sem Web Audio, fica em silêncio (o sino continua
 * anunciando por escrito).
 */
let contexto: AudioContext | null = null;

/** O aviso merece som? Vermelho novo na emergência ou pedido de leito novo. */
export const pedeSom = (chave: string) =>
  chave.startsWith('alerta-vermelho-') || chave.startsWith('pedido-');

export function tocarAviso(): void {
  try {
    const Ctx =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    contexto ??= new Ctx();
    if (contexto.state === 'suspended') void contexto.resume().catch(() => undefined);
    const inicio = contexto.currentTime;
    for (const [atraso, frequencia] of [
      [0, 880],
      [0.22, 660],
    ] as const) {
      const osc = contexto.createOscillator();
      const volume = contexto.createGain();
      osc.frequency.value = frequencia;
      volume.gain.setValueAtTime(0.0001, inicio + atraso);
      volume.gain.exponentialRampToValueAtTime(0.2, inicio + atraso + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, inicio + atraso + 0.18);
      osc.connect(volume).connect(contexto.destination);
      osc.start(inicio + atraso);
      osc.stop(inicio + atraso + 0.2);
    }
  } catch {
    /* sem áudio: só o anúncio escrito */
  }
}
