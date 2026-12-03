#!/usr/bin/env python3
"""Operator-only, bounded importer. Explicit manifest; no recursive harvesting."""
import datetime as dt
import hashlib
import json
import os
import pathlib
import re
import sys

from engine import Memory, MemoryError, SECRET, norm


def ingest(db,manifest,snapshot_root):
    data=json.loads(pathlib.Path(manifest).read_text())
    if not isinstance(data,list) or not 1<=len(data)<=25:raise ValueError('manifest_requires_1_to_25_documents')
    total=0;entries=[];skipped=[]
    for spec in data:
        path=pathlib.Path(spec['path']).resolve(strict=True)
        if any(x in str(path).lower() for x in ['credential','/private/','/backups/','/.hermes/','/.codex/','/sessions/','.env']):raise ValueError('excluded_path')
        size=path.stat().st_size;total+=size
        if size>256*1024 or total>2*1024*1024:raise ValueError('bounded_batch_exceeded')
        raw=path.read_bytes()
        if SECRET.search(raw.decode('utf-8')):
            skipped.append({'path':str(path),'reason':'sensitive_pattern'});continue
        entries.append((spec,path,raw))
    snapshots=pathlib.Path(snapshot_root);snapshots.mkdir(exist_ok=True,parents=True,mode=0o700)
    mem=Memory(db,create=True);results=[]
    try:
        for spec,path,raw in entries:
            digest=hashlib.sha256(raw).hexdigest();snapshot=snapshots/(digest+'.txt')
            if not snapshot.exists():snapshot.write_bytes(raw);os.chmod(snapshot,0o600)
            elif hashlib.sha256(snapshot.read_bytes()).hexdigest()!=digest:raise ValueError('snapshot_hash_mismatch')
            text=raw.decode('utf-8');valid=spec.get('valid_at') or dt.datetime.fromtimestamp(path.stat().st_mtime,dt.timezone.utc).isoformat()
            counts={};records=[]
            for start in range(0,len(text),1800):
                body=text[start:start+1800].strip()
                if not body:continue
                line=text[:start].count('\n')+1
                ents=set(spec.get('entities',[]))
                ents.update(norm(x) for x in re.findall(r'`([^`\n]{2,80})`',body)[:20])
                try:
                    result=mem.put(scope=spec['scope'],key=str(path)+':'+str(start),content=body,title=spec['title'],source_ref=str(path)+'#L'+str(line)+':offset'+str(start),source_hash=digest,valid_at=valid,kind=spec.get('kind','document'),epistemic=spec.get('epistemic','reported'),entities=sorted(ents)[:64])
                except MemoryError as e:
                    skipped.append({'path':str(path),'offset':start,'reason':e.code});continue
                counts[result['state']]=counts.get(result['state'],0)+1;records.append(result['id'])
            results.append({'path':str(path),'scope':spec['scope'],'source_hash':digest,'snapshot':str(snapshot),'valid_at_basis':'source_event' if spec.get('valid_at') else 'document_mtime_not_runtime_state','records':records,'states':counts})
    finally:mem.close()
    return {'documents_requested':len(data),'documents_processed':len(results),'bytes_read':total,'documents':results,'skipped':skipped,'promotion':'review_required','raw_chats_imported':False}


if __name__=='__main__':
    if len(sys.argv)!=5:raise SystemExit('usage: import_documents.py DB MANIFEST SNAPSHOTS RECEIPT')
    receipt=ingest(*sys.argv[1:4]);pathlib.Path(sys.argv[4]).write_text(json.dumps(receipt,ensure_ascii=False,indent=2));print(json.dumps({'processed':receipt['documents_processed'],'skipped':len(receipt['skipped']),'bytes':receipt['bytes_read']}))
