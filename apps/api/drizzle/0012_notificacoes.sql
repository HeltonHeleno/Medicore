-- Fase 37 (BL-44, D42) — Notificações do sino: são derivadas da situação de agora, então nada é
-- gravado por notificação. Estas tabelas guardam só quem leu cada uma (pela chave, por 90 dias) e
-- os grupos que cada usuário desligou. Sem auditoria: não há dado pessoal nem clínico.
CREATE TABLE "notificacoes_lidas" (
	"usuario_id" text NOT NULL,
	"chave" text NOT NULL,
	"lida_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notificacoes_lidas_usuario_id_chave_pk" PRIMARY KEY("usuario_id","chave")
);
--> statement-breakpoint
CREATE TABLE "notificacoes_preferencias" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"desligados" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notificacoes_lidas" ADD CONSTRAINT "notificacoes_lidas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacoes_preferencias" ADD CONSTRAINT "notificacoes_preferencias_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notificacoes_lidas_em" ON "notificacoes_lidas" USING btree ("lida_em");