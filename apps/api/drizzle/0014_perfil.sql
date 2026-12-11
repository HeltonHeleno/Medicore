-- Fase 39 (BL-51) — "Meu perfil": nome de exibição, telefone (cifrado na API), versão da foto e
-- preferências na conta; o dispositivo de cada sessão (resumo do User-Agent); a foto numa tabela
-- própria (fora da trilha: a troca aparece por `usuarios.foto_em`) e o segredo do MFA em troca
-- (`mfa_pendentes`, até o primeiro código). Volta: DROP das duas tabelas e das colunas novas.
CREATE TABLE "mfa_pendentes" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"segredo" text NOT NULL,
	"criado_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios_fotos" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"foto" text NOT NULL,
	"atualizada_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sessoes" ADD COLUMN "dispositivo" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "nome_exibicao" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "telefone" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "foto_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "preferencias" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "mfa_pendentes" ADD CONSTRAINT "mfa_pendentes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios_fotos" ADD CONSTRAINT "usuarios_fotos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;