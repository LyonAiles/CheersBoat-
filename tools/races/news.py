"""Small official results adapter; never infer retirement or order from AIS."""
import datetime as dt
import hashlib
import json
import re
import shutil
import subprocess
import tempfile
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlencode, urljoin, urlsplit
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

SOURCE = 'https://www.rolexsydneyhobart.com/race/2026/results/'
RACE = 'sydney-hobart-2026'

class Results(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.rows = [], []
        self.row = self.cell = self.yacht = None
        self.link = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'tr': self.row, self.yacht = [], None
        if tag in ('td','th') and self.row is not None: self.cell = ''
        if tag == 'a' and self.row is not None:
            u = urlsplit(urljoin(SOURCE, a.get('href','')))
            if u.hostname in ('www.rolexsydneyhobart.com','rolexsydneyhobart.com') and re.fullmatch(r'/race/2026/yachts/[^/]+/?',u.path):
                self.link, self.yacht = True, ''
    def handle_data(self, data):
        self.parts.append(data)
        if self.cell is not None: self.cell += data + ' '
        if self.link: self.yacht += data + ' '
    def handle_endtag(self, tag):
        if tag == 'a': self.link = False
        if tag in ('td','th') and self.cell is not None:
            self.row.append(' '.join(self.cell.split())); self.cell = None
        if tag == 'tr' and self.row is not None:
            self.rows.append((self.row, ' '.join((self.yacht or '').split()))); self.row = None; self.link = False

def coordinates(text):
    # Organizer's displayed degrees/minutes, not an extrapolation from AIS.
    m=re.search(r"(\d{1,2})\s*°\s*(\d{1,2}(?:\.\d+)?)\s*['′’]\s*([NS])\s+(\d{1,3})\s*°\s*(\d{1,2}(?:\.\d+)?)\s*['′’]\s*([EW])",text,re.I)
    if not m:return None
    a,am,ns,b,bm,ew=m.groups();am,bm=float(am),float(bm)
    if am>=60 or bm>=60:return None
    lat=(int(a)+am/60)*(-1 if ns.upper()=='S' else 1);lon=(int(b)+bm/60)*(-1 if ew.upper()=='W' else 1)
    return (lat,lon) if -50<=lat<=-25 and 140<=lon<=165 else None

def number(text,minimum,maximum):
    try:v=float(text)
    except (ValueError,TypeError):return None
    return v if minimum<=v<=maximum else None

def parse(html, now):
    p = Results(); p.feed(html)
    text = ' '.join(' '.join(p.parts).split())
    if not re.search(r'\bLine Honours\b',text,re.I): raise ValueError('not line honours')
    m = re.search(r'\b(\d{1,2} [A-Z][a-z]{2} 202\d, \d{1,2}:\d{2}:\d{2} [AP]M) Sydney time',text)
    if not m: raise ValueError('missing results time')
    stamp = dt.datetime.strptime(m[1],'%d %b %Y, %I:%M:%S %p').replace(tzinfo=ZoneInfo('Australia/Sydney')).astimezone(dt.timezone.utc)
    if not dt.timedelta(minutes=-10) <= now-stamp <= dt.timedelta(hours=6): raise ValueError('stale results')
    rank, retired, boats = {}, set(), {}
    for cells,name in p.rows:
        name=name.rstrip(' *').strip()
        if not name or len(name)>100 or not cells: continue
        if any(re.fullmatch(r'(?:RET|RETIRED|DNF|WITHDRAWN)(?:\s*[-–]\s*(?:AT SEA|IN PORT))?',v,re.I) for v in cells):
            retired.add(name);boats[name]={'name':name,'retired':True};continue
        order=int(cells[0]) if cells[0].isdigit() and 1<=int(cells[0])<=1000 else None
        # A final status must be explicitly published, not inferred from rank,
        # speed or proximity to Hobart. The tracker may append the finish time.
        finished=any(re.fullmatch(r'(?:FINISHED|FINISH(?:ED)?(?: AT)?[: ]+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)',v,re.I) for v in cells)
        boat={'name':name,'rank':order}
        if finished:boat.update(finished=True,finishRank=order)
        pos=coordinates(cells[2]) if len(cells)>2 and not finished else None
        if pos:
            boat.update(lat=pos[0],lon=pos[1],speed=number(cells[5],0,60) if len(cells)>5 else None,course=number(cells[6],0,359.999) if len(cells)>6 else None)
        if name in boats:raise ValueError('duplicate yacht')
        boats[name]=boat
        if cells[0] in ('1','2','3'):
            i=int(cells[0]);
            if i in rank and rank[i]!=name: raise ValueError('ambiguous rank')
            rank[i]=name
    if set(rank)!={1,2,3} or len(set(rank.values()))!=3: raise ValueError('incomplete podium')
    return {'version':1,'race':RACE,'source':SOURCE,'asOf':stamp.isoformat(),'leaders':[rank[i] for i in (1,2,3)],'retired':sorted(retired),'boats':list(boats.values())}

def results_url(now):
    # The latest slot may be offered before its results arrive. Select the
    # previous 10-minute slot in the organizer's Sydney time, as in its UI.
    local=now.astimezone(ZoneInfo('Australia/Sydney'))
    slot=local.replace(minute=local.minute//10*10,second=0,microsecond=0)-dt.timedelta(minutes=10)
    return SOURCE+'?'+urlencode({'category':'1154','raceTime':slot.strftime('%Y-%m-%dT%H:%M:%S')})

def fetch_results(url, now):
    with urlopen(Request(url,headers={'User-Agent':'CheersBoat official results/1.0'}),timeout=15) as r:
        if urlsplit(r.geturl()).hostname not in ('www.rolexsydneyhobart.com','rolexsydneyhobart.com'): raise ValueError('unexpected redirect')
        raw=r.read(2_000_001)
        if len(raw)>2_000_000: raise ValueError('oversized page')
    try: return parse(raw.decode('utf-8',errors='replace'),now)
    except ValueError:
        # The organizer may assemble the standings client-side. Render the
        # same public page, keeping the browser sandbox and a temporary profile.
        chrome=shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
        if not chrome: raise
        with tempfile.TemporaryDirectory(prefix='race-news-') as profile:
            rendered=subprocess.run([chrome,'--headless','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking','--virtual-time-budget=15000','--dump-dom','--user-data-dir='+profile,url],capture_output=True,timeout=45,check=True).stdout
        if len(rendered)>4_000_000: raise ValueError('oversized rendered page')
        return parse(rendered.decode('utf-8',errors='replace'),now)

def update(path, now):
    data=fetch_results(results_url(now),now)
    try: old=json.loads(path.read_text())
    except (OSError,ValueError): old={}
    if old.get('asOf','')>data['asOf']: return
    # Retirements once confirmed remain confirmed; a missing row is not a reversal.
    data['retired']=sorted(set(data['retired'])|set(old.get('retired',[])))
    # Keep confirmed finish statuses even when later snapshots omit a yacht.
    by_name={b['name']:b for b in data['boats']}
    for b in old.get('boats',[]):
        if b.get('finished') and b['name'] not in data['retired']:
            fresh=by_name.get(b['name'])
            if not fresh or not fresh.get('finished'):
                saved={'name':b['name'],'rank':None,'finished':True,'finishRank':b.get('finishRank')}
                if fresh: fresh.clear();fresh.update(saved)
                else:data['boats'].append(saved)
    # A previously confirmed finish cannot be reclassified as active by a
    # position-only update. Explicit organizer corrections still take priority.
    if all(data[k]==old.get(k) for k in ('race','leaders','retired')): data['id']=old['id']
    else: data['id']=hashlib.sha256(json.dumps({k:data[k] for k in ('race','asOf','leaders','retired')},sort_keys=True).encode()).hexdigest()[:32]
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    now=dt.datetime.now(dt.timezone.utc)
    if dt.date(2026,12,26)<=now.date()<=dt.date(2027,1,3): update(Path(sys.argv[1]),now)
