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

def parse(html, now):
    p = Results(); p.feed(html)
    text = ' '.join(' '.join(p.parts).split())
    if not re.search(r'\bLine Honours\b',text,re.I): raise ValueError('not line honours')
    m = re.search(r'\b(\d{1,2} [A-Z][a-z]{2} 202\d, \d{1,2}:\d{2}:\d{2} [AP]M) Sydney time',text)
    if not m: raise ValueError('missing results time')
    stamp = dt.datetime.strptime(m[1],'%d %b %Y, %I:%M:%S %p').replace(tzinfo=ZoneInfo('Australia/Sydney')).astimezone(dt.timezone.utc)
    if not dt.timedelta(minutes=-10) <= now-stamp <= dt.timedelta(hours=6): raise ValueError('stale results')
    rank, retired = {}, set()
    for cells,name in p.rows:
        name=name.rstrip(' *').strip()
        if not name or len(name)>100 or not cells: continue
        if any(re.fullmatch(r'(?:RET|RETIRED|DNF|WITHDRAWN)(?:\s*[-–]\s*(?:AT SEA|IN PORT))?',v,re.I) for v in cells): retired.add(name); continue
        if cells[0] in ('1','2','3'):
            i=int(cells[0]);
            if i in rank and rank[i]!=name: raise ValueError('ambiguous rank')
            rank[i]=name
    if set(rank)!={1,2,3} or len(set(rank.values()))!=3: raise ValueError('incomplete podium')
    return {'version':1,'race':RACE,'source':SOURCE,'asOf':stamp.isoformat(),'leaders':[rank[i] for i in (1,2,3)],'retired':sorted(retired)}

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
    if all(data[k]==old.get(k) for k in ('race','leaders','retired')): data['id']=old['id']
    else: data['id']=hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest()[:32]
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    now=dt.datetime.now(dt.timezone.utc)
    if dt.date(2026,12,26)<=now.date()<=dt.date(2027,1,3): update(Path(sys.argv[1]),now)
