-- Fase 45 (BL-14, D48) — Convênios e procedimentos.
-- `operadoras`: registro na ANS (único), planos e regras de autorização em JSONB.
-- `tuss` e `tuss_versoes`: a tabela de procedimentos, dado de referência (só leitura para o app),
-- importada pelo `migrar` (amostra) ou pelo comando `tuss:importar`.
-- `procedimentos_padrao`: o procedimento de cada tipo de consulta (sem linha = padrão inicial).
-- `consultas.procedimento` e `consultas.autorizacao`.
-- Volta: DROP das tabelas novas e das duas colunas (nada mais depende delas).
CREATE TABLE "operadoras" (
	"id" text PRIMARY KEY NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"nome" text NOT NULL,
	"registro_ans" text NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"planos" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "procedimentos_padrao" (
	"id" text PRIMARY KEY NOT NULL,
	"codigo" text,
	"atualizado_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tuss" (
	"codigo" text PRIMARY KEY NOT NULL,
	"descricao" text NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"versao" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tuss_versoes" (
	"versao" text PRIMARY KEY NOT NULL,
	"importada_em" timestamp with time zone NOT NULL,
	"codigos" integer NOT NULL,
	"origem" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "consultas" ADD COLUMN "procedimento" jsonb;--> statement-breakpoint
ALTER TABLE "consultas" ADD COLUMN "autorizacao" jsonb;--> statement-breakpoint
CREATE UNIQUE INDEX "operadoras_registro_ans" ON "operadoras" USING btree ("registro_ans");--> statement-breakpoint

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "tuss", "tuss_versoes" FROM medicore_app;
--> statement-breakpoint
CREATE TRIGGER "operadoras_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "operadoras"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
--> statement-breakpoint
CREATE TRIGGER "procedimentos_padrao_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "procedimentos_padrao"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
--> statement-breakpoint
CREATE TRIGGER "operadoras_avisar" AFTER INSERT OR UPDATE OR DELETE ON "operadoras"
  FOR EACH ROW EXECUTE FUNCTION medicore_avisar();
--> statement-breakpoint
CREATE TRIGGER "operadoras_avisar_tudo" AFTER TRUNCATE ON "operadoras"
  FOR EACH STATEMENT EXECUTE FUNCTION medicore_avisar_tudo();
--> statement-breakpoint
CREATE TRIGGER "procedimentos_padrao_avisar" AFTER INSERT OR UPDATE OR DELETE ON "procedimentos_padrao"
  FOR EACH ROW EXECUTE FUNCTION medicore_avisar();
--> statement-breakpoint
CREATE TRIGGER "procedimentos_padrao_avisar_tudo" AFTER TRUNCATE ON "procedimentos_padrao"
  FOR EACH STATEMENT EXECUTE FUNCTION medicore_avisar_tudo();
