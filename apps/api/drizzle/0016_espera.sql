-- Fase 44 (BL-12, D47, R-EN1) — Encaixes e lista de espera.
-- `consultas.encaixe`: `{ justificativa }` da consulta marcada fora da grade (nulo = da grade).
-- `lista_espera`: pacientes aguardando por médico ou departamento; a saída fica em `saida`.
-- Volta: DROP da tabela `lista_espera` e da coluna `encaixe` (antes, cancelar os encaixes que se
-- sobrepõem) e o `EXCLUDE` de volta ao da `0001`.
CREATE TABLE "lista_espera" (
	"id" text PRIMARY KEY NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"paciente_id" text NOT NULL,
	"medico_id" text,
	"departamento_id" text NOT NULL,
	"periodos" jsonb NOT NULL,
	"prioridade" text NOT NULL,
	"observacao" text,
	"autor" text NOT NULL,
	"autor_id" text,
	"saida" jsonb
);
--> statement-breakpoint
ALTER TABLE "consultas" ADD COLUMN "encaixe" jsonb;--> statement-breakpoint
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_paciente_id_pacientes_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."pacientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_medico_id_medicos_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medicos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lista_espera_paciente" ON "lista_espera" USING btree ("paciente_id");--> statement-breakpoint
CREATE INDEX "lista_espera_medico" ON "lista_espera" USING btree ("medico_id");--> statement-breakpoint

-- R-EN1: o encaixe pode sobrepor outra consulta do médico. O `EXCLUDE` da `0001` continua para as
-- consultas da grade; a consulta da grade sobre um encaixe é recusada pela regra (E-04), dentro da
-- trava da agenda do médico.
ALTER TABLE "consultas" DROP CONSTRAINT "consultas_sem_sobreposicao_por_medico";
--> statement-breakpoint
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_sem_sobreposicao_por_medico"
  EXCLUDE USING gist ("medico_id" WITH =, tstzrange("inicio", "fim", '[)') WITH &&)
  WHERE ("status" = 'agendada' AND "encaixe" IS NULL);
--> statement-breakpoint

-- BL-03: a lista de espera entra na trilha da auditoria; Fase 42: e no canal de tempo real.
CREATE TRIGGER "lista_espera_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "lista_espera"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
--> statement-breakpoint
CREATE TRIGGER "lista_espera_avisar" AFTER INSERT OR UPDATE OR DELETE ON "lista_espera"
  FOR EACH ROW EXECUTE FUNCTION medicore_avisar();
--> statement-breakpoint
CREATE TRIGGER "lista_espera_avisar_tudo" AFTER TRUNCATE ON "lista_espera"
  FOR EACH STATEMENT EXECUTE FUNCTION medicore_avisar_tudo();
