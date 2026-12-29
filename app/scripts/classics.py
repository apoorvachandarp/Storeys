"""Builds the four bundled classics from Project Gutenberg EPUBs.
The texts are public domain. Project Gutenberg's terms ask that its name and licence text be removed
from modified copies that are passed on, so this strips both. Usage: python3 -I classics.py IN_DIR OUT_DIR"""
import re, sys, zipfile
import xml.etree.ElementTree as ET
X, O, D = 'http://www.w3.org/1999/xhtml', 'http://www.idpf.org/2007/opf', 'http://purl.org/dc/elements/1.1/'
BOOKS = {'walden': ('Walden', 'Henry David Thoreau'), 'time': ('The Time Machine', 'H. G. Wells'), 'frankenstein': ('Frankenstein', 'Mary Shelley'), 'alice': ('Alice in Wonderland', 'Lewis Carroll')}
OUT = {'time': 'time-machine'}
src, dst = sys.argv[1], sys.argv[2]
def drop(root, test):
    n = 0
    for p in list(root.iter()):
        prev = None
        for c in list(p):
            if test(c):
                if c.tail and c.tail.strip():
                    if prev is None: p.text = (p.text or '') + c.tail
                    else: prev.tail = (prev.tail or '') + c.tail
                p.remove(c); n += 1
            else: prev = c
    return n
def out(root, ns):
    ET.register_namespace('', ns); ET.register_namespace('epub', 'http://www.idpf.org/2007/ops'); ET.register_namespace('dc', D); ET.register_namespace('opf', '' if False else 'http://www.idpf.org/2007/opf#x')
    return b'<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(root, encoding='utf-8')
for key, (title, author) in BOOKS.items():
    z = zipfile.ZipFile(f'{src}/{key}.epub'); files = {n: z.read(n) for n in z.namelist()}
    opf = next(n for n in files if n.endswith('.opf')); base = opf.rsplit('/', 1)[0] + '/'
    gone = set()
    for n in [n for n in files if n.endswith('.xhtml')]:
        r = ET.fromstring(files[n]); drop(r, lambda e: (e.get('id') or '') in ('pg-header', 'pg-footer'))
        for t in r.iter(f'{{{X}}}title'): t.text = title
        for e in list(r.iter()):
            for k in ('title', 'content'):
                if 'gutenberg' in (e.get(k) or '').lower(): e.set(k, title)
        body = r.find(f'{{{X}}}body')
        if 'toc.xhtml' not in n and body is not None and not ''.join(body.itertext()).strip() and body.find(f'.//{{{X}}}img') is None: gone.add(n); continue
        files[n] = r
    drop_href = lambda h: (base + (h or '').split('#')[0]) in gone or '#pg-' in (h or '')
    o = ET.fromstring(files[opf]); man = o.find(f'{{{O}}}manifest'); ids = set()
    for i in list(man):
        if i.get('href') and (base + i.get('href') in gone or 'cover-image' in (i.get('properties') or '') or 'cover' in i.get('href') or i.get('href').endswith('wrapper.xhtml')):
            ids.add(i.get('id')); files.pop(base + i.get('href'), None); man.remove(i)
    spine = o.find(f'{{{O}}}spine')
    for i in list(spine):
        if i.get('idref') in ids: spine.remove(i)
    for g in o.findall(f'{{{O}}}guide'): o.remove(g)
    m = o.find(f'{{{O}}}metadata')
    for e in list(m):
        if e.tag == f'{{{D}}}title': e.text = title
        elif e.tag == f'{{{D}}}creator': e.text = author
        elif e.tag == f'{{{D}}}identifier': e.text = f'urn:classic:{key}'
        elif e.tag in (f'{{{D}}}source', f'{{{D}}}rights') or e.get('name') == 'cover' or e.get('refines'): m.remove(e)
    files[opf] = o
    for n, r in list(files.items()):
        if isinstance(r, bytes): continue
        if 'toc' in n: drop(r, lambda e: e.tag == f'{{{X}}}li' and (a := e.find(f'{{{X}}}a')) is not None and (drop_href(a.get('href')) or 'GUTENBERG' in ''.join(a.itertext()).upper() or re.match(r'(WALDEN$|and ON THE|contents$|THE MILLENNIUM|The Time Machine$|An Invention$|Frankenstein;$|or, the Modern|by Mary|Alice.s Adventures|by Lewis)', ' '.join(''.join(a.itertext()).split()), re.I)) and e.find(f'{{{X}}}ol') is None)
        files[n] = out(r, O if n == opf else X)
    for n in gone: files.pop(n, None)
    files = {n: b for n, b in files.items() if not n.endswith('.ncx')}
    if b'ncx' in files[opf]: files[opf] = re.sub(rb'<item [^>]*x-dtbncx\+xml[^>]*/>', b'', files[opf]); files[opf] = re.sub(rb' toc="[^"]*"', b'', files[opf])
    files = {n: re.sub(rb'[^{}]*#pg-[^{}]*\{[^}]*\}', b'', re.sub(rb'/\*.*?\*/', b'', b, flags=re.S)) if n.endswith('.css') else b for n, b in files.items()}
    left = [(n, b[max(0, b.lower().find(b'gutenberg') - 60):][:120]) for n, b in files.items() if b'gutenberg' in b.lower()]
    with zipfile.ZipFile(f'{dst}/{OUT.get(key, key)}.epub', 'w', zipfile.ZIP_DEFLATED) as w:
        w.writestr('mimetype', files.pop('mimetype', b'application/epub+zip'), zipfile.ZIP_STORED)
        for n, b in files.items(): w.writestr(n, b)
    print(key, 'files', len(files), 'removed', len(gone), 'still mention Gutenberg:', left)
