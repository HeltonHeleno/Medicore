-- Fase 30 (BL-04.2, D33) — Criptografia de campo: índices cegos (HMAC) para a unicidade e a busca
-- exata de CPF, telefone e e-mail, que passam a ficar cifrados (a cifra é feita pela API, que tem a
-- chave; os dados que já existiam são cifrados pelo `migrar.js`, logo depois desta migração).
DROP INDEX "medicos_email_unico";--> statement-breakpoint
DROP INDEX "pacientes_cpf_unico";--> statement-breakpoint
ALTER TABLE "medicos" ADD COLUMN "telefone_hash" text;--> statement-breakpoint
ALTER TABLE "medicos" ADD COLUMN "email_hash" text;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "cpf_hash" text;--> statement-breakpoint
ALTER TABLE "pacientes" ADD COLUMN "telefone_hash" text;--> statement-breakpoint
CREATE UNIQUE INDEX "medicos_email_hash_unico" ON "medicos" USING btree ("email_hash");--> statement-breakpoint
CREATE INDEX "medicos_telefone_hash" ON "medicos" USING btree ("telefone_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "pacientes_cpf_hash_unico" ON "pacientes" USING btree ("cpf_hash");--> statement-breakpoint
CREATE INDEX "pacientes_telefone_hash" ON "pacientes" USING btree ("telefone_hash");--> statement-breakpoint

-- A trilha da auditoria (Fase 29) mostra "(cifrado)" no lugar do texto cifrado, e os índices cegos
-- não entram.
CREATE OR REPLACE FUNCTION medicore_ocultar(valor jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  k text;
  v jsonb;
  r jsonb;
BEGIN
  IF jsonb_typeof(valor) = 'object' THEN
    r := '{}'::jsonb;
    FOR k, v IN SELECT * FROM jsonb_each(valor) LOOP
      IF k IN ('senha_hash', 'mfa_segredo', 'csrf', 'codigo_hash', 'cpf_hash', 'telefone_hash',
               'email_hash') THEN
        CONTINUE;
      ELSIF jsonb_typeof(v) = 'string' AND left(v #>> '{}', 7) = 'enc:v1:' THEN
        r := r || jsonb_build_object(k, '(cifrado)');
      ELSIF k IN ('cpf', 'cns', 'documento', 'numero_documento', 'numeroDocumento')
            AND jsonb_typeof(v) = 'string' THEN
        r := r || jsonb_build_object(k, medicore_ocultar_documento(v #>> '{}'));
      ELSE
        r := r || jsonb_build_object(k, medicore_ocultar(v));
      END IF;
    END LOOP;
    RETURN r;
  ELSIF jsonb_typeof(valor) = 'array' THEN
    SELECT coalesce(jsonb_agg(medicore_ocultar(e) ORDER BY i), '[]'::jsonb) INTO r
      FROM jsonb_array_elements(valor) WITH ORDINALITY x(e, i);
    RETURN r;
  END IF;
  RETURN valor;
END
$$;
--> statement-breakpoint

-- O gatilho compara os valores reais (o texto cifrado muda quando o valor muda) e só mascara na
-- hora de gravar a trilha; os índices cegos ficam de fora.
CREATE OR REPLACE FUNCTION medicore_auditar() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  ctx jsonb := nullif(current_setting('medicore.contexto', true), '')::jsonb;
  ignorar text[] := ARRAY['versao', 'atualizado_em', 'criado_em', 'ultimo_acesso_em',
                          'senha_hash', 'mfa_segredo', 'cpf_hash', 'telefone_hash', 'email_hash'];
  antes jsonb;
  depois jsonb;
  linha jsonb;
  campos jsonb := '{}'::jsonb;
  acao text;
  k text;
  a jsonb;
  d jsonb;
  n integer;
  momento timestamptz;
BEGIN
  IF current_setting('medicore.auditar', true) = 'nao'
     AND session_user <> 'medicore_app'
     AND NOT EXISTS (
       SELECT 1 FROM pg_auth_members m
         JOIN pg_roles g ON g.oid = m.roleid AND g.rolname = 'medicore_app'
         JOIN pg_roles u ON u.oid = m.member AND u.rolname = session_user) THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    acao := 'inclusao';
    depois := to_jsonb(NEW);
    linha := depois;
  ELSIF TG_OP = 'UPDATE' THEN
    acao := 'alteracao';
    antes := to_jsonb(OLD);
    depois := to_jsonb(NEW);
    linha := depois;
  ELSE
    acao := 'exclusao';
    antes := to_jsonb(OLD);
    linha := antes;
  END IF;

  FOR k IN SELECT jsonb_object_keys(linha) LOOP
    CONTINUE WHEN k = ANY (ignorar);
    a := antes -> k;
    d := depois -> k;
    CONTINUE WHEN a IS NOT DISTINCT FROM d;
    CONTINUE WHEN TG_OP = 'INSERT' AND (d IS NULL OR d = 'null'::jsonb);
    CONTINUE WHEN TG_OP = 'DELETE' AND (a IS NULL OR a = 'null'::jsonb);
    n := CASE WHEN jsonb_typeof(a) = 'array' THEN jsonb_array_length(a) END;
    IF jsonb_typeof(a) = 'array' AND jsonb_typeof(d) = 'array' AND jsonb_array_length(d) > n
       AND (SELECT coalesce(jsonb_agg(e ORDER BY i), '[]'::jsonb)
              FROM jsonb_array_elements(d) WITH ORDINALITY x(e, i) WHERE i <= n) = a THEN
      campos := campos || jsonb_build_object(k, jsonb_build_object('adicionados',
        medicore_ocultar((SELECT jsonb_agg(e ORDER BY i)
                            FROM jsonb_array_elements(d) WITH ORDINALITY x(e, i) WHERE i > n))));
    ELSE
      -- Mascara pelo nome do campo (CPF) e pelo conteúdo (texto cifrado).
      campos := campos || jsonb_build_object(k, jsonb_build_object(
        'antes', medicore_ocultar(jsonb_build_object(k, a)) -> k,
        'depois', medicore_ocultar(jsonb_build_object(k, d)) -> k));
    END IF;
  END LOOP;

  IF TG_OP = 'UPDATE' AND campos = '{}'::jsonb THEN
    RETURN NULL;
  END IF;

  linha := medicore_ocultar(linha);
  momento := coalesce((ctx ->> 'em')::timestamptz, now());
  INSERT INTO auditoria (em, dia, usuario_id, usuario_nome, ip, agente, origem, acao, entidade,
                         registro_id, paciente_id, campos)
  VALUES (momento, (momento AT TIME ZONE 'America/Sao_Paulo')::date,
          ctx ->> 'usuarioId', ctx ->> 'usuarioNome', ctx ->> 'ip', ctx ->> 'agente',
          coalesce(ctx ->> 'origem', 'banco'), acao, TG_TABLE_NAME,
          coalesce(linha ->> 'id', linha ->> 'usuario_id'),
          CASE WHEN TG_TABLE_NAME = 'pacientes' THEN linha ->> 'id' ELSE linha ->> 'paciente_id' END,
          campos);
  RETURN NULL;
END
$$;
