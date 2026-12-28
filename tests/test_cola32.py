import sqlite3
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import cola32 as c


class Cola(unittest.TestCase):
    def test_carga(self):
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('create table jobs(id text primary key,role text,task text,prompt text,state text,attempt integer default 0,result text)')
        db.executemany("insert into jobs(id,state,attempt) values(?,?,?)",
                       ((str(i),'done',1) for i in range(20000)))
        db.executemany("insert into jobs(id,state,attempt) values(?,?,?)",
                       [('x','queued',2),('y','queued',0),('z','running',1),('w','queued',0)])
        db.commit()
        def medir():
            pasos=[]
            db.set_progress_handler(lambda: pasos.append(1),100)
            datos=[db.execute(q).fetchone() for q in (c.SIGUIENTE,c.ACTIVAS)]
            db.set_progress_handler(None,0)
            return datos,len(pasos)
        self.assertFalse(c.optimizar(db)['cambio'])
        antes,n=medir()
        self.assertTrue(c.optimizar(db,True)['cambio'])
        despues,m=medir()
        self.assertEqual(antes,despues)
        self.assertEqual(despues,[(20002,),(4,)])
        self.assertLess(m,n)
        self.assertFalse(c.optimizar(db,True)['cambio'])
        print('Bloques de 100 instrucciones SQLite',n,m)

    def test_rechaza_otra_base(self):
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        with self.assertRaises(ValueError):
            c.optimizar(db,True)
