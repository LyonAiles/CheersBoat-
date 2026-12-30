import datetime as dt
from news import parse, results_url, coordinates
now=dt.datetime(2026,12,27,0,15,tzinfo=dt.timezone.utc)
html='<h1>Line Honours</h1><p>27 Dec 2026, 11:00:00 AM Sydney time</p><table>'
for rank,name in [('1','A'),('2','B'),('3','C'),('','D')]:
    html+=f'<tr><td>{rank}</td><td><a href="/race/2026/yachts/{name}/">{name}</a></td><td>{"RETIRED - AT SEA" if name=="D" else "40°21′S 150°56′E"}</td><td></td><td>258.1</td><td>16.2</td><td>202</td></tr>'
html+='</table>'
r=parse(html,now);assert r['leaders']==['A','B','C'] and r['retired']==['D']
assert len(r['boats'])==4 and abs(r['boats'][0]['lat']+40.35)<1e-8 and r['boats'][0]['speed']==16.2
assert r['boats'][3]['retired'] and 'lat' not in r['boats'][3]
assert coordinates("40°99′S 150°56′E") is None
for invalid in [html.replace('Line Honours','IRC'),html.replace('RETIRED - AT SEA','Active').replace('<td>3</td>','<td>4</td>'),html.replace('27 Dec','26 Dec')]:
    try:parse(invalid,now)
    except ValueError:pass
    else:raise AssertionError('unsafe results accepted')
print('PASS official rank, explicit retirement and stale/invalid source rejection')

assert results_url(dt.datetime(2026,12,27,9,27,tzinfo=dt.timezone.utc)).endswith("category=1154&raceTime=2026-12-27T20%3A10%3A00")

finished=parse(html.replace('40°21′S 150°56′E','FINISHED',1),now)['boats'][0]
assert finished['finished'] and finished['finishRank']==1 and 'lat' not in finished
assert 'finished' not in r['boats'][1]
