-- Fase 38 (BL-50, D43, R-CF1, R-CF2) — Parâmetros do sistema editáveis em Configurações.
-- `parametros`: uma linha por parâmetro mudado (sem linha, vale o padrão de `config/limites.ts`);
-- a coluna `id` é a chave, para a trilha da auditoria. `parametros_historico`: quem mudou, de
-- quanto para quanto e quando (BL-50.3). Volta: DROP das duas tabelas (as regras voltam ao padrão).
CREATE TABLE "parametros" (
	"id" text PRIMARY KEY NOT NULL,
	"valor" integer NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text
);
--> statement-breakpoint
CREATE TABLE "parametros_historico" (
	"id" text PRIMARY KEY NOT NULL,
	"chave" text NOT NULL,
	"de" integer NOT NULL,
	"para" integer NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	"usuario_id" text,
	"usuario_nome" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "parametros" ADD CONSTRAINT "parametros_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parametros_historico" ADD CONSTRAINT "parametros_historico_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "parametros_historico_chave_em" ON "parametros_historico" USING btree ("chave","em");--> statement-breakpoint

-- BL-50.2: as mudanças dos parâmetros entram na trilha da auditoria.
CREATE TRIGGER "parametros_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "parametros"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
