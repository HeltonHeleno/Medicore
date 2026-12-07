/** Fase 35 (BL-23, D40) — Busca na CID-10 e a versão em uso. Leituras com a permissão `ver`. */
import { resultadoCid as contratoResultado, versaoCid } from '@medicore/dominio/contrato/operacoes';
import { buscarCid, resultadoCid } from '@medicore/dominio/utils/cid10';
import { tabelaCid } from '@medicore/dominio/utils/cid10-registro';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { versaoCid10 } from '../banco/cid10';
import type { Banco } from '../banco/conexao';

const tags = ['cid10'];

export function rotasCid10(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/cid10',
      {
        schema: {
          tags,
          summary:
            'BL-23.2: até 20 códigos que podem ser escolhidos, por código (J18, j189) ou descrição sem acento',
          querystring: z.object({ busca: z.string().trim().min(1).max(100) }),
          response: { 200: z.array(contratoResultado) },
        },
      },
      async (req) => buscarCid(tabelaCid(), req.query.busca).map(resultadoCid),
    );

    app.get(
      '/cid10/versao',
      {
        schema: {
          tags,
          summary: 'BL-23.1: a versão da tabela em uso (a importada por último)',
          response: { 200: versaoCid },
        },
      },
      async () => {
        const v = await versaoCid10(banco);
        return {
          versao: tabelaCid().versao,
          codigos: tabelaCid().codigos.length,
          ...(v ? { importadaEm: v.importadaEm } : {}),
        };
      },
    );
  };
}
