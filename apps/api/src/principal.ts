/** Fase 24 — Ponto de entrada da API (`npm run dev` / `npm start`). */
import { enviadorResend, semEnvio } from './acesso/email';
import {
  provedorEmail,
  provedorHttp,
  provedorPorCanal,
  provedorSimulado,
  type MensagemSimulada,
} from './lembretes/provedor';
import type { DepsLembretes } from './lembretes/servico';
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import { conectar, desconectar } from './banco/conexao';
import { ErroConfiguracao, lerConfig } from './config';
import { iniciarMonitoramento } from './monitoramento';
import { iniciarAgendador } from './rotinas/agendador';
import { carregarChaves } from './seguranca/chaves';
import { criarServidor, VERSAO_API } from './servidor';

let config;
try {
  config = lerConfig();
} catch (erro) {
  if (erro instanceof ErroConfiguracao) {
    console.error(erro.message);
    process.exit(1);
  }
  throw erro;
}

const registrarErro = await iniciarMonitoramento(config, VERSAO_API);
// Fase 30 (BL-04.2): a chave dos campos cifrados, antes de qualquer leitura.
const origemDaChave = await carregarChaves(config);
const banco = conectar(config.DATABASE_URL, config.BANCO_CONEXOES);
// Fase 27: a conexão do dono das tabelas, só onde é preciso apagar tudo e semear de novo: as rotas
// de teste (AMBIENTE=teste, ver config.ts) e a restauração diária da demonstração (27.2.2).
const precisaDoDono = config.ROTAS_TESTE || config.AMBIENTE === 'demonstracao';
const bancoDono = precisaDoDono
  ? conectar(config.DATABASE_URL_MIGRACAO ?? config.DATABASE_URL, 2)
  : undefined;
const enviador =
  config.EMAIL_PROVEDOR === 'resend'
    ? enviadorResend(config.RESEND_API_KEY!, config.EMAIL_REMETENTE!)
    : semEnvio;
// Fase 46 (BL-15, D49): lembretes de consulta. WhatsApp e SMS pelo provedor contratado (`http`);
// e-mail pelo envio dos convites, quando houver; `simulado` fora da produção.
const lembretes: (DepsLembretes & { caixa?: MensagemSimulada[] }) | undefined = (() => {
  if (config.LEMBRETES_PROVEDOR === 'nenhum') return undefined;
  const base = {
    endereco: config.LEMBRETES_ENDERECO ?? tlb.enderecoDemonstracao,
    appUrl: config.APP_URL,
  };
  if (config.LEMBRETES_PROVEDOR === 'simulado') {
    const provedor = provedorSimulado();
    return { ...base, provedor, caixa: provedor.caixa };
  }
  const http = provedorHttp(config.LEMBRETES_URL!, config.LEMBRETES_TOKEN!);
  return {
    ...base,
    provedor: provedorPorCanal({
      whatsapp: http,
      sms: http,
      email: enviador.configurado ? provedorEmail(enviador) : http,
    }),
  };
})();
const opcoesRotinas = {
  ...(lembretes ? { lembretes } : {}),
  ...(config.AMBIENTE === 'demonstracao' ? { restaurarDemonstracao: bancoDono } : {}),
  // Fase 30 (BL-04.5): na produção, nada clínico é apagado pela retenção (prontuário: 20 anos).
  retencao: config.AMBIENTE !== 'producao',
  // Fase 30 (BL-04.3): cópia diária para o bucket do outro projeto.
  ...(config.COPIA_BUCKET && config.CLOUDSQL_INSTANCIA
    ? {
        copia: {
          bucket: config.COPIA_BUCKET,
          instancia: config.CLOUDSQL_INSTANCIA,
          banco: new URL(config.DATABASE_URL).pathname.slice(1),
          ambiente: config.AMBIENTE,
        },
      }
    : {}),
};
const app = await criarServidor({
  config,
  banco,
  registrarErro,
  bancoDeTeste: config.ROTAS_TESTE ? bancoDono : undefined,
  enviador,
  ...(lembretes
    ? {
        lembretes: {
          ...lembretes,
          ...(config.LEMBRETES_RETORNO_SEGREDO
            ? { segredoRetorno: config.LEMBRETES_RETORNO_SEGREDO }
            : {}),
        },
      }
    : {}),
  rotinas: config.ROTINAS_CHAVE
    ? { chave: config.ROTINAS_CHAVE, opcoes: opcoesRotinas }
    : undefined,
});
const pararRotinas = config.ROTINAS
  ? iniciarAgendador(banco, registrarErro, undefined, opcoesRotinas)
  : () => {};

const encerrar = async () => {
  pararRotinas();
  await app.close();
  await desconectar(banco);
  if (bancoDono) await desconectar(bancoDono);
  process.exit(0);
};
process.on('SIGTERM', () => void encerrar());
process.on('SIGINT', () => void encerrar());

await app.listen({ port: config.PORTA, host: config.HOST });
app.log.info({ chave: origemDaChave }, 'chave dos campos cifrados carregada');
