/**
 * Fase 35 (BL-23.1, D40) — A tabela CID-10 que vem com o sistema (DATASUS, gerada por
 * `scripts/gerar-cid10.ts`). O navegador importa este módulo sob demanda (166 kB gzip) e a API
 * a importa no banco quando ele ainda não tem nenhuma versão (`garantirCid10`).
 */
import type { TabelaCidCompacta } from '../utils/cid10';
import compacto from './cid10.json' with { type: 'json' };

export const CID10_EMBUTIDA = compacto as TabelaCidCompacta;
