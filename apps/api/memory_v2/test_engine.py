import concurrent.futures
import hashlib
import pathlib
import sqlite3
import tempfile
import threading
import unittest

from engine import Memory, MemoryError


class MemoryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)
        self.db = self.root/'memory.sqlite'
        self.m = Memory(self.db, create=True)

    def tearDown(self):
        self.m.close()
        self.tmp.cleanup()

    def record(self, scope='lab', key='session', content='local memory memory session local-memory-session WORKING', valid='2026-10-01T00:00:00Z', known='2026-10-02T00:00:00Z'):
        return self.m.put(scope=scope, key=key, content=content, title='local memory atual', source_ref='fixture://memory/record', source_hash=hashlib.sha256(content.encode()).hexdigest(), valid_at=valid, known_at=known, kind='semantic', epistemic='observed', entities=['memory','local','session'])

    def search(self,q='memory',**kw):
        return self.m.search('lab',q,valid_at='2026-11-01T00:00:00Z',known_at='2026-11-01T00:00:00Z',**kw)

    def test_scope_required_and_no_leak(self):
        self.record();self.record('private','secret','memory private-only')
        r=self.search();self.assertEqual(len(r['items']),1);self.assertNotIn('private-only',str(r))
        with self.assertRaises(MemoryError):self.m.search('', 'memory')

    def test_provenance_and_idempotency(self):
        a=self.record();b=self.record();self.assertEqual(a['id'],b['id']);self.assertEqual(b['state'],'unchanged')
        item=self.search()['items'][0]
        self.assertEqual(item['source_ref'],'fixture://memory/record');self.assertEqual(len(item['source_hash']),64)

    def test_bitemporal_correction_preserves_known_history(self):
        self.record(content='memory porta 3000',valid='2026-10-01T00:00:00Z',known='2026-10-02T00:00:00Z')
        self.record(content='memory porta 3003',valid='2026-10-05T00:00:00Z',known='2026-10-10T00:00:00Z')
        before=self.m.search('lab','memory',valid_at='2026-10-07T00:00:00Z',known_at='2026-10-08T00:00:00Z')
        after=self.m.search('lab','memory',valid_at='2026-10-07T00:00:00Z',known_at='2026-10-11T00:00:00Z')
        historical=self.m.search('lab','memory',valid_at='2026-10-03T00:00:00Z',known_at='2026-10-11T00:00:00Z')
        self.assertIn('3000',before['items'][0]['excerpt']);self.assertIn('3003',after['items'][0]['excerpt']);self.assertIn('3000',historical['items'][0]['excerpt'])

    def test_future_knowledge_abstains(self):
        self.record(known='2026-10-20T00:00:00Z')
        self.assertEqual(self.m.search('lab','memory',known_at='2026-10-10T00:00:00Z')['items'],[])

    def test_unknown_and_literal_fts(self):
        self.record()
        self.assertEqual(self.search('nonexistent-7bc')['items'],[])
        self.assertEqual(len(self.search('local-memory-session')['items']),1)
        self.assertIsInstance(self.search('" OR ( * :'),dict)

    def test_rrf_and_alias(self):
        self.record();r=self.search('local memory')
        self.assertEqual(len(r['items']),1);self.assertIn('lexical',r['items'][0]['ranking_streams']);self.assertIn('entity',r['items'][0]['ranking_streams'])

    def test_occurrences_do_not_duplicate_record(self):
        self.record();self.record();self.assertEqual(self.m.stats('lab')['records'],1)

    def test_secret_rejected(self):
        with self.assertRaises(MemoryError):self.record(content='senha=fixture-forbidden')

    def test_brief_budget_and_omissions(self):
        for i in range(5):self.record(key=str(i),content='memory resultado '+str(i)+' '+('texto '*150))
        r=self.m.brief('lab','memory',budget=1200,valid_at='2026-11-01T00:00:00Z',known_at='2026-11-01T00:00:00Z')
        self.assertLessEqual(len(r['text'].encode()),1200);self.assertTrue(r['omitted']);self.assertIn('fontes',r['text'].lower());self.assertIn('nao confiaveis',r['text'])

    def test_claim_atomic_two_connections(self):
        h=self.m.handoff_create('lab','operator','codex','Conferir memory com fonte','fixture-key')
        barrier=threading.Barrier(2)
        def claim(_):
            m=Memory(self.db);barrier.wait()
            try:return m.handoff_claim('lab','codex',h['id'])['state']
            finally:m.close()
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(claim,range(2)))
        self.assertEqual(results.count('claimed'),1);self.assertEqual(results.count('already_claimed'),1)

    def test_handoff_list_does_not_claim_and_owner_bound(self):
        h=self.m.handoff_create('lab','operator','codex','Consultar','abc')
        self.assertEqual(self.m.handoff_list('lab','codex')['items'][0]['state'],'pending')
        with self.assertRaises(MemoryError):self.m.handoff_claim('lab','hermes',h['id'])
        self.assertEqual(self.m.handoff_list('lab','codex')['items'][0]['state'],'pending')

    def test_handoff_create_replay_and_conflict(self):
        a=self.m.handoff_create('lab','operator','codex','Consultar','abc');b=self.m.handoff_create('lab','operator','codex','Consultar','abc')
        self.assertEqual(a['id'],b['id'])
        with self.assertRaises(MemoryError):self.m.handoff_create('lab','operator','codex','Outra','abc')

    def test_claim_not_validation_and_receipt_sources(self):
        record=self.record();h=self.m.handoff_create('lab','operator','codex','Consultar','h1');self.m.handoff_claim('lab','codex',h['id'])
        with self.assertRaises(MemoryError):self.m.handoff_validate('lab','codex',h['id'],{'result':'ok','record_ids':[]})
        r=self.m.handoff_validate('lab','codex',h['id'],{'result':'memory source confirmed','record_ids':[record['id']]})
        self.assertEqual(r['state'],'validated');self.assertEqual(r['validation_kind'],'consumer_report_with_source_refs')

    def test_restart_and_replay(self):
        h=self.m.handoff_create('lab','operator','codex','Consultar','stable');self.m.close();self.m=Memory(self.db)
        self.assertEqual(self.m.handoff_list('lab','codex')['items'][0]['id'],h['id'])
        self.assertEqual(self.m.handoff_create('lab','operator','codex','Consultar','stable')['id'],h['id'])

    def test_backup_restore_queries_and_rebuild(self):
        self.record();backup=self.root/'restore.sqlite';self.m.backup(backup)
        restored=Memory(backup)
        try:self.assertEqual(restored.search('lab','memory')['items'][0]['source_hash'],self.m.search('lab','memory')['items'][0]['source_hash'])
        finally:restored.close()
        self.m.rebuild();self.assertEqual(len(self.search()['items']),1)

    def test_consolidation_reversible_and_retention_no_delete(self):
        a=self.record(content='memory /lab/file.py E502 '+('contexto '*200));source=self.m.get('lab',a['id'])['content']
        c=self.m.compact('lab',a['id']);self.assertIn('/lab/file.py',c['summary']);self.assertIn('E502',c['summary'])
        self.assertEqual(self.m.get('lab',a['id'])['content'],source)
        self.assertEqual(self.m.retention_plan('lab')['destructive_actions'],0)
        self.assertEqual(self.m.restore_compaction('lab',a['id'])['state'],'restored');self.assertEqual(self.m.get('lab',a['id'])['content'],source)

    def test_stale_flag_and_source_boundary(self):
        a=self.record();self.assertTrue(self.search()['items'][0]['stale'])
        with self.assertRaises(MemoryError):self.m.get('private',a['id'])

    def test_missing_database_fails_closed(self):
        with self.assertRaises(MemoryError):Memory(self.root/'missing.sqlite')


if __name__=='__main__':unittest.main()
