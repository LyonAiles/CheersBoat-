import pathlib, subprocess, sys, tempfile
with tempfile.TemporaryDirectory() as tmp:
    t=pathlib.Path(tmp)
    src=t/'postal.csv'; dest=t/'communes.tsv'
    src.write_text('Code commune INSEE;Nom de la commune;Code postal;coordonnees_gps\n45051;BRIARE;45250;47.64, 2.74\n45051;BRIARE;45251;47.64, 2.74\n44200;SAINT-ÉTIENNE-DE-MONTLUC;44360;47.27, -1.78\n2A004;AJACCIO;20000;41.92, 8.73\n99138;MONACO;98000;43.73, 7.42\n77001;INVALIDE;77000;999, 2\n',encoding='utf-8')
    subprocess.run([sys.executable,'tools/offline/build-cities.py',str(src),str(dest),'--min-count','3'],check=True)
    lines=dest.read_text().splitlines();assert len(lines)==4 and 'Licence Ouverte' in lines[0]
    assert any('45051\t45\tBRIARE\t47.64\t2.74\tbriare\t45250,45251'==x for x in lines)
    assert any('saint etienne de montluc' in x for x in lines)
    assert any('2A004\t2A' in x for x in lines)
    before=dest.read_bytes()
    failed=subprocess.run([sys.executable,'tools/offline/build-cities.py',str(src),str(dest),'--min-count','4'],capture_output=True)
    assert failed.returncode and dest.read_bytes()==before
print('PASS compact local postal reference, deduplication, coordinates, accents, thresholds and atomic replacement')
