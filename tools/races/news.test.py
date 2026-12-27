import datetime as dt
from news import parse
now=dt.datetime(2026,12,27,0,15,tzinfo=dt.timezone.utc)
html='<h1>Line Honours</h1><p>27 Dec 2026, 11:00:00 AM Sydney time</p><table>'
for rank,name in [('1','A'),('2','B'),('3','C'),('','D')]:
    html+=f'<tr><td>{rank}</td><td><a href="/race/2026/yachts/{name}/">{name}</a></td><td>{"Retired" if name=="D" else "35"}</td></tr>'
html+='</table>'
r=parse(html,now);assert r['leaders']==['A','B','C'] and r['retired']==['D']
for invalid in [html.replace('Line Honours','IRC'),html.replace('Retired','Active').replace('<td>3</td>','<td>4</td>'),html.replace('27 Dec','26 Dec')]:
    try:parse(invalid,now)
    except ValueError:pass
    else:raise AssertionError('unsafe results accepted')
print('PASS official rank, explicit retirement and stale/invalid source rejection')
