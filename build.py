"""python build.py /tmp   (see sources.md)"""
from pathlib import Path
import json,re,sqlite3,sys,collections,math
base=Path(sys.argv[1])
counts=collections.Counter(re.findall('[а-яёәғҡңөүһҫҙ]+',(base/'corpus').read_text().lower()))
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
  w,t,d,e=l.strip().split('|')
  sources=[]
  if match(t,ru[w]):sources.append('wiki')
  if match(t,ba[w]):sources.append('ba')
  if all((w,r) in rev for r in re.split(', |/',t)):sources.append('ru')
  assert sources,(w,t,ru[w],ba[w])
  sentences=re.split(r'(?<=[.!?])\s+',e)
  assert len(set(sentences))==len(sentences)==2 and re.search(r'\b'+w+r'\b',e.lower()),(w,e)
  rank,rn=ranking(w,t)
  cards.append(dict(w=w,t=t,d=d,e=e,sources=sources,n=counts[w],rn=rn,rank=rank,
                    legacy=source=='lessons.txt',cv=all(s in corpus for s in sentences)))
cards.sort(key=lambda c:(-c['rank'],-c['n']))
peak=cards[0]['rank']
def rate(rank):return min(1000,round(1000*rank/peak))
for c in cards:c['score']=rate(c.pop('rank'))
index={c['w']:c for c in cards}
assert len(index)==len(cards)==3000
print(len(cards),sum('wiki' in x['sources'] for x in cards),sum(len(x['sources'])>1 for x in cards),sum(bool(x['rn']) for x in cards),sum(x['cv'] for x in cards),peak)
lex=[]
for w,glosses in ru.items():
 if not re.fullmatch('[а-яёәғҡңөүһҫҙ-]+',w) or not glosses: continue
 score=index[w]['score'] if w in index else rate(ranking(w,glosses[0])[0])
 lex.append([w,' · '.join(glosses[:3]),score])
lex.sort(key=lambda item:-item[2])
print(len(lex),len(set(index)|{r[0] for r in lex}))
for name,data in [('cards',cards),('lex',lex)]:
 Path('dist/'+name+'.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
