const assert=require('node:assert/strict')
const fs=require('fs')
eval(fs.readFileSync('docs/queue.js','utf8'))
const cards=require('./docs/cards.json')
const lex=require('./docs/lex.json')
const queue=cards.map(c=>c.w)
assert.equal(new Set(queue).size,3002)
assert.equal(cards[0].score,1000)
assert.equal(new Set(cards.map(c=>c.e)).size,cards.length)
assert.equal(new Set(cards.map(c=>c.d)).size,cards.length)
for(const [i,c] of cards.entries()){
 assert(c.sources.length>0&&c.d&&c.t)
 assert(c.score>=0&&c.score<=1000)
 assert(i===0||cards[i-1].score>=c.score)
 for(const text of [c.d,c.e]){
  const sentences=text.split(/(?<=[.!?])\s+/)
  assert.equal(sentences.length,2,c.w)
  assert.equal(new Set(sentences).size,2,c.w)
  assert(!/[a-z<>]/i.test(text),c.w)
 }
 const forms=c.e.toLowerCase().match(/[а-яёәғҡңөүһҫҙ]+(?:-[а-яёәғҡңөүһҫҙ]+)*/gu)
 assert(forms.includes(c.focus||c.w),c.w)
}
const s={queue,count:0,day:'1',due:0}
advance(s,false,1000,()=>0)
assert.equal(s.queue[20],queue[0])
for(let i=0;i<20;i++)advance(s,true,1000)
assert.equal(s.queue[0],queue[0])
advance(s,true,1000)
assert(!s.queue.includes(queue[0]))
undoLast(s)
assert.equal(s.queue[0],queue[0])
assert.equal(s.count,21)
while(s.queue.length>1)advance(s,true,1000)
advance(s,false,1000)
assert.equal(s.due,61000)
advance(s,true,62000)
assert.equal(s.queue.length,0)
undoLast(s)
assert.equal(s.queue.length,1)
console.log('OK',new Set([...queue,...lex.map(x=>x[0])]).size)
const old=cards.filter(c=>c.legacy).sort((a,b)=>b.n-a.n).map(c=>c.w)
assert.equal(old.length,103)
const existing={queue:old.slice(3),saved:[old[0]],count:7,day:'today',goal:20,due:0}
advance(existing,false,0)
const next=existing.queue.slice(0,6)
upgradeQueue(existing,cards)
assert.equal(existing.queue.length,cards.length-3)
assert.equal(new Set(existing.queue).size,cards.length-3)
assert.deepEqual(existing.queue.slice(0,6),next)
assert.deepEqual(existing.saved,[old[0]])
assert.equal(existing.count,8)
assert.equal(existing.goal,20)
assert(!existing.queue.some(w=>old.slice(0,3).includes(w)))
undoLast(existing)
assert.equal(existing.queue.length,cards.length-3)
assert.equal(existing.queue[0],old[3])
assert.equal(existing.count,7)
const finished={queue:[],due:0}
upgradeQueue(finished,cards)
assert.equal(finished.queue.length,cards.length-old.length)
assert(!finished.queue.some(w=>old.includes(w)))
const again=JSON.stringify(finished)
upgradeQueue(finished,cards)
assert.equal(JSON.stringify(finished),again)
// A saved v2 queue has its own order, a known word missing, and pending reviews.
const added=queue.filter(w=>w==='ара-тирә'||w==='бая')
assert.equal(added.length,2)
const v2={deckVersion:2,queue:['мин','ул'],review:['ул'],saved:['менән'],count:9,due:0,
          undo:{queue:['менән','мин','ул'],count:8,review:[],due:0}}
upgradeQueue(v2,cards)
assert.equal(v2.deckVersion,3)
assert.deepEqual(v2.queue,['мин','ул',...added])
assert.deepEqual(v2.review,['ул'])
assert.deepEqual(v2.saved,['менән'])
assert.equal(v2.count,9)
upgradeQueue(v2,cards)
assert.deepEqual(v2.queue,['мин','ул',...added])
undoLast(v2)
assert.deepEqual(v2.queue,['менән','мин','ул',...added])
const unstarted={deckVersion:2,queue:queue.filter(w=>!added.includes(w)),due:0}
upgradeQueue(unstarted,cards)
assert.deepEqual(unstarted.queue,queue)
const done={deckVersion:2,queue:[],due:0}
upgradeQueue(done,cards)
assert.deepEqual(done.queue,added)
console.log("Migration OK")

const deck={queue:queue.slice(),day:'1',count:0,due:0,review:[]}
const [first,second,third]=queue
assert(setWordStatus(deck,second,'known'))
assert(!deck.queue.includes(second))
assert.equal(deck.queue[0],first)
assert(!setWordStatus(deck,second,'known'))
assert(setWordStatus(deck,third,'review'))
assert(deck.review.includes(third))
assert(!setWordStatus(deck,third,'review'))
assert.equal(deck.count,0)
focusWord(deck,queue.at(-1),cards)
assert.equal(deck.queue[0],queue.at(-1))
assert.equal(deck.queue[1],first)
assert.equal(deck.queue.length,cards.length-1)
assert(!deck.queue.includes(second))
focusWord(deck,second,cards)
assert.equal(deck.queue[0],second)
assert(deck.queue.indexOf(third)>=20&&deck.queue.indexOf(third)<=50)
assert(deck.review.includes(second))
advance(deck,true,123)
assert(!deck.review.includes(second))
assert(!deck.queue.includes(second))
undoLast(deck)
assert(deck.review.includes(second))
assert.equal(deck.queue[0],second)
advance(deck,false,123)
assert.equal(deck.review.filter(w=>w===second).length,1)
assert(deck.queue.indexOf(second)>=20&&deck.queue.indexOf(second)<=50)
setWordStatus(deck,second,'known')
assert(!deck.review.includes(second))
assert(deck.undo)
undoLast(deck)
assert(deck.review.includes(second))
setWordStatus(deck,second,'known')
setWordStatus(deck,second,'review')
assert(deck.queue.indexOf(second)>=20&&deck.queue.indexOf(second)<=50)
assert.equal(new Set(deck.queue).size,cards.length)
assert.deepEqual(JSON.parse(JSON.stringify(deck)),deck)
console.log('List state OK')
const fresh={queue:queue.slice(),review:[],count:0,due:0}
setWordStatus(fresh,queue[2100],'review')
assert(fresh.queue.indexOf(queue[2100])>=20&&fresh.queue.indexOf(queue[2100])<=50)
assert.equal(fresh.queue.length,cards.length)
assert.equal(new Set(fresh.queue).size,cards.length)
setWordStatus(fresh,first,'known')
assert.equal(fresh.queue[0],second)
assert.equal(fresh.count,0)
const empty={queue:[],review:[],count:11,due:0}
setWordStatus(empty,third,'review')
assert.equal(empty.queue[0],third)
assert.equal(empty.count,11)
console.log('Mark, schedule, resume OK')
const {books,refs}=require('./docs/books.json')
assert.deepEqual(books,require('./editions.json'))
assert.deepEqual(Object.keys(refs).sort(),[...new Set([...cards.map(c=>c.w),...lex.map(l=>l[0])])].sort())
for(const c of cards)assert(refs[c.w].length, c.w)
for(const rows of Object.values(refs))for(const [k,p,n,kind,gloss,form] of rows){
 assert(books[k].url.startsWith(k==='edvis'?'https://kitap.bashkort.org/':'https://kitaptar.bashkort.org/'))
 assert(n>0&&n<=books[k].pages&&p>0)
 assert.equal(!!gloss.length,kind==='pair'||kind==='related')
 assert.equal(!!form,kind==='related'||kind==='lemma')
}
assert.deepEqual(refs['менән'][0].slice(0,4),['ba',427,446,'pair'])
assert.deepEqual(refs['китап'][0].slice(0,4),['rb1',466,466,'pair'])
assert.equal(refs['йәйләргә'][0][5],'йәйләү')
console.log('Verified citation coverage and page limits')

for(const w of 'ғәҙәт көндәлек йыш алдан ара-тирә ашығыс ваҡытында тәнәфес бая ара'.split(' ')){
 assert(queue.includes(w))
 assert(refs[w].some(([k,p,n])=>k==='edvis'&&n===p+2))
}
console.log('Sample articles match the print edition')
// Deterministic draws cover every possible default interval including the endpoints.
for(let gap=20;gap<=50;gap++){
 const sample={queue:queue.slice(0,70),review:[],count:0,due:0}
 advance(sample,false,1000,()=>(gap-20+.5)/31)
 assert.equal(sample.queue.indexOf(queue[0]),gap)
 for(let i=0;i<gap;i++)advance(sample,true,1000)
 assert.equal(sample.queue[0],queue[0])
}
// Multiple concurrent repeats keep their assigned turn, even when draws collide.
const chain={queue:queue.slice(0,500),review:[],count:0,due:0}
const planned=new Map()
for(let step=0;step<500;step++){
 const current=chain.queue[0]
 if(planned.has(current)){
   assert.equal(planned.get(current),step)
   planned.delete(current)
 }
 const known=step%4===0
 advance(chain,known,0,()=>step%2?.9999999:0)
 if(!known){
   const gap=chain.queue.indexOf(current)
   assert(gap>=20&&gap<=50)
   planned.set(current,step+gap+1)
 }
 for(const [w,turn] of planned)assert.equal(chain.queue.indexOf(w),turn-step-1)
 assert.equal(chain.queue.length,new Set(chain.queue).size)
}
const short={queue:queue.slice(0,4),review:[],count:0,due:0}
advance(short,false,0)
assert.deepEqual(short.queue,[queue[1],queue[2],queue[3],queue[0]])
const custom={queue:queue.slice(0,100),review:[],count:0,due:0,interval:{min:7,max:7}}
advance(custom,false,0)
assert.equal(custom.queue.indexOf(queue[0]),7)
custom.interval={min:3,max:3}
advance(custom,false,0)
assert.equal(custom.queue.indexOf(queue[1]),3)
assert.equal(custom.queue.indexOf(queue[0]),6)
undoLast(custom)
assert.equal(custom.queue.indexOf(queue[0]),7)
assert.equal(custom.interval.min,3)
setWordStatus(custom,queue[1],'review')
assert.equal(custom.queue.indexOf(queue[1]),3)
assert.equal(custom.queue.indexOf(queue[0]),7)
setWordStatus(custom,queue[20],'review')
assert.equal(custom.queue.indexOf(queue[20]),4)
setWordStatus(custom,queue[2],'known')
assert.equal(custom.queue.indexOf(queue[0]),7)
assert.equal(custom.queue.indexOf(queue[1]),3)
focusWord(custom,queue[30],cards)
assert.equal(custom.queue.indexOf(queue[0]),7)
assert.equal(custom.queue.indexOf(queue[1]),3)
console.log('Interval endpoints, collisions, list edits, short decks and undo OK')
const saturated={queue:queue.slice(0,100),review:[],count:0,due:0}
for(let i=0;i<32;i++)setWordStatus(saturated,queue[60+i],'review',()=>0)
assert.deepEqual(saturated.queue.slice(20,52),queue.slice(60,92))
assert.equal(new Set(saturated.queue).size,100)
const fixedDeck={queue:queue.slice(0,60),review:[],count:0,due:0,interval:{min:1,max:1}}
for(let i=0;i<50;i++){
 const before=fixedDeck.queue.slice()
 advance(fixedDeck,false,1000)
 assert.equal(fixedDeck.queue[1],before[0])
 assert.equal(fixedDeck.queue[0],before[1])
}
console.log('Full interval and fixed one-card gap OK')

const phrases=require('./docs/phrases.json')
assert(Object.keys(phrases).length>=2500)
for(const [w,rows] of Object.entries(phrases)){
 assert(cards.some(c=>c.w===w),w)
 assert(rows.length>=1&&rows.length<=2,w)
 assert.equal(new Set(rows.map(r=>r[0])).size,rows.length,w)
 assert.equal(new Set(rows.map(r=>r[1])).size,rows.length,w)
 for(const [ba,ru,k,n,p] of rows){
  assert(ba.split(' ').length>=2 && ru.trim(),w)
  assert(!/[a-z<>]/i.test(ba+ru),w)
  assert(['ba','rb1','rb2'].includes(k))
  assert(Number.isInteger(p)&&p>0&&p<=books[k].pages)
  assert.equal(n,k==='ba'?p-17-(p>82?2:0)-(p>542?2:0):p)
 }
}
assert.deepEqual(phrases['ара-тирә'],[
 ['ара-тирә йыйылышып алыу','собираться изредка, иногда','ba',40,57],
 ['ара-тирә килеп йөрөү','приходить время от времени','ba',40,57]
])
assert(phrases['китап'].some(([ba,ru])=>ba==='китап уҡыу'&&ru==='читать книгу'))
console.log('Bilingual phrases and page references OK')

const facts=require('./docs/facts.json')
assert.equal(Object.keys(facts.topics).length,12)
assert(facts.items.length>=51)
assert.equal(new Set(facts.items.map(f=>f.id)).size,facts.items.length)
assert.equal(new Set(facts.items.map(f=>f.topic)).size,12)
for(const [i,f] of facts.items.entries()){
 assert.match(f.id,/^[a-z0-9-]+$/)
 assert(Object.hasOwn(facts.topics,f.topic))
 assert.notEqual(f.topic,facts.items[i-1]?.topic)
 assert(f.q.endsWith('?')&&f.title.endsWith('?')&&f.ba.length>100&&f.ru.length>100,f.id)
 assert(f.sources.length>0)
 for(const key of f.sources){
  const [name,url]=facts.sources[key]
  assert(name.length>5)
  assert.match(url,/^https:\/\/(bashenc\.online\/ru\/articles\/\d+\/|www\.unesco\.org\/en\/[a-z\/-]+)$/)
 }
}
console.log(facts.items.length,'facts with sources OK')

// A whole pass fits in browser storage, including the final empty queue.
// Restore from serialized data to rule out reliance on object identity.
const fullPass={queue:queue.slice(),review:[],count:0,day:'today',due:0}
for(let i=0;i<queue.length;i++)advance(fullPass,true,0)
const storedPass=JSON.stringify(fullPass)
assert(storedPass.length<250000)
const rewind=JSON.parse(storedPass)
for(let i=queue.length-1;i>=0;i--){
 assert(rewind.undo)
 undoLast(rewind)
 assert.equal(rewind.queue[0],queue[i])
 assert.equal(rewind.count,i)
}
assert(!rewind.undo)
assert.deepEqual(rewind.queue,queue)
undoLast(rewind)
assert.equal(rewind.count,0)

// Repeated ids, colliding review slots, list edits and day changes all
// restore the exact states (without re-running the random scheduler).
const mixed={queue:queue.slice(0,95),review:[],count:0,day:'day1',due:0,interval:{min:2,max:6}}
const view=({queue,review,count,day,due})=>JSON.stringify([queue,review,count,day,due])
const expected=[]
for(let i=0;i<130;i++){
 if(i===30){mixed.day='day2';mixed.count=0}
 expected.push(view(mixed))
 if(i===40)focusWord(mixed,queue[57],cards)
 else if(i===46)assert(setWordStatus(mixed,queue[200],'review',()=>0))
 else if(i===60)assert(setWordStatus(mixed,mixed.queue[5],'known'))
 else advance(mixed,i%4===0,0,()=>i%2?.99:0)
}
while(expected.length){
 undoLast(mixed)
 assert.equal(view(mixed),expected.pop())
}
assert(!mixed.undo)
const pause={queue:['one'],review:[],day:'today',due:0,count:0}
advance(pause,false,10)
advance(pause,true,70000)
undoLast(pause)
assert.equal(pause.due,60010)
undoLast(pause)
assert.deepEqual(pause.review,[])
assert.equal(pause.due,0)
console.log('Full-deck rewind, list edits, midnight and last-card pause OK')
