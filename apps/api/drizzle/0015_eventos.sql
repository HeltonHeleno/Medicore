-- Fase 42 (BL-06.1, D45, R-TR1) — Aviso de cada gravação para o canal de tempo real. Um gatilho por
-- tabela que as telas assinam chama `pg_notify('medicore_eventos', …)` com a tabela, o `id` e a
-- `versao` da linha — nunca o conteúdo. O PostgreSQL só entrega o aviso **depois do commit** (e
-- nunca o de uma transação desfeita), e entrega a todas as instâncias da API que fazem `LISTEN`.
-- O `TRUNCATE` (reinício dos testes, restauração da demonstração) avisa a tabela inteira (sem `id`).
-- Diferente da auditoria, avisa sempre (inclusive na semeadura): a tela precisa recarregar.
-- Volta: DROP dos gatilhos `*_avisar` e `*_avisar_tudo` e das duas funções.
CREATE OR REPLACE FUNCTION medicore_avisar() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  linha jsonb := to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END);
BEGIN
  PERFORM pg_notify('medicore_eventos', json_build_object(
    't', TG_TABLE_NAME,
    'id', linha ->> 'id',
    'v', (linha ->> 'versao')::integer)::text);
  RETURN NULL;
END
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION medicore_avisar_tudo() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('medicore_eventos', json_build_object('t', TG_TABLE_NAME)::text);
  RETURN NULL;
END
$$;
--> statement-breakpoint

DO $$
DECLARE
  t text;
BEGIN
  -- As mesmas tabelas de `COLECAO_DA_TABELA` (`packages/dominio/src/contrato/eventos.ts`).
  FOREACH t IN ARRAY ARRAY['pacientes', 'medicos', 'consultas', 'atividades', 'bloqueios_agenda',
    'setores', 'leitos', 'internacoes', 'solicitacoes', 'atendimentos', 'medicamentos', 'lotes',
    'movimentacoes', 'dispensacoes', 'resumos'] LOOP
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I '
                   'FOR EACH ROW EXECUTE FUNCTION medicore_avisar()', t || '_avisar', t);
    EXECUTE format('CREATE TRIGGER %I AFTER TRUNCATE ON %I '
                   'FOR EACH STATEMENT EXECUTE FUNCTION medicore_avisar_tudo()', t || '_avisar_tudo', t);
  END LOOP;
END
$$;
