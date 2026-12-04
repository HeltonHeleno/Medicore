-- Fase 33 (BL-18, D38) — Alergias estruturadas.
-- O texto livre de antes (`alergias`) fica como "texto antigo": não é convertido aqui. A revisão
-- (BL-18.4) é feita por uma pessoa, com as sugestões do domínio (A10 adaptado), e grava os itens
-- em `alergias_lista` e a data em `alergias_revisadas`. "Sem alergias conhecidas" é registrado
-- de propósito (R-AL2), diferente de "não informadas" (R-F15).
ALTER TABLE "pacientes" ADD COLUMN "alergias_lista" jsonb;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "sem_alergias_conhecidas" jsonb;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "alergias_revisadas" jsonb;