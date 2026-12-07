-- Fase 35 (BL-23, D40) — A tabela CID-10 do DATASUS (códigos com as marcas de sexo e asterisco,
-- capítulos, grupos e as versões importadas) e o diagnóstico (CID principal e secundários, com a
-- descrição) nas internações, nos pedidos de leito e nos atendimentos. A tabela é dado de
-- referência: a aplicação só lê; quem importa é a migração (`garantirCid10`, com o usuário dono)
-- e o comando `cid10-importar`.
CREATE TABLE "cid10" (
	"codigo" text PRIMARY KEY NOT NULL,
	"descricao" text NOT NULL,
	"categoria" text NOT NULL,
	"capitulo" integer NOT NULL,
	"escolhivel" boolean NOT NULL,
	"sexo" text,
	"asterisco" boolean DEFAULT false NOT NULL,
	"vigente" boolean DEFAULT true NOT NULL,
	"versao" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cid10_capitulos" (
	"numero" integer PRIMARY KEY NOT NULL,
	"inicio" text NOT NULL,
	"fim" text NOT NULL,
	"descricao" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cid10_grupos" (
	"inicio" text NOT NULL,
	"fim" text NOT NULL,
	"descricao" text NOT NULL,
	CONSTRAINT "cid10_grupos_inicio_fim_pk" PRIMARY KEY("inicio","fim")
);
--> statement-breakpoint
CREATE TABLE "cid10_versoes" (
	"versao" text PRIMARY KEY NOT NULL,
	"importada_em" timestamp with time zone NOT NULL,
	"codigos" integer NOT NULL,
	"origem" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "atendimentos" ADD COLUMN "diagnostico" jsonb;--> statement-breakpoint
ALTER TABLE "internacoes" ADD COLUMN "diagnostico" jsonb;--> statement-breakpoint
ALTER TABLE "solicitacoes" ADD COLUMN "diagnostico" jsonb;--> statement-breakpoint
CREATE INDEX "cid10_categoria" ON "cid10" USING btree ("categoria");--> statement-breakpoint
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "cid10", "cid10_capitulos", "cid10_grupos", "cid10_versoes" FROM medicore_app;
