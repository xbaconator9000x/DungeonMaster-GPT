#!/usr/bin/env python3
"""Search the local SRD index. Standard library only; no network."""
import argparse, re, sqlite3
from pathlib import Path

def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('query',nargs='?'); p.add_argument('--page',type=int); p.add_argument('--limit',type=int,default=5); p.add_argument('--db',type=Path,default=Path(__file__).resolve().with_name('srd.sqlite3')); args=p.parse_args()
    with sqlite3.connect(args.db.resolve().as_uri()+'?mode=ro',uri=True) as db:
        if args.page:
            row=db.execute('SELECT raw_text FROM pages WHERE page=?',(args.page,)).fetchone()
            if row is None: p.error('page not found')
            print(f'SRD 5.2.1, p. {args.page}\n{row[0]}'); return
        if not args.query: p.error('supply search terms or --page')
        words=re.findall(r'[^\W_]+',args.query,flags=re.UNICODE)
        if not words: p.error('no searchable terms')
        query=' AND '.join('"'+w+'"' for w in words)
        results=db.execute('''SELECT p.page,p.chapter,p.headings,snippet(page_search,2,'[',']',' … ',32) FROM page_search JOIN pages p ON p.page=page_search.rowid WHERE page_search MATCH ? ORDER BY bm25(page_search,1,8,1) LIMIT ?''',(query,max(1,min(args.limit,100)))).fetchall()
        if not results: print('No matching pages. Try fewer terms.'); return
        for page,chapter,headings,excerpt in results:
            print(f'SRD 5.2.1, p. {page} — {chapter}\n{headings.replace(chr(10)," | ")}\n{excerpt}\n')

if __name__=='__main__': main()
