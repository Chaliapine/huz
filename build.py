"""python build.py /tmp   (see sources.md)"""
from pathlib import Path
import json,re,sqlite3,sys,collections,math
base=Path(sys.argv[1])
text=(base/'corpus').read_text().lower()
counts=collections.Counter(re.findall('[а-яёәғҡңөүһҫҙ]+',text))
compounds=collections.Counter(re.findall(r'\b[а-яёәғҡңөүһҫҙ]+(?:-[а-яёәғҡңөүһҫҙ]+)+\b',text))
printed=json.loads(Path('print_glosses.json').read_text())
ru=collections.defaultdict(list)
for l in open(base/'ru.jsonl'):
 x=json.loads(l)
 for sense in x['senses']:
  for g in sense.get('glosses',[]):
   if g not in ru[x['word']]:ru[x['word']].append(g)
db=sqlite3.connect(f"file:{base}/bashkort.db?mode=ro",uri=True)
ba=collections.defaultdict(list)
for w,t in db.execute('select distinct word,translation from bash_rus'):
 ba[w].append(t)
rev=set()
for r,t in db.execute('select distinct word,translation from rus_bash'):
 for line in t.splitlines():
  for w in line.split(', '):rev.add((w.strip(),r))
freq=collections.Counter()
for row in (base/'freq').read_text().splitlines():
 word,number=row.rsplit(' ',1)
 freq[word.replace('ё','е')]+=int(number)
top=max(counts.values())
ru_top=max(freq.values())
def ranking(w,t):
 # Use the first selected gloss only. Multiword phrases have no unigram count.
 key=re.split(r'[,;/·(]',t,1)[0].strip().lower().replace('ё','е')
 rn=freq.get(key,0)
 b=math.log1p(counts[w])/math.log1p(top)
 return (.65*b+.35*math.log1p(rn)/math.log1p(ru_top) if rn else b),rn
def match(t,glosses):
 return any(re.search(r'(?<!\w)'+re.escape(t)+r'(?!\w)',g) for g in glosses)
cards=[]
corpus=set((base/'corpus').read_text().splitlines())
for source in ['lessons.txt','expansion.txt']:
 for l in open(source):
  w,t,d,e,*form=l.strip().split('|')
  assert len(form)<=1
  focus=form[0] if form else w
  sources=[]
  if match(t,ru[w]):sources.append('wiki')
  if match(t,ba[w]):sources.append('ba')
  if all((w,r) in rev for r in re.split(', |/',t)):sources.append('ru')
  equivalents={x for _,_,glosses in printed.get(w,[]) for x in glosses}
  if not sources and all(x in equivalents for x in t.split(', ')): sources.append('print')
  assert sources,(w,t,ru[w],ba[w])
  for part in (d,e):
   sentences=re.split(r'(?<=[.!?])\s+',part)
   assert len(set(sentences))==len(sentences)==2 and all(s[-1] in '.?!' and s[0].isupper() for s in sentences),(w,part)
  assert re.fullmatch(r'[а-яёәғҡңөүһҫҙ-]+',focus)
  assert re.search(r'(?<![\w-])'+re.escape(focus)+r'(?![\w-])',e.lower()),(w,e)
  if '-' in w:counts[w]=compounds[w]
  rank,rn=ranking(w,t)
  cards.append(dict(w=w,t=t,d=d,e=e,sources=sources,n=counts[w],rn=rn,rank=rank,
                    legacy=source=='lessons.txt',cv=all(s in corpus for s in sentences)))
  if form: cards[-1]['focus']=focus
cards.sort(key=lambda c:(-c['rank'],-c['n']))
peak=cards[0]['rank']
def rate(rank):return min(1000,round(1000*rank/peak))
for c in cards:c['score']=rate(c.pop('rank'))
index={c['w']:c for c in cards}
assert len(index)==len(cards)==3002
print(len(cards),sum('wiki' in x['sources'] for x in cards),sum(len(x['sources'])>1 for x in cards),sum(bool(x['rn']) for x in cards),sum(x['cv'] for x in cards),peak)
lex=[]
for w,glosses in ru.items():
 if not re.fullmatch('[а-яёәғҡңөүһҫҙ-]+',w) or not glosses: continue
 score=index[w]['score'] if w in index else rate(ranking(w,glosses[0])[0])
 lex.append([w,' · '.join(glosses[:3]),score])
lex.sort(key=lambda item:-item[2])
print(len(lex),len(set(index)|{r[0] for r in lex}))
for name,data in [('cards',cards),('lex',lex)]:
 Path('docs/'+name+'.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
