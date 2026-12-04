-- Fase 31 (BL-10, D36) — Agenda por dia da semana e bloqueios.
-- 1. A disponibilidade dos médicos passa do horário único com pausa para as janelas por dia da
--    semana (a pausa vira o espaço entre duas janelas; os horários livres ficam iguais). É a mesma
--    conversão de `disponibilidadeDoFormatoAntigo` (packages/dominio/src/utils/agenda.ts).
-- 2. Os bloqueios de agenda (de um médico ou do hospital todo), com a trilha da auditoria.
CREATE TABLE "bloqueios_agenda" (
	"id" text PRIMARY KEY NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"medico_id" text,
	"inicio" timestamp with time zone NOT NULL,
	"fim" timestamp with time zone NOT NULL,
	"motivo" text NOT NULL,
	"observacao" text,
	"autor" text NOT NULL,
	"autor_id" text,
	CONSTRAINT "bloqueios_fim_depois_do_inicio" CHECK ("bloqueios_agenda"."fim" > "bloqueios_agenda"."inicio")
);
--> statement-breakpoint
ALTER TABLE "bloqueios_agenda" ADD CONSTRAINT "bloqueios_agenda_medico_id_medicos_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medicos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bloqueios_agenda_fim" ON "bloqueios_agenda" USING btree ("fim");--> statement-breakpoint
CREATE INDEX "bloqueios_agenda_medico" ON "bloqueios_agenda" USING btree ("medico_id");--> statement-breakpoint

-- A conversão é de formato, não uma edição de alguém: fica fora da trilha (só o dono das tabelas
-- desliga a auditoria, Fase 29).
SELECT set_config('medicore.auditar', 'nao', true);--> statement-breakpoint
UPDATE "medicos" m
   SET "disponibilidade" = jsonb_build_object(
     'semana', (
       SELECT jsonb_agg(
                CASE WHEN m."disponibilidade" -> 'diasSemana' @> jsonb_build_array(d)
                     THEN CASE WHEN jsonb_typeof(m."disponibilidade" -> 'pausa') = 'object'
                               THEN jsonb_build_array(
                                      jsonb_build_object('inicio', m."disponibilidade" -> 'inicio',
                                                         'fim', m."disponibilidade" -> 'pausa' -> 'inicio'),
                                      jsonb_build_object('inicio', m."disponibilidade" -> 'pausa' -> 'fim',
                                                         'fim', m."disponibilidade" -> 'fim'))
                               ELSE jsonb_build_array(
                                      jsonb_build_object('inicio', m."disponibilidade" -> 'inicio',
                                                         'fim', m."disponibilidade" -> 'fim'))
                          END
                     ELSE '[]'::jsonb
                END ORDER BY d)
         FROM generate_series(0, 6) AS d),
     'duracaoPadraoMin', m."disponibilidade" -> 'duracaoPadraoMin')
 WHERE m."disponibilidade" ? 'diasSemana';--> statement-breakpoint
SELECT set_config('medicore.auditar', '', true);--> statement-breakpoint

-- BL-03.1: gravações dos bloqueios na trilha, como as outras tabelas do domínio.
CREATE TRIGGER "bloqueios_agenda_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "bloqueios_agenda"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
