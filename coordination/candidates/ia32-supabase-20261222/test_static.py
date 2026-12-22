"""Text-level checks only; execute verify.sql separately on the real target."""
import pathlib,re,unittest
class SchemaContract(unittest.TestCase):
 def setUp(self):
  root=pathlib.Path(__file__).parent
  self.schema=(root/'schema.sql').read_text()
  self.verify=(root/'verify.sql').read_text()
 def test_transaction(self):
  self.assertTrue(self.schema.startswith('BEGIN;'));self.assertTrue(self.schema.rstrip().endswith('COMMIT;'))
 def test_no_exposure(self):
  self.assertNotRegex(self.schema,r'(?im)^\s*(GRANT|CREATE POLICY|DROP|TRUNCATE|DELETE)\b')
  self.assertEqual(self.schema.count('FROM PUBLIC, anon, authenticated'),2)
 def test_tables(self):
  for table in ('jobs','heartbeat','rate'):
   with self.subTest(table=table):
    self.assertIn('CREATE TABLE IF NOT EXISTS ia32_private.'+table,self.schema)
    for state in ('ENABLE','FORCE'):
     self.assertIn(f'ALTER TABLE ia32_private.{table} {state} ROW LEVEL SECURITY;',self.schema)
 def test_jobs(self):
  self.assertIn("('verify_assets','validate_configuration','check_project_health')",self.schema)
  self.assertIn('PRIMARY KEY',self.schema);self.assertIn("status = 'queued'",self.schema)
 def test_verify(self):
  for guard in ('BEGIN READ ONLY','aclexplode','has_schema_privilege','has_table_privilege','has_any_column_privilege','relforcerowsecurity','pg_policies','pg_constraint','pg_publication_tables','ROLLBACK'):
   self.assertIn(guard,self.verify)
if __name__=='__main__':unittest.main()
