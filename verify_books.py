"""Reproduce the page index with Python 3 and PyMuPDF. Only citations are served."""
from columns import indented
import bisect, collections, hashlib, json, re, sys
from pathlib import Path

root = Path(__file__).parent
files = Path(sys.argv[1])
cache = Path(sys.argv[2])
cache.mkdir(exist_ok=True, parents=True)
books = json.loads((root/'editions.json').read_text())
cards = {c['w']: c['t'] for c in json.loads((root/'docs/cards.json').read_text())}
lex = {w: t for w,t,n in json.loads((root/'docs/lex.json').read_text())}
words = {**lex, **cards}
readings = json.loads((root/'readings.json').read_text())
manual_pages = json.loads((root/'print_glosses.json').read_text())
ranges = dict(h=(17,728),ba=(18,871), rb1=(13,807), rb2=(9,678), b1=(20,862), b2=(6,813),
              a1=(110,411), a2=(54,537), a4=(51,533), sm=(6,240))
trans = str.maketrans('єљўїџћѓњќЄЉЎЇЏЋЃЊЌ','әҡүөҙһғңҫӘҠҮӨҘҺҒҢҪ','†јЈ')
alphabet = 'абвгғдҙеёжзийкҡлмнңоөпрсҫтуүфхһцчшщъыьэәюя'
order = str.maketrans(alphabet, ''.join(chr(i+65) for i in range(len(alphabet))))
token = r'[а-яәғөҡңҙҫүһё]+(?:-[а-яәғөҡңҙҫүһё]+)*'
tokens = re.compile(token)
heading = re.compile('^('+token.upper()+r')(?=[ ,.:;(]|$)')
lower = re.compile('^('+token+r')(?=[ ,.:;(]|$)')
academic = re.compile('^('+token.upper()+r')(?: [IVХ1]+)?\s*\([РP][. :]*([^;)]{1,110})')
ru = lambda s: s.lower().replace('ё','е')
def printed(k,p):
    if k=='edvis': return p-2
    if k=='h': return p+1
    if k=='ba': return p-17-2*(p>82)-2*(p>542)
    if k in ('sm','b1','b2'): return p-1
    return p

def extract(k):
    pdf=files/(k+'.pdf')
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==books[k]['sha256'],k
    txt=cache/(k+'.txt')
    if not txt.exists():
        import fitz
        with fitz.open(pdf) as doc:
            txt.write_text('\f'.join(p.get_text() for p in doc))
    pages=txt.read_text().split('\f')
    assert len(pages)==books[k]['pages']
    start,end=ranges[k]
    for p in range(start,end+1):
        if k=='ba' and p in (83,84,543,544): continue
        s=pages[p-1]
        if k.startswith('rb'): s=s.translate(trans)
        s=re.sub(r'(?<=\w)[\xad-] *\n(?=[а-яәғөҡңҙҫүһёА-ЯӘҒӨҠҢҘҪҮҺЁ])','',s)
        lines=[l.strip() for l in s.splitlines() if l.strip()]
        if k.startswith('rb'): lines=lines[:max([i for i,l in enumerate(lines) if l==str(p)] or [len(lines)])]
        if k in ('ba','b1','b2'):
            for _ in range(3):
                if lines and len(lines[0])<=3: lines.pop(0)
        if k in ('a1','a2','a4'): lines=lines[1:]
        yield p,lines

# In the two lower-case dictionaries isolate the alphabetically ordered sequence
# of line starts. This rejects most continuations, examples and running titles.
def sorted_entries(items):
    tails,idx,prev=[],[],[]
    for i,(w,p,line) in enumerate(items):
        key=w.translate(order)
        j=bisect.bisect_right(tails,key)
        prev.append(idx[j-1] if j else -1)
        tails[j:j+1]=[key]
        idx[j:j+1]=[i]
    i=idx[-1]
    while i>=0:
        yield items[i]
        i=prev[i]

def variants(t):
    t=re.sub(r'\([^()]*\)','',t.lower())
    for x in re.split(r'[,;/·]| или ',t):
        x=re.sub(r'^(?:[а-яё-]{1,10}\.\s*)+','',x.strip()).strip(' .!?«»')
        if re.fullmatch(r'[а-яё -]+',x): yield x

def lemmas(w):
    # The dictionary entry is commonly a verbal noun. Keep the two forms
    # distinct even if the Russian headword matches.
    if w.endswith(('рға','ргә')):
        for ext,tail in [('ырға','ыу'),('ергә','еү'),('орға','оу'),('өргә','өү'),('арға','ыу'),('ергә','әү'),('әргә','еү'),('ырға','оу'),('орға','ыу'),('өргә','еү'),('ергә','өү'),('рға','у'),('ргә','ү')]:
            if w.endswith(ext): yield w[:-len(ext)]+tail

direct=collections.defaultdict(list)
reverse=collections.defaultdict(list)
usage=collections.defaultdict(dict)
for k in books:
    if k=='edvis':
        # Selected articles transcribed from scans, including words split by OCR.
        assert hashlib.sha256((files/'edvis.pdf').read_bytes()).hexdigest()==books[k]['sha256']
        continue
    seq=[]
    for p,lines in extract(k):
        for i,line in enumerate(lines):
            if k not in ('rb1','rb2') or i<len(lines)-1:
                for w in tokens.findall(line.lower()):
                    if w in words and len(w)>1 and k not in usage[w]:
                        if len(w)<=3 and (line.isupper() or w+'.' in line.lower()): continue
                        usage[w][k]=(p,line)
            if k in ('ba','sm','h'):
                continue
            elif k.startswith('rb'):
                m=heading.match(line)
                if not m: continue
                parts=[line[m.end():]]
                for more in lines[i+1:]:
                    if heading.match(more): break
                    parts.append(more)
                body=' '.join(parts).strip()
                if body: reverse[ru(m[1])].append((k,p,body))
            elif k.startswith('a'):
                m=academic.match(' '.join(lines[i:i+4]))
                if m: direct[m[1].lower()].append((k,p,m[2]))
            else:
                m=heading.match(line)
                if m and m.end()<len(line) and not line.isupper():
                    direct[m[1].lower()].append((k,p,line[m.end():]))
    if k in ('ba','sm'):
        for p,line in indented(files,cache,k,*ranges[k]):
            m=lower.match(line)
            if m and m.end()<len(line):
                seq.append((m[1],p,line[m.end():].strip()))
    if seq:
        for w,p,line in sorted_entries(seq):
            direct[w].append((k,p,line))

def scan(w,t):
    found={}
    def add(k,p,kind,gloss,form,proof):
        key=(k,p,kind,form)
        if key not in found: found[key]=[[],proof[:140]]
        if gloss and gloss not in found[key][0]: found[key][0].append(gloss)
    meanings=list(dict.fromkeys(variants(t)))
    for form in dict.fromkeys([w,*lemmas(w)]):
        for k,p,s in direct[form]:
            if form==w: add(k,p,'word' if k not in ('sm','ba') else 'entry','',form,s)
            if k in ('b1','b2'):continue
            first=ru(s.split(';')[0].split('|')[0])
            first=re.sub(r'\([^)]*\)|\[[^\]]*\]', ' ',first)
            for x in meanings:
                if re.search(r'(?<![\w-])'+re.escape(ru(x))+r'(?![\w-]|\.[а-я])',first):
                    add(k,p,'pair' if w==form else 'related',x,form,s)
        for x in meanings:
            for k,p,s in reverse[ru(x)]:
                # Match before the first example, outside parenthetical explanations.
                lead=re.sub(r'^((?:[IVX]+ )?(?:м|ж|с|мн|несов\.|сов\.|нареч\.|предл\.|союз|прил\.|мест\.|числ\.)); *',r'\1 ',s)
                head=re.sub(r'\([^)]*\)',' ',lead.split(';')[0].split('♦')[0][:165])
                if re.search(r'(?<![\w-])'+form+r'(?![\w-]|\.)',head):
                    add(k,p,'pair' if form==w else 'related',x,form,s)
    for k,p,glosses in manual_pages.get(w,[]):
        for x in glosses:
            if x in meanings: add(k,p,'pair',x,w,w)
    if w in readings:
        k,p,form,glosses=readings[w]
        if not glosses: add(k,p,'grammar','',w,w)
        for x in glosses:
            if x in meanings: add(k,p,'pair' if w==form else 'related',x,form,form)
    for k,(p,line) in usage[w].items(): add(k,p,'text','',w,line)
    # Checked against the corresponding verbal noun in the 1993 edition.
    manual={'тынысланырға':('b2',431,'тынысланыу'),'айырылышырға':('b1',38,'айырылышыу'),
            'ысҡындырырға':('b2',701,'ысҡындырыу'),'төпләнергә':('b2',388,'төпләнеү'),
            'ҡауышырға':('b1',661,'ҡауышыу'),'көйөргә':('b1',535,'көйөү'),'йәйләргә':('b1',461,'йәйләү')}
    if w in manual:
        k,p,form=manual[w]
        assert any(i==k and n==p for i,n,_ in direct[form])
        add(k,p,'lemma','',form,form)
    ranks=['pair','related','word','entry','grammar','lemma','text']
    seen=set()
    out=[]
    def rank(item):
        (k,p,kind,form),(gloss,proof)=item
        return (ranks.index(kind),-len(gloss),0 if k.startswith('a') else 1 if k.startswith('rb') else 2 if k=='sm' else 3)
    for (k,p,kind,form),(gloss,proof) in sorted(found.items(),key=rank):
        if (k,p) in seen:continue
        if kind=='text' and (any(r[3] not in ('related','lemma') for r in out) or k=='h' and seen):continue
        if kind=='entry' and any(r[0]==k for r in out):continue
        if kind=='word' and any(r[0]==k for r in out):continue
        seen.add((k,p))
        out.append([k,printed(k,p),p,kind,gloss,form if form!=w else '',proof])
    return out

results={w:scan(w,t) for w,t in words.items()}
for sub in [cards,words]:
    print(len(sub),collections.Counter(results[w][0][3] if results[w] else '-' for w in sub))
    print(' '.join(w for w in sub if not results[w])[:600])
(cache/'proof.json').write_text(json.dumps(results,ensure_ascii=False))
raw={w: (scan(w,t) if t!=words[w] else results[w]) for w,t in lex.items()}
(cache/'raw.json').write_text(json.dumps(raw,ensure_ascii=False))
assert all(results[w] for w in cards)
output=dict(books=books,refs={w:[r[:6] for r in rows] for w,rows in results.items()})
(root/'docs/books.json').write_text(json.dumps(output,ensure_ascii=False,separators=(',',':')))
