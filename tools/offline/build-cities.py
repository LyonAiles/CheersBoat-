#!/usr/bin/env python3
"""Compact the open La Poste postal reference, preserving source and import date."""
import csv, datetime, pathlib, re, sys, unicodedata, argparse, math
SOURCE = "https://www.data.gouv.fr/datasets/base-officielle-des-codes-postaux"
def fold(value):
    value = unicodedata.normalize("NFKD", value.lower().replace("œ", "oe").replace("æ", "ae"))
    return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in value if not unicodedata.combining(c))).strip()
def safe(value):
    return " ".join(str(value or "").split()).strip()
def parse(source):
    with open(source, encoding="utf-8-sig", newline="") as stream:
        first=stream.readline(); stream.seek(0)
        delimiter=max((";", ",", "\t"), key=first.count)
        reader=csv.DictReader(stream,delimiter=delimiter)
        names={fold(n).replace(" ",""):n for n in (reader.fieldnames or [])}
        def column(*options):
            return next((names[v] for v in options if v in names),None)
        code=column("codecommuneinsee","codeinsee","codecommune","inseecom")
        name=column("nomdelacommune","nomcommune","commune","nom")
        postal=column("codepostal","codespostaux")
        gps=column("coordonneesgps","geopoint2d","geo point 2d".replace(" ",""),"geopoint","coordinates")
        lat=column("latitude","lat"); lon=column("longitude","lon","lng")
        if not (code and name and postal and (gps or (lat and lon))):
            raise ValueError(f"En-tête inattendu: {reader.fieldnames}")
        result={}
        for row in reader:
            c=safe(row.get(code)).upper(); n=safe(row.get(name)); p=safe(row.get(postal))
            if not re.fullmatch(r"(?:[0-9]{5}|2[AB][0-9]{3})",c) or c.startswith("99") or not n or len(n)>160:
                continue
            try:
                if gps and row.get(gps):
                    a,b=map(float,re.split(r"\s*[,]\s*",row[gps].strip()))
                else:
                    a,b=float(row[lat].replace(",",".")),float(row[lon].replace(",","."))
                if not (math.isfinite(a) and math.isfinite(b) and -90<=a<=90 and -180<=b<=180 and (a or b)):continue
            except (ValueError,TypeError,KeyError,AttributeError):continue
            d=c[:3] if c[:2] in ("97","98") else c[:2]
            if c not in result:result[c]=[c,d,n,round(a,5),round(b,5),fold(n),set()]
            if re.fullmatch(r"[0-9]{5}",p):result[c][6].add(p)
        return result
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("source");parser.add_argument("output");parser.add_argument("--min-count",type=int,default=30000)
    args=parser.parse_args();rows=parse(args.source)
    if len(rows)<args.min_count:raise SystemExit(f"Référentiel incomplet : {len(rows)} communes")
    target=pathlib.Path(args.output);target.parent.mkdir(parents=True,exist_ok=True)
    date=datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    tmp=target.with_suffix(".tmp")
    with tmp.open("w",encoding="utf-8",newline="\n") as out:
        out.write(f"# La Poste | Licence Ouverte 2.0 | import {date} | {SOURCE}\n")
        for code in sorted(rows):
            c,d,n,a,b,norm,post=rows[code]
            out.write("\t".join((c,d,n,str(a),str(b),norm,",".join(sorted(post))))+"\n")
    tmp.replace(target);print(f"Communes locales : {len(rows)} · {target.stat().st_size} octets · {date}")
if __name__=="__main__":main()
