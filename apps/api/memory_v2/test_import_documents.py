import hashlib,json,pathlib,tempfile,unittest
from import_documents import ingest


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=pathlib.Path(self.tmp.name)
        self.doc=self.root/'operacao.md';self.doc.write_text('local memory documentacao operacional com origem.\n'*60)
        self.manifest=self.root/'manifest.json';self.spec={'path':str(self.doc),'scope':'lab','title':'Operacao','entities':['memory']}
        self.manifest.write_text(json.dumps([self.spec]));self.db=self.root/'active.sqlite';self.sources=self.root/'sources'

    def tearDown(self):self.tmp.cleanup()

    def test_snapshot_hash_and_replay(self):
        a=ingest(self.db,self.manifest,self.sources);b=ingest(self.db,self.manifest,self.sources)
        self.assertEqual(a['documents'][0]['source_hash'],hashlib.sha256(self.doc.read_bytes()).hexdigest())
        self.assertGreater(a['documents'][0]['states']['inserted'],0);self.assertNotIn('inserted',b['documents'][0]['states'])
        snapshot=pathlib.Path(a['documents'][0]['snapshot']);self.assertEqual(snapshot.read_bytes(),self.doc.read_bytes())

    def test_sensitive_document_excluded_before_snapshot(self):
        self.doc.write_text('senha=synthetic-forbidden\n')
        r=ingest(self.db,self.manifest,self.sources)
        self.assertEqual(r['documents_processed'],0);self.assertEqual(r['skipped'][0]['reason'],'sensitive_pattern');self.assertEqual(list(self.sources.iterdir()),[])

    def test_manifest_limit(self):
        self.manifest.write_text(json.dumps([self.spec]*26))
        with self.assertRaises(ValueError):ingest(self.db,self.manifest,self.sources)
        self.assertFalse(self.db.exists())

    def test_size_limit_before_database(self):
        self.doc.write_text('x'*262145)
        with self.assertRaises(ValueError):ingest(self.db,self.manifest,self.sources)
        self.assertFalse(self.db.exists())

    def test_private_path_excluded(self):
        private=self.root/'private';private.mkdir();file=private/'doc.md';file.write_text('internal data')
        self.spec['path']=str(file);self.manifest.write_text(json.dumps([self.spec]))
        with self.assertRaises(ValueError):ingest(self.db,self.manifest,self.sources)
        self.assertFalse(self.db.exists())

    def test_snapshot_corruption_fails(self):
        r=ingest(self.db,self.manifest,self.sources);pathlib.Path(r['documents'][0]['snapshot']).write_text('corrupt')
        with self.assertRaises(ValueError):ingest(self.db,self.manifest,self.sources)


if __name__=='__main__':unittest.main()
