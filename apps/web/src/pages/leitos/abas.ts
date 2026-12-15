import type { AbaModulo } from '../../components/ui/abas';
import { tl } from '@medicore/dominio/i18n/pt-BR/leitos';

/** Abas do módulo (17.1): Mapa · Internações · Plano de cuidados (Fase 48). */
export const abasLeitos: AbaModulo[] = [
  { rotulo: tl.abas.mapa, para: '/leitos' },
  { rotulo: tl.abas.internacoes, para: '/leitos/internacoes' },
  { rotulo: tl.abas.aprazamento, para: '/leitos/aprazamento' },
];
