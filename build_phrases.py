"""Generate bilingual examples from typographically paired dictionary text."""
import collections, hashlib, json, re, sys
from pathlib import Path
import fitz

root = Path(__file__).parent
files = Path(sys.argv[1])
books = json.loads((root/'editions.json').read_text())
cards = {c['w']: c['t'] for c in json.loads((root/'dist/cards.json').read_text())}
refs = json.loads((root/'dist/books.json').read_text())['refs']
trans = str.maketrans('єљўїџћѓњќЄЉЎЇЏЋЃЊЌ','әҡүөҙһғңҫӘҠҮӨҘҺҒҢҪ','†јЈ')
ru_word = r'[а-яё]+(?:-[а-яё]+)*'
ba_word = ru_word.replace('ё','ёәғҙҫҡңүөһ')
def runs(page):
    # The Russian examples are bold. Italics (usage notes) interrupt a pair.
    style, text = '', ''
    for block in page.get_text('dict',flags=0)['blocks']:
        for line in block['lines']:
            newline = True
            for span in line['spans']:
                s = span['text'].translate(trans)
                font = span['font']
                if not s.strip(): continue
                if font != style:
                    yield style, ' '.join(text.split())
                    style, text = font, ''
                elif newline:
                    if text.rstrip().endswith(('-', '\xad')):
                        text = text.rstrip()[:-1]
                    else: text += ' '
                text += s
                newline = False
    yield style, ' '.join(text.split())

def extract():
    for key,first,last in [('rb1',13,807),('rb2',9,678)]:
        path = files/(key+'.pdf')
        assert hashlib.sha256(path.read_bytes()).hexdigest()==books[key]['sha256']
        with fitz.open(path) as doc:
            for n in range(first,last+1):
                spans = list(runs(doc[n-1]))
                for i, (style, ru) in enumerate(spans[:-1]):
                    if style != 'BTKudrashov-Bold': continue
                    font, ba = spans[i+1]
                    if font != 'BTKudrashov': continue
                    if not re.fullmatch(ru_word+'(?:,? '+ru_word+'){0,4}[?!]?',ru): continue
                    if ';' not in ba and (i+2>=len(spans) or spans[i+2][0]!='BTKudrashov-Bold'): continue
                    ba = ba.split(';')[0].strip()
                    if not re.fullmatch(ba_word+'(?:,? '+ba_word+'){1,4}[?!]?',ba): continue
                    if len(ba)+len(ru)>70: continue
                    yield [ba,ru,key,n,n]

def corroborated(db_path):
    import sqlite3
    assert hashlib.sha256(db_path.read_bytes()).hexdigest() == '4e3b0777c88a336e2fc73709aa666d7912f888c3795977aa39eab9be37c86c92'
    conn = sqlite3.connect(db_path.resolve().as_uri()+'?mode=ro', uri=True)
    index = set()
    for t, in conn.execute('select distinct translation from rus_bash'):
        for example in re.split('[;\n]',t):
            ru, sep, ba = example.partition(' - ')
            if sep: index.add((norm(ba.strip()),norm(ru.strip())))
    conn.close()
    for row in extract():
        if (norm(row[0]),norm(row[1])) in index:
            yield row

def norm(s): return s.lower().replace('ё','е')

def forms(w):
    # Exact tokens outrank verbal nouns and possible inflected forms.
    yield w,3
    for *_,form in refs[w]:
        if form: yield form,2
    if w.endswith(('рға','ргә')) and any(x.endswith(('ть','ться','ти')) for x in cards[w].split(', ')):
        for ext,tail in [('ырға','ыу'),('ергә','еү'),('орға','оу'),('өргә','өү'),('арға','ыу'),('әргә','еү'),('рға','у'),('ргә','ү')]:
            if w.endswith(ext): yield w[:-len(ext)]+tail,2
    if len(w)<3: return
    for suffix in ('да дә та тә дан дән тан тән ға гә ҡа кә ан ән ында ендә һында һендә ла лә на нә '
                   'ды де ты те ны не ҙы ҙе дың тың ның ҙың дең тең нең ҙең дар ҙар тар лар дәр ҙәр тәр ләр '
                   'ы е о ө һы һе һо һө ым ем ом өм ымда емдә ыма емә ын ен ына енә һына һенә м ң').split():
        yield w+suffix,1
        if w[-1] in 'ҡкп' and suffix[0] in 'ыеоө':
            yield w[:-1]+dict(ҡ='ғ',к='г',п='б')[w[-1]]+suffix,1

def stem(s):
    for ending in ('аться','яться','ться','ить','еть','ать','ого','ему','ому','ыми','ими','ами','ями','ах','ях','ам','ям','ов','ев','ом','ем','ый','ий','ой','ая','ое','ые','ую','ых','им','ым','ее','ть','а','я','у','ю','о','е','ь','ы','и'):
        if s.endswith(ending) and len(s)-len(ending)>=3:
            return s[:-len(ending)]
    return s

def relation(gloss,ru):
    ru=norm(ru)
    tokens=ru.rstrip('?!').replace(',','').split()
    variants=re.split('[,;/] *',norm(gloss))
    if any(' '+g+' ' in ' '+' '.join(tokens)+' ' for g in variants): return 3
    if {stem(g) for g in variants if len(g)>=4} & {stem(t) for t in tokens}: return 2
    return 0

def rank(data):
    lookup=collections.defaultdict(list)
    for row in data:
        for t in set(row[0].rstrip('?!').replace(',','').split()): lookup[t].append(row)
    # Prefer familiar, short examples with the same Russian gloss.
    for w,t in cards.items():
        candidates={}
        for token,m in forms(w):
            for row in lookup[token]:
                ba,ru=row[:2]
                if (',' in ba) != (',' in ru): continue
                if re.search(r'растлить|смертным боем|кровопролит|изнасил|проститут|половой акт|убийств|самоубий|убивать|убить|повеситьс|обосра|фашист|прострел|сдох|расстрел|пытк|казнить|избить|избиен|казнь|суицид|порно|секс|ублюд|сволоч|дурак|идиот|негр',ru): continue
                rel=relation(t,ru)
                if m==1 and not rel: continue
                quality=sum(1 if x in cards else 0 for x in ba.split())/len(ba.split())
                score=rel*4+m*2+quality*2-(len(ba)+len(ru))/14-(len(ru.split())==1)*3
                if ba not in candidates or candidates[ba][0]<score: candidates[ba]=(score,rel,row)
        yield w,sorted(candidates.values(),key=lambda x:-x[0])

def select(data):
    choices=json.loads((root/'phrase_choices.json').read_text())
    readings=json.loads((root/'phrase_readings.json').read_text())
    assert choices.keys() <= cards.keys() and readings.keys() <= cards.keys()
    assert hashlib.sha256((files/'ba.pdf').read_bytes()).hexdigest()==books['ba']['sha256']
    result={}
    for w,ranked in rank(data):
        if w in readings:
            pdf,*examples=readings[w]
            printed=pdf-17-2*(pdf>82)-2*(pdf>542)
            matches=[[ba,ru,'ba',printed,pdf] for ba,ru in examples]
        elif w in choices:
            by_phrase={row[0]:row for _,_,row in ranked}
            matches=[by_phrase[s] for s in choices[w]]
        else:
            matches=[]
            for score,rel,row in ranked:
                if not rel or any(r[1]==row[1] for r in matches): continue
                matches.append(row)
                if len(matches)==2: break
        if matches:
            assert 1 <= len(matches) <= 2
            allowed={form for form,_ in forms(w)}
            for ba,ru,key,n,p in matches:
                assert allowed.intersection(re.findall(ba_word,ba)), (w,ba)
                assert 1 <= n <= p <= books[key]['pages']
            result[w]=matches
    return result

def write(data):
    result=select(data)
    print(len(result),'cards,',sum(map(len,result.values())),'examples')
    (root/'dist/phrases.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')

if __name__=='__main__':
    write(corroborated(Path(sys.argv[2])))
