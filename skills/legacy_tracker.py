#!/usr/bin/env python3
"""个人 Agent 本地权益使用账本。中心 API 只读，不上传任何使用记录。"""
import argparse
import datetime as dt
import hashlib
import json
import os
import sqlite3
import sys
import uuid
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError


def api(base,token,path):
    req=Request(base+path,headers={'User-Agent':'UPerk/1.0','Authorization':'Bearer '+token})
    try:
        with urlopen(req,timeout=10) as r: return json.load(r)
    except HTTPError as e: raise ValueError(f'中心查询失败（HTTP {e.code}），未修改本地账本')
    except (OSError,URLError): raise ValueError('中心目录暂不可达，未修改本地账本')


def signature(b):
    # 条件/配额快照变化时不能擅自推测扣减如何延续。
    s=[b.get(key) for key in ['total','baseline_used','starts','expires','reset','cycle']]
    return hashlib.sha256(json.dumps(s,ensure_ascii=False).encode()).hexdigest()


def utc():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')


def today():
    return dt.date.today()


def days(date):
    return (dt.date.fromisoformat(date)-today()).days if date else None


def state(con,b):
    row=con.execute('SELECT signature,used FROM balance WHERE benefit_id=?',(b['id'],)).fetchone()
    sig=signature(b)
    if row is None:
        con.execute('INSERT INTO balance VALUES(?,?,0)',(b['id'],sig)); return 0,False
    if row[0]!=sig:
        if row[1]:
            return row[1],True
        con.execute('UPDATE balance SET signature=? WHERE benefit_id=?',(sig,b['id']))
    return row[1],False


def summarize(con,b):
    used,changed=state(con,b); baseline=b['baseline_remaining']
    d=days(b['expires']); start=days(b['starts']); reset=days(b['reset'])
    remaining=baseline-used if not changed and baseline>=used else None
    alerts=[]
    if changed or remaining is None: alerts.append('中心额度快照有变，请先人工核对并执行 reconcile')
    if d is not None and d<0: alerts.append('已到期')
    elif d is not None and d<=b['lead']: alerts.append(f"距离到期 {d} 天")
    if start is not None and start>0: alerts.append('尚未生效')
    if reset is not None and reset<=0: alerts.append('周期重置日已到，请确认到账并核对额度')
    if remaining is not None and remaining<=b['threshold']: alerts.append('剩余次数较低')
    available=remaining if remaining is not None and not ((d is not None and d<0) or (start is not None and start>0)) else (None if remaining is None else 0)
    return {'id':b['id'],'platform':b['platform'],'membership':b['membership'],'name':b['name'],'total':b['total'],'baseline_used':b['baseline_used'],'agent_used':used,'remaining':remaining,'available':available,'expires':b['expires'],'reset':b['reset'],'reminders':alerts,'reconcile_required':changed or remaining is None,'notes':b['notes']}


def run(args,con,base,token):
    account=api(base,token,'/api/me')['username']
    con.executescript('''
      CREATE TABLE IF NOT EXISTS binding(one INTEGER PRIMARY KEY CHECK(one=1), base TEXT NOT NULL, account TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS balance(benefit_id INTEGER PRIMARY KEY, signature TEXT NOT NULL, used INTEGER NOT NULL CHECK(used>=0));
      CREATE TABLE IF NOT EXISTS events(event_id TEXT PRIMARY KEY, benefit_id INTEGER NOT NULL, label TEXT NOT NULL, action TEXT NOT NULL, count INTEGER NOT NULL, note TEXT NOT NULL, timestamp TEXT NOT NULL);
    ''')
    con.execute('BEGIN IMMEDIATE')
    row=con.execute('SELECT base,account FROM binding WHERE one=1').fetchone()
    if row and tuple(row)!=(base,account): raise ValueError('此 Agent 本地数据库绑定另一账号或中心，请为该用户使用独立数据库')
    if not row: con.execute('INSERT INTO binding VALUES(1,?,?)',(base,account))
    if args.command=='history':
        return [dict(r) for r in con.execute('SELECT * FROM events ORDER BY rowid DESC LIMIT 200')]
    if args.command in ('list','reminders'):
        benefits=api(base,token,'/api/benefits'); data=[summarize(con,b) for b in benefits]
        if args.q:
            q=args.q.casefold()
            data=[x for x in data if q in ' '.join(x[k] for k in ('platform','membership','name','notes')).casefold()]
        return [x for x in data if x['reminders']] if args.command=='reminders' else data
    b=api(base,token,f'/api/benefits/{args.id}')
    if not args.confirm: raise ValueError('修改本地使用记录需要明确确认（--confirm）')
    if args.command=='use':
        if args.count<1: raise ValueError('扣减次数必须大于零')
        event_id=args.event_id or str(uuid.uuid4())
        old=con.execute('SELECT * FROM events WHERE event_id=?',(event_id,)).fetchone()
        if old:
            if old['benefit_id']!=args.id or old['action']!='使用' or old['count']!=args.count: raise ValueError('操作 ID 与已有记录冲突')
            return {'already_recorded':True,'event_id':event_id,'benefit':summarize(con,b)}
        info=summarize(con,b)
        if info['reconcile_required']: raise ValueError('中心额度快照有变或需核对，请先 reconcile')
        if info['available']<args.count: raise ValueError('剩余次数不足、尚未生效或已到期')
        con.execute('UPDATE balance SET used=used+? WHERE benefit_id=?',(args.count,args.id))
        con.execute('INSERT INTO events VALUES(?,?,?,?,?,?,?)',(event_id,b['id'],b['platform']+' / '+b['name'],'使用',args.count,args.note,utc()))
        return {'event_id':event_id,'benefit':summarize(con,b)}
    if args.command=='reconcile':
        if not 0<=args.new_used<=b['baseline_remaining']: raise ValueError('核对后的 Agent 额外已用次数超出额度')
        old,changed=state(con,b)
        con.execute('UPDATE balance SET used=?,signature=? WHERE benefit_id=?',(args.new_used,signature(b),b['id']))
        event_id=str(uuid.uuid4())
        con.execute('INSERT INTO events VALUES(?,?,?,?,?,?,?)',(event_id,b['id'],b['platform']+' / '+b['name'],'核对',args.new_used-old,args.note,utc()))
        return {'event_id':event_id,'benefit':summarize(con,b)}
    raise ValueError('未知操作')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--db',default=os.getenv('BENEFITS_AGENT_DB',str(Path.home()/'.benefits-agent.sqlite3')),help='个人 Agent 本地独立数据库')
    sub=p.add_subparsers(dest='command',required=True)
    for name in ('list','reminders'):
        q=sub.add_parser(name); q.add_argument('--q',default='')
    q=sub.add_parser('history')
    q=sub.add_parser('use'); q.add_argument('id',type=int); q.add_argument('count',type=int);q.add_argument('--confirm',action='store_true');q.add_argument('--event-id');q.add_argument('--note',default='')
    q=sub.add_parser('reconcile');q.add_argument('id',type=int);q.add_argument('new_used',type=int);q.add_argument('--confirm',action='store_true');q.add_argument('--note',default='')
    args=p.parse_args()
    base=os.getenv('BENEFITS_URL','http://127.0.0.1:8765').rstrip('/')
    token=os.getenv('BENEFITS_TOKEN','')
    if not token: p.error('请在安全环境变量 BENEFITS_TOKEN 中配置中心只读密钥')
    db=Path(args.db).expanduser(); db.parent.mkdir(parents=True,exist_ok=True)
    try:
        con=sqlite3.connect(db,timeout=15);con.row_factory=sqlite3.Row
        with con:
            out=run(args,con,base,token)
        con.close(); print(json.dumps(out,ensure_ascii=False,indent=2))
    except (ValueError,sqlite3.Error) as e:
        print(json.dumps({'error':str(e)},ensure_ascii=False),file=sys.stderr);return 1
    return 0

if __name__=='__main__': raise SystemExit(main())

