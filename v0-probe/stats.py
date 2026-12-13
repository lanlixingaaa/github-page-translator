"""Summarize one run; no network IO."""
import json, math, sys
from pathlib import Path

rows=[json.loads(s) for s in Path(sys.argv[1]).read_text(encoding='utf-8-sig').splitlines() if s.strip()]
for name in ['Google','Lingva','Edge']:
    data=[r for r in rows if r.get('A')==name]
    window=[r for r in data if r['i']<10]
    times=sorted(r['ms'] for r in window)
    if not times: continue
    print(name,'valid/total',sum(r['ok'] for r in window),len(times),
          'valid<=3s',sum(r['ok'] and r['ms']<=3000 for r in window),
          'p50/p95',*[times[math.ceil(q*len(times))-1] for q in (.5,.95)],
          'max batch observed',max((r['chars'] for r in data if r['n']>1 and r['ok']),default=None))
    if len(window)==10:
        print('sequential attempts/s (approx)',round(10000/sum(times),2))
for r in rows:
    if r.get('B')=='write' or 'click' in r or 'C' in r:
        print(r)
