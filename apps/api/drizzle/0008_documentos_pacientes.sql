-- Fase 32 (BL-13, D37) — Pacientes sem CPF.
-- O paciente passa a ter exatamente uma identificação: o CPF (todos os cadastros atuais), outro
-- documento (CNS, passaporte, RNE/CRNM; o número vai cifrado e "tipo:número" tem índice cego único,
-- R-ID1) ou "sem documento" (recém-nascido, não identificado, outro). O não identificado da
-- emergência fica sem consentimento até ser identificado. `mae_id` liga o recém-nascido à mãe e
-- `unido_a` marca o cadastro unido a outro (BL-13.4).
ALTER TABLE "pacientes" ALTER COLUMN "cpf" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "pacientes" ALTER COLUMN "consentimento_lgpd" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "documento" jsonb;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "sem_documento" jsonb;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "mae_id" text;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "unido_a" jsonb;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "documento_hash" text;--> statement-breakpoint
CREATE UNIQUE INDEX "pacientes_documento_hash_unico" ON "pacientes" USING btree ("documento_hash");--> statement-breakpoint
CREATE INDEX "pacientes_mae" ON "pacientes" USING btree ("mae_id");--> statement-breakpoint
ALTER TABLE "pacientes" ADD CONSTRAINT "pacientes_uma_identificacao" CHECK ("pacientes"."unido_a" is not null or (num_nonnulls("pacientes"."cpf", "pacientes"."documento", "pacientes"."sem_documento") = 1));