-- Fase 46 (BL-15, D49) — Lembretes de consulta.
-- `lembretes`: um por consulta, antecedência e início; a situação do envio, a resposta do paciente
-- e o hash do token do link. Auditada e no canal de tempo real.
-- `pacientes.consentimento_contato` (R-LB1) e `consultas.confirmacao` (BL-15.3).
-- Volta: DROP da tabela e das duas colunas (nada mais depende delas).
CREATE TABLE "lembretes" (
	"id" text PRIMARY KEY NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"consulta_id" text NOT NULL,
	"paciente_id" text NOT NULL,
	"canal" text NOT NULL,
	"antecedencia_horas" integer NOT NULL,
	"inicio_consulta" timestamp with time zone NOT NULL,
	"situacao" text NOT NULL,
	"tentativas" integer DEFAULT 0 NOT NULL,
	"proxima_tentativa" timestamp with time zone,
	"enviado_em" timestamp with time zone,
	"situacao_em" timestamp with time zone,
	"id_provedor" text,
	"erro" text,
	"resposta" jsonb,
	"token_hash" text,
	CONSTRAINT "lembretes_canal" CHECK ("lembretes"."canal" in ('whatsapp', 'sms', 'email')),
	CONSTRAINT "lembretes_situacao" CHECK ("lembretes"."situacao" in ('pendente', 'enviando', 'enviado', 'entregue', 'lido', 'falhou', 'cancelado'))
);
--> statement-breakpoint
ALTER TABLE "consultas" ADD COLUMN "confirmacao" jsonb;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "consentimento_contato" jsonb;--> statement-breakpoint
ALTER TABLE "lembretes" ADD CONSTRAINT "lembretes_consulta_id_consultas_id_fk" FOREIGN KEY ("consulta_id") REFERENCES "public"."consultas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lembretes" ADD CONSTRAINT "lembretes_paciente_id_pacientes_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."pacientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "lembretes_unico" ON "lembretes" USING btree ("consulta_id","antecedencia_horas","inicio_consulta");--> statement-breakpoint
CREATE UNIQUE INDEX "lembretes_token" ON "lembretes" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "lembretes_provedor" ON "lembretes" USING btree ("id_provedor");--> statement-breakpoint
CREATE INDEX "lembretes_fila" ON "lembretes" USING btree ("situacao","proxima_tentativa");
--> statement-breakpoint
CREATE TRIGGER "lembretes_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "lembretes"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
--> statement-breakpoint
CREATE TRIGGER "lembretes_avisar" AFTER INSERT OR UPDATE OR DELETE ON "lembretes"
  FOR EACH ROW EXECUTE FUNCTION medicore_avisar();
--> statement-breakpoint
CREATE TRIGGER "lembretes_avisar_tudo" AFTER TRUNCATE ON "lembretes"
  FOR EACH STATEMENT EXECUTE FUNCTION medicore_avisar_tudo();
