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
cards=[]
for l in open('lessons.txt'):
 w,t,d,e=l.strip().split('|')
 sources=[]
 if any(t in g for g in ru[w]):sources.append('wiki')
 if any(t in g for g in ba[w]):sources.append('ba')
 if all((w,r) in rev for r in re.split(', |/',t)):sources.append('ru')
 assert sources,(w,t,ru[w],ba[w])
 assert w.lower() in e.lower(),w
 cards.append(dict(w=w,t=t,d=d,e=e,sources=sources,n=counts[w]))
top=max(counts.values())
def rate(w):return round(1000*math.log1p(counts[w])/math.log1p(top))
for c in cards:c['score']=rate(c['w'])
cards.sort(key=lambda c:-c['n'])
assert len({c['w'] for c in cards})==len(cards)
print(len(cards),sum('wiki' in x['sources'] for x in cards),sum(len(x['sources'])>1 for x in cards),cards[0],sum(counts.values()))
lex=[]
for w,glosses in ru.items():
 if not re.fullmatch('[а-яёәғҡңөүһҫҙ-]+',w) or not glosses: continue
 lex.append([w,' · '.join(glosses[:3]),rate(w)])
lex.sort(key=lambda item:-counts[item[0]])
print(len(lex))
for name,data in [('cards',cards),('lex',lex)]:
 Path('dist/'+name+'.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
