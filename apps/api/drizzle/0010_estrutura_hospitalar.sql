-- Fase 34 (BL-30, D39) — Estrutura hospitalar editável.
-- 1. Os setores saem de `config/setores.ts` e viram a tabela `setores`, com os 4 de partida e os
--    mesmos ids (os leitos já apontam para eles). Nada é excluído: a desativação guarda o motivo.
-- 2. Os leitos ganham a desativação (status `desativado`) e a chave estrangeira para o setor.
-- 3. A trilha da auditoria nos setores, como nas outras tabelas do domínio.
CREATE TABLE "setores" (
	"id" text PRIMARY KEY NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"nome" text NOT NULL,
	"tipo" text NOT NULL,
	"ordem" integer NOT NULL,
	"departamento_id" text,
	"desativacao" jsonb,
	CONSTRAINT "setores_tipo" CHECK ("setores"."tipo" in ('internacao', 'observacao'))
);
--> statement-breakpoint
ALTER TABLE "leitos" ADD COLUMN "desativacao" jsonb;--> statement-breakpoint
CREATE UNIQUE INDEX "setores_nome_unico" ON "setores" USING btree (lower("nome"));--> statement-breakpoint
-- Os setores de partida (os mesmos de `SETORES_PADRAO`), antes da chave estrangeira. Num banco
-- que já os tenha (de novo a partir de uma cópia), nada muda.
INSERT INTO "setores" ("id", "versao", "criado_em", "atualizado_em", "nome", "tipo", "ordem", "departamento_id") VALUES
  ('uti', 1, '2026-01-01T03:00:00Z', '2026-01-01T03:00:00Z', 'UTI', 'internacao', 1, 'clinica-geral'),
  ('enfermaria', 1, '2026-01-01T03:00:00Z', '2026-01-01T03:00:00Z', 'Enfermaria', 'internacao', 2, 'clinica-geral'),
  ('apartamento', 1, '2026-01-01T03:00:00Z', '2026-01-01T03:00:00Z', 'Apartamento', 'internacao', 3, 'clinica-geral'),
  ('observacao', 1, '2026-01-01T03:00:00Z', '2026-01-01T03:00:00Z', 'Observação (Emergência)', 'observacao', 4, NULL)
ON CONFLICT ("id") DO NOTHING;--> statement-breakpoint
ALTER TABLE "leitos" ADD CONSTRAINT "leitos_setor_id_setores_id_fk" FOREIGN KEY ("setor_id") REFERENCES "public"."setores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint

-- BL-03.1: gravações dos setores na trilha.
CREATE TRIGGER "setores_auditoria" AFTER INSERT OR UPDATE OR DELETE ON "setores"
  FOR EACH ROW EXECUTE FUNCTION medicore_auditar();
