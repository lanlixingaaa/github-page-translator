"""Strip optional translation excerpts before parsing legacy PowerShell output."""
import json, sys
from pathlib import Path

for line in Path(sys.argv[1]).read_text(encoding='utf-8-sig').splitlines():
    prefix,sep,_=line.partition(', "zh":')
    row=json.loads(prefix+'}' if sep else line)
    print(json.dumps(row))
