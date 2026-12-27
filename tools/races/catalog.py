"""Public race catalogue. No personal data, no AIS requests, no fabricated positions."""
import datetime as dt
import json
import re
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

MONTHS = {dt.date(2000, i, 1).strftime('%B').lower(): i for i in range(1, 13)}
IMA = 'https://www.internationalmaxiassociation.com/'
RORC = 'https://rorctransatlantic.rorc.org/'
class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source, self.headings, self.images, self.rows = source, [], [], []
        self.heading = self.cell = self.row = None
        self.text = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if re.fullmatch(r'h[1-6]', tag): self.heading = [tag, '']
        if tag == 'tr': self.row = []
        if tag in ('td','th') and self.row is not None: self.cell = ''
        if tag == 'img' and a.get('src') and 'logo' in a.get('alt','').lower():
            u = urljoin(self.source,a['src'])
            if urlsplit(u).scheme == 'https': self.images.append((a.get('alt',''),u))
    def handle_data(self, data):
        self.text.append(data)
        if self.heading is not None: self.heading[1] += data
        if self.cell is not None: self.cell += data
    def handle_endtag(self, tag):
        if self.heading and self.heading[0] == tag:
            self.headings.append((tag,' '.join(self.heading[1].split()))); self.heading = None
        if tag in ('td','th') and self.cell is not None and self.row is not None:
            self.row.append(' '.join(self.cell.split())); self.cell = None
        if tag == 'tr' and self.row is not None:
            self.rows.append(self.row); self.row = None
def fetch(url):
    # Only public, fixed organizer URLs. Bound response size and runtime.
    with urlopen(Request(url,headers={'User-Agent':'CheersBoat race calendar/1.0'}),timeout=15) as r:
        if urlsplit(r.geturl()).hostname not in {urlsplit(url).hostname,'internationalmaxiassociation.com','www.internationalmaxiassociation.com','rorctransatlantic.rorc.org','www.rorctransatlantic.rorc.org'}: raise ValueError('unexpected redirect')
        raw=r.read(2_000_001)
        if len(raw)>2_000_000: raise ValueError('oversized page')
        p=Page(url);p.feed(raw.decode('utf-8',errors='replace'));return p
def slug(name):
    return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',name).encode('ascii','ignore').decode().lower()).strip('-')
def score(name):
    # Explicit, deterministic prominence proxy, not verified audience figures.
    return 95 if re.search(r'Rolex|Fastnet|Transatlantic|Caribbean 600',name,re.I) else 70 if re.search(r'600|Offshore|Championship',name,re.I) else 50
def calendar(page, year):
    pending=[]; day=None; result=[]; active=False
    for tag, value in page.headings:
        if tag=='h2' and 'IMA PROGRAMME EVENTS' in value.upper(): active=True;continue
        if active and tag=='h2':break
        if not active:continue
        if tag=='h5':
            m=re.fullmatch(r'(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?',value)
            day=(int(m[1]),int(m[2] or m[1])) if m else None
        elif tag=='h4' and day and value.lower() in MONTHS:
            try:pending.append(tuple(dt.date(year,MONTHS[value.lower()],d) for d in day))
            except ValueError:pending=[]
            day=None
        elif tag=='h3' and pending:
            start,end=pending[0][0],pending[-1][1];pending=[]
            if start>end or not value:continue
            result.append(dict(id=slug(value)+'-'+str(year),title=value+' '+str(year),start=start.isoformat(),end=end.isoformat(),score=score(value),source=page.source))
    return result
def entries(page):
    boats=[]; columns=None
    for row in page.rows:
        upper=[s.upper() for s in row]
        if 'BOAT NAME' in upper and 'BOAT TYPE' in upper:
            columns=(upper.index('BOAT NAME'),upper.index('BOAT TYPE'));continue
        if columns is not None and len(row)>max(columns):
            name,kind=(row[i] for i in columns)
            if name and kind and len(name)<=100 and name.upper()!='BOAT NAME':boats.append({'name':name})
    return list({b['name'].casefold():b for b in boats}.values())
def enrich(race, page):
    fleet=entries(page)
    if len(fleet)<2:return race
    # Public entry/interest list; two deliberately bounded arrival/departure
    # areas. Offshore fixes are queried by identities learned in these areas.
    # This reference line is indicative only, not the official course marks.
    race.update(fleet=fleet,areas=[[27,-14.5,30.5,-11],[16,-63.5,18.5,-60]],course=[[-13.53,28.96],[-61.77,17.0]],source=page.source,end=(dt.date.fromisoformat(race['start'])+dt.timedelta(days=26)).isoformat())
    for alt,url in page.images:
        if 'transatlantic' in alt.casefold():race['logo']=url;break
    return race
def main(path):
    today=dt.date.today()
    try:old=json.loads(path.read_text())
    except (OSError,ValueError):old={'races':[]}
    races={r['id']:r for r in old.get('races',[]) if r.get('end','')>=today.isoformat()}
    success=0
    for year in (today.year,today.year+1):
        try:
            page=fetch(IMA+str(year)+'-calendar.php');found=calendar(page,year)
            if not found:raise ValueError('unrecognized calendar')
            for race in found:
                prev=races.get(race['id'],{})
                if 'transatlantic' in race['id']:
                    try:
                        home=fetch(RORC)
                        if not re.search(r'\b'+str(year)+r'\s+ENTRIES\b', ' '.join(' '.join(home.text).split()),re.I):raise ValueError('Entry edition not verified')
                        race=enrich(race,fetch(RORC+'entries'))
                    except Exception as e:print('entry source unavailable:',type(e).__name__)
                    if 'fleet' not in race and 'fleet' in prev and race['start']==prev['start']:race=prev
                if race['end']>=today.isoformat():races[race['id']]=race
            success+=1
        except Exception as e:print('calendar unavailable:',year,type(e).__name__)
    if not success:raise SystemExit('No verified calendar update; keep previous catalogue')
    data={'version':1,'races':sorted(races.values(),key=lambda r:(r['start'],-r['score'],r['id']))}
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':main(Path(sys.argv[1]))
