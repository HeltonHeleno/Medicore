/**
 * Fase 39 (BL-51.3) — "Chrome no Windows": o navegador e o sistema a partir do User-Agent, para a
 * lista de sessões. Só o resumo é guardado (nunca o texto inteiro).
 */
import { tpf } from '../i18n/pt-BR/perfil';

const NAVEGADORES: [RegExp, string][] = [
  [/\bEdg(e|A|iOS)?\//, 'Edge'],
  [/\b(OPR|Opera)\//, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\b(Firefox|FxiOS)\//, 'Firefox'],
  [/\b(HeadlessChrome|Chrome|CriOS|Chromium)\//, 'Chrome'],
  [/\bVersion\/[\d.]+.*Safari\//, 'Safari'],
];

const SISTEMAS: [RegExp, string][] = [
  [/\b(iPhone|iPod)\b/, 'iPhone'],
  [/\biPad\b/, 'iPad'],
  [/\bAndroid\b/, 'Android'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bWindows\b/, 'Windows'],
  [/\bMac OS X\b|\bMacintosh\b/, 'macOS'],
  [/\bLinux\b/, 'Linux'],
];

export function descreverDispositivo(userAgent: string | undefined | null): string {
  const ua = userAgent ?? '';
  const navegador = NAVEGADORES.find(([re]) => re.test(ua))?.[1] ?? tpf.dispositivo.navegador;
  const sistema = SISTEMAS.find(([re]) => re.test(ua))?.[1] ?? tpf.dispositivo.sistemaDesconhecido;
  return tpf.dispositivo.em(navegador, sistema);
}
