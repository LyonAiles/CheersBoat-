from catalog import Page, calendar, entries, enrich
p=Page('https://example.org')
p.feed('<h2>IMA PROGRAMME EVENTS:</h2><h5>10</h5><h4>January</h4><h3>RORC &amp; IMA Transatlantic Race</h3><h5>29</h5><h4>June</h4><h5>2</h5><h4>July</h4><h3>North Sails Cup</h3><h2>OTHER</h2><h3>not event</h3>')
r=calendar(p,2027)
assert len(r)==2 and r[0]['start']=='2027-01-10' and r[1]['end']=='2027-07-02'
e=Page('https://example.org/entries')
e.feed('<table><tr><th></th><th>BOAT NAME</th><th>BOAT TYPE</th><th>SAILED BY</th></tr><tr><td><img></td><td><h4>Example A</h4></td><td>Class40</td><td>Owner</td></tr><tr><td></td><td>Example B</td><td>MOD70</td><td>Owner</td></tr></table>')
assert entries(e)==[{'name':'Example A'},{'name':'Example B'}]
assert len(enrich(r[0],e)['areas'])==2
print('PASS independent calendar and public entrant extraction')
