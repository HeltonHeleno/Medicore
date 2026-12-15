-- Fase 50 (BL-31.1, D53) — Painéis de chamada (as TVs da sala de espera da emergência): um token
-- por TV, só o hash no banco; sem login de pessoa. Na trilha da auditoria (criar, ligar, revogar);
-- fora do canal de tempo real (a lista é só do Administrador).
-- A sala do chamado vai no evento `chamado` do atendimento (JSONB), sem coluna nova.
-- Volta: DROP da tabela.
CREATE TABLE "paineis_chamada" (
	"id" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"token_hash" text NOT NULL,
	"criado_em" timestamp with time zone NOT NULL,
	"criado_por" text,
	"ativado_em" timestamp with time zone,
	"revogado_em" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "paineis_chamada_token" ON "paineis_chamada" USING btree ("token_hash");
--> statement-breakpoint
CREATE TRIGGER "paineis_chamada_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "paineis_chamada"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
