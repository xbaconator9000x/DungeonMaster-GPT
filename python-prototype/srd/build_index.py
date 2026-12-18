#!/usr/bin/env python3
"""Build a page-based SRD retrieval database from the official PDF. Requires PyMuPDF."""
import argparse, hashlib, json, re, sqlite3
from pathlib import Path
import fitz

ATTR = ('This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the '
        'Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative '
        'Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.')

def normalize(raw, number):
    # Remove only the leading running header/page number; retain original text separately.
    text = re.sub(r'^System Reference Document 5\.2\.1\s*\n'+str(number)+r'\s*\n', '', raw)
    text = text.replace('\u00ad', '')
    # Search variant only: join hyphenated line wraps; original text remains available.
    return re.sub(r'(?<=\w)-[ \t]*\n(?=[a-z])', '', text)

def build(pdf, out):
    out.mkdir(parents=True, exist_ok=True)
    dest = out / 'srd.sqlite3'
    temp = out / 'srd.building.sqlite3'
    if temp.exists(): temp.unlink()
    with fitz.open(pdf) as doc, sqlite3.connect(temp) as db:
        db.executescript('''CREATE TABLE metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
        CREATE TABLE pages(page INTEGER PRIMARY KEY, chapter TEXT NOT NULL, headings TEXT NOT NULL, raw_text TEXT NOT NULL, search_text TEXT NOT NULL);
        CREATE TABLE bookmarks(id INTEGER PRIMARY KEY, depth INTEGER NOT NULL, title TEXT NOT NULL, page INTEGER NOT NULL REFERENCES pages(page), path TEXT NOT NULL);
        CREATE VIRTUAL TABLE page_search USING fts5(chapter, headings, search_text, content='pages', content_rowid='page', tokenize='unicode61');''')
        toc=doc.get_toc(); stack=[]; bookmarks=[]
        for level,title,page in toc:
            stack=stack[:level-1]; stack.append(title)
            if 1<=page<=len(doc): bookmarks.append((level,title,page,' > '.join(stack)))
        chapter='Front matter'; rows=[]
        for n, p in enumerate(doc,1):
            here=[b for b in bookmarks if b[2]==n]
            chapters=[b[1] for b in here if b[0]==2]
            # Some bookmarks begin on a page shared by two chapters; include all titles in headings.
            if chapters: chapter=chapters[-1]
            raw=p.get_text()
            # Include visible subheadings (e.g. individual spells) omitted from PDF bookmarks.
            visible=[]
            for block in p.get_text('dict', flags=fitz.TEXTFLAGS_TEXT)['blocks']:
                for line in block.get('lines',[]):
                    spans=line['spans']
                    if spans and all('GillSans' in sp['font'] and sp['size']>=11.5 and sp['color']!=0 for sp in spans):
                        visible.append(''.join(sp['text'] for sp in spans).strip())
            headings=list(dict.fromkeys([b[1] for b in here]+visible))
            rows.append((n, chapter, '\n'.join(headings), raw, normalize(raw,n)))
        db.executemany('INSERT INTO pages VALUES(?,?,?,?,?)',rows)
        db.executemany('INSERT INTO bookmarks(depth,title,page,path) VALUES(?,?,?,?)',bookmarks)
        db.execute("INSERT INTO page_search(page_search) VALUES('rebuild')")
        meta={'source':'System Reference Document 5.2.1','edition':'2024 revised fifth edition','license':'CC-BY-4.0','attribution':ATTR,'pdf_sha256':hashlib.sha256(pdf.read_bytes()).hexdigest(),'pages':len(rows),'bookmarks':len(bookmarks),'extraction':'PyMuPDF native text; search variant dehyphenated; not a structured rules engine','empty_pages':[r[0] for r in rows if not r[3].strip()]}
        db.executemany('INSERT INTO metadata VALUES(?,?)',[(k,json.dumps(v,ensure_ascii=False)) for k,v in meta.items()])
        assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
        assert db.execute('SELECT count(*) FROM page_search').fetchone()[0]==len(rows)
    temp.replace(dest)
    (out/'metadata.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (out/'ATTRIBUTION.txt').write_text(ATTR+'\n\nChanges: PDF text extracted and indexed; search text normalized.\n',encoding='utf-8')
    print(json.dumps(meta,indent=2,ensure_ascii=False))

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('pdf',type=Path); p.add_argument('--out',type=Path,default=Path(__file__).resolve().parent); a=p.parse_args(); build(a.pdf,a.out)
