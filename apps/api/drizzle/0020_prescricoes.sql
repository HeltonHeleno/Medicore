-- Fase 48 (BL-21, D51) — Prescrição eletrônica e aprazamento. Uma linha por prescrição assinada
-- (24 h, R-RX1); os itens, o aprazamento (A21), as checagens e os eventos ficam em JSONB na linha,
-- protegidos pela versão (If-Match). A dispensação aponta a prescrição (BL-21.4) e o medicamento
-- ganha a dose máxima (preenchida pela farmácia; nenhum valor de partida).
-- Na trilha da auditoria e no canal de tempo real (o plano de cuidados se atualiza sozinho).
-- Volta: DROP da coluna `dispensacoes.prescricao_id`, de `medicamentos.dose_maxima` e da tabela.
CREATE TABLE "prescricoes" (
	"id" text PRIMARY KEY NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"paciente_id" text NOT NULL,
	"internacao_id" text NOT NULL,
	"medico_id" text NOT NULL,
	"responsavel_id" text NOT NULL,
	"assinatura" jsonb NOT NULL,
	"valida_ate" timestamp with time zone NOT NULL,
	"situacao" text NOT NULL,
	"encerramento" jsonb,
	"renovada_de" text,
	"itens" jsonb NOT NULL,
	"eventos" jsonb NOT NULL,
	CONSTRAINT "prescricoes_situacao" CHECK ("prescricoes"."situacao" in ('ativa', 'encerrada', 'substituida'))
);
--> statement-breakpoint
ALTER TABLE "dispensacoes" ADD COLUMN "prescricao_id" text;--> statement-breakpoint
ALTER TABLE "medicamentos" ADD COLUMN "dose_maxima" jsonb;--> statement-breakpoint
ALTER TABLE "prescricoes" ADD CONSTRAINT "prescricoes_paciente_id_pacientes_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."pacientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescricoes" ADD CONSTRAINT "prescricoes_internacao_id_internacoes_id_fk" FOREIGN KEY ("internacao_id") REFERENCES "public"."internacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescricoes" ADD CONSTRAINT "prescricoes_medico_id_medicos_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medicos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescricoes" ADD CONSTRAINT "prescricoes_responsavel_id_medicos_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."medicos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "prescricoes_internacao" ON "prescricoes" USING btree ("internacao_id","criado_em");--> statement-breakpoint
CREATE INDEX "prescricoes_paciente" ON "prescricoes" USING btree ("paciente_id");--> statement-breakpoint
CREATE INDEX "prescricoes_situacao" ON "prescricoes" USING btree ("situacao");--> statement-breakpoint
ALTER TABLE "dispensacoes" ADD CONSTRAINT "dispensacoes_prescricao_id_prescricoes_id_fk" FOREIGN KEY ("prescricao_id") REFERENCES "public"."prescricoes"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE TRIGGER "prescricoes_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "prescricoes"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
--> statement-breakpoint
CREATE TRIGGER "prescricoes_avisar" AFTER INSERT OR UPDATE OR DELETE ON "prescricoes"
  FOR EACH ROW EXECUTE FUNCTION medicore_avisar();
--> statement-breakpoint
CREATE TRIGGER "prescricoes_avisar_tudo" AFTER TRUNCATE ON "prescricoes"
  FOR EACH STATEMENT EXECUTE FUNCTION medicore_avisar_tudo();
