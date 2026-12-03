#!/usr/bin/env python3
"""Client of the existing Cortex API. Credential contents never reach stdout."""
import argparse
import json
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

p=argparse.ArgumentParser(description='Cortex: memoria com projeto e fontes')
p.add_argument('command',choices=['status','search','brief','handoffs','create','claim','validate'])
p.add_argument('--scope',required=True)
p.add_argument('--q',default='')
p.add_argument('--budget',type=int,default=6000)
p.add_argument('--to')
p.add_argument('--body')
p.add_argument('--key')
p.add_argument('--id')
p.add_argument('--result')
p.add_argument('--record',action='append',default=[])
p.add_argument('--credential',default=str(pathlib.Path.home()/'.config/cortex-okla/memory.token'))
p.add_argument('--url',default='http://127.0.0.1:8090')
args=p.parse_args()
route={'create':'handoffs','claim':'handoffs/claim','validate':'handoffs/validate'}.get(args.command,args.command)
params={'scope':args.scope};body=None
if args.command in ['search','brief']:params.update(q=args.q)
if args.command=='brief':params.update(budget=args.budget)
if args.command=='create':params.update(to=args.to,body=args.body,replay_key=args.key)
if args.command=='claim':params.update(id=args.id)
if args.command=='validate':params.update(id=args.id,receipt={'result':args.result,'record_ids':args.record})
if args.command in ['create','claim','validate']:body=json.dumps(params).encode()
url=args.url.rstrip('/')+'/api/v1/memory/'+route+('' if body else '?'+urllib.parse.urlencode(params))
try:
    token=pathlib.Path(args.credential).read_text().strip()
    req=urllib.request.Request(url,data=body,headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=8) as r:out=json.load(r)
    print(json.dumps(out,ensure_ascii=False,indent=2))
except urllib.error.HTTPError as e:
    print(json.dumps({'http':e.code,'error':'memory_request_rejected'}));sys.exit(1)
except (OSError,ValueError):
    print(json.dumps({'error':'memory_client_unavailable'}));sys.exit(1)
