BEGIN READ ONLY;
DO $$
DECLARE
  nsp oid := to_regnamespace('ia32_private');
  rel oid;
  role_name text;
  table_name text;
BEGIN
  IF nsp IS NULL THEN RAISE EXCEPTION 'Missing ia32_private schema'; END IF;
  IF EXISTS (SELECT 1 FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a WHERE n.oid=nsp AND a.grantee=0) THEN
    RAISE EXCEPTION 'PUBLIC schema grant remains';
  END IF;
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF has_schema_privilege(role_name,nsp,'USAGE,CREATE') THEN RAISE EXCEPTION 'Schema grant for %',role_name; END IF;
  END LOOP;
  FOREACH table_name IN ARRAY ARRAY['jobs','heartbeat','rate'] LOOP
    rel := to_regclass(format('ia32_private.%I',table_name));
    IF rel IS NULL OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=rel AND relkind='r' AND relrowsecurity AND relforcerowsecurity) THEN RAISE EXCEPTION 'Missing table or RLS: %', table_name; END IF;
    IF EXISTS (SELECT 1 FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE c.oid=rel AND a.grantee=0) THEN RAISE EXCEPTION 'PUBLIC table grant: %',table_name; END IF;
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF has_table_privilege(role_name,rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         OR has_any_column_privilege(role_name,rel,'SELECT,INSERT,UPDATE,REFERENCES') THEN
        RAISE EXCEPTION 'Table grant for % on %',role_name,table_name;
      END IF;
    END LOOP;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint c
    WHERE c.conrelid='ia32_private.jobs'::regclass AND c.contype='p'
      AND pg_get_constraintdef(c.oid)='PRIMARY KEY (id)')
    OR NOT EXISTS (SELECT 1 FROM pg_constraint c
    WHERE c.conrelid='ia32_private.jobs'::regclass AND c.contype='c' AND c.convalidated
      AND pg_get_constraintdef(c.oid) LIKE '%verify_assets%validate_configuration%check_project_health%')
    THEN RAISE EXCEPTION 'Missing jobs idempotency or allowlist constraint'; END IF;
  IF EXISTS (SELECT 1 FROM pg_publication_tables WHERE schemaname='ia32_private')
    THEN RAISE EXCEPTION 'Private schema appears in a publication'; END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='ia32_private' AND tablename IN ('jobs','heartbeat','rate')) THEN RAISE EXCEPTION 'Unexpected RLS policy'; END IF;
END;
$$;
ROLLBACK;
