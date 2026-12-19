// Exercise the real event handlers with a small DOM stand-in. No browser required.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const cards=require('./docs/cards.json')
function boot(storage){
 const nodes=new Map()
 function element(name){
  if(nodes.has(name))return nodes.get(name)
  const classes=new Set(),handlers={}
  const node={
   style:{setProperty(){}},dataset:{},children:[],value:'',classList:{
    add:k=>classes.add(k),remove:k=>classes.delete(k),
    toggle(k,v=!classes.has(k)){if(v)classes.add(k);else classes.delete(k);return v},
    contains:k=>classes.has(k)
   },
   setAttribute(k,v){this[k]=String(v)},
   closest:selector=>selector.split(',').includes('#'+name)?node:null,
   querySelector:element,offsetWidth:358,clientHeight:512,scrollHeight:300000,
   set scrollTop(v){this.top=Math.max(0,Math.min(v,this.scrollHeight-this.clientHeight))},
   get scrollTop(){return this.top||0},
   addEventListener(type,cb){handlers[type]=cb},
   fire(type,data){
    const e={cancelable:true,target:this,detail:1,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true},...data}
    handlers[type](e)
    return e
   },
   setPointerCapture(){this.capture=true},hasPointerCapture(){return this.capture},
   replaceChildren(){this.children=[]},
   insertBefore(child,next){child.parent=this;this.children.splice(next?this.children.indexOf(next):this.children.length,0,child)},
   remove(){this.parent.children.splice(this.parent.children.indexOf(this),1)},
   append(){},showModal(){this.open=true},close(){this.open=false}
  }
  nodes.set(name,node)
  return node
 }
 const ctx=vm.createContext({
  document:{getElementById:element,querySelector:element,querySelectorAll:()=>[],body:element('body'),createElement:()=>element(Symbol())},
  window:{ontouchstart:null,scrollTo(){},addEventListener(){}},matchMedia:()=>({matches:true}),
  fetch:async f=>({json:()=>JSON.parse(fs.readFileSync('docs/'+f))}),
  getComputedStyle:()=>({fontSize:'16px'}),localStorage:storage,setTimeout,clearTimeout
 })
 for(const f of ['queue','gestures','backup','facts','app'])vm.runInContext(fs.readFileSync('docs/'+f+'.js','utf8'),ctx)
 return {el:element,run:code=>vm.runInContext(code,ctx)}
}
const wait=()=>new Promise(r=>setTimeout(r,15))
async function test(){
 const storage={getItem(){return this.data},setItem(k,data){this.data=data}}
 const {el,run}=boot(storage)
 await wait()
 const card=el('card')
 const flipped=()=>card.classList.contains('flipped')
 const finger=(x=0,y=0,id='examples')=>({clientX:160+x,clientY:180+y,identifier:1,target:el(id)})
 function start(id){card.fire('touchstart',{touches:[finger(0,0,id)],timeStamp:10})}
 function move(x,y,t){return card.fire('touchmove',{touches:[finger(x,y)],timeStamp:t})}
 function end(x,y,t){return card.fire('touchend',{changedTouches:[finger(x,y)],timeStamp:t})}
 assert.match(el('word').innerHTML,/Менән/)
 assert.match(el('phrases').innerHTML,/әсәй менән барыу/)
 assert(!el('phrases').hidden)
 start();end(1,1,80)
 assert(flipped())
 start('phrases');end(0,0,85)
 assert(!flipped())
 run("state.queue.unshift('ара-тирә');render()")
 assert.match(el('phrases').innerHTML,/ара-тирә килеп йөрөү<\/b> — приходить время от времени/)
 el('allSources').onclick()
 assert.match(el('content').innerHTML,/собираться изредка, иногда/)
 assert.match(el('content').innerHTML,/#page=57"/)
 assert.match(el('content').innerHTML,/1996, с. 40/)
 el('close').onclick()
 run('state.queue[0]=cards.find(c=>!phrases[c.w]).w;render()')
 assert.equal(el('phrases').innerHTML,'')
 assert(el('phrases').hidden)
 run('state.queue.shift();render()')
 assert(!el('phrases').hidden)
 assert(!el('phrases').innerHTML.includes('ара-тирә'))
 for(const c of cards){
  const example=run('highlight(map.get('+JSON.stringify(c.w)+'))')
  assert(example.includes('<b>'),c.w)
  assert.equal(example.replaceAll(/<\/?b>/g,''),c.e)
 }
 run("detail('ғәҙәт')")
 assert.match(el('content').innerHTML,/<b>ғәҙәтем<\/b>/)
 assert.match(el('content').innerHTML,/Аңлатма/)
 assert.match(el('content').innerHTML,/Миҫал/)
 el('close').onclick()
 run("detail('ара')")
 assert.match(el('content').innerHTML,/<b>араһында<\/b>/)
 assert(!el('content').innerHTML.includes('<b>ара</b>ла'))
 el('close').onclick()
 run("detail('бая')")
 assert.match(el('content').innerHTML,/#page=88/)
 assert(!el('content').innerHTML.includes('bashkort.db'))
 el('close').onclick()
 for(const target of ['examples','translation','card','original','definition','card','word','card']){
  const before=flipped()
  start(target);end(2,1,80)
  assert.notEqual(flipped(),before)
  assert(card.fire('click',{target:el(target)}).stopped)
  assert.notEqual(flipped(),before)
 }
 assert.match(el('refs').innerHTML,/#page=446/)
 start();end(1,1,80)
 assert(flipped())
 start('allSources');end(0,0,80)
 assert(!card.fire('click',{target:el('allSources')}).stopped)
 el('allSources').onclick()
 assert(flipped())
 assert.match(el('content').innerHTML,/1996, с. 427/)
 assert.match(el('content').innerHTML,/PDF, стр. 446/)
 el('close').onclick()
 start();end(1,1,80)
 assert(!flipped())
 run("detail('китап')")
 assert.match(el('content').innerHTML,/т. 1, с. 466/)
 el('close').onclick()
 run("detail('смартфон')")
 assert.match(el('content').innerHTML,/найти не удалось/)
 el('close').onclick()
 start('mark');end(0,0,120)
 assert(!card.fire('click',{target:el('mark')}).stopped)
 assert(!flipped())
 start();assert(!move(1,21,30).prevented);end(100,300,200)
 assert(!flipped());assert.equal(run('state.count'),0)
 start();move(20,1,80);end(22,0,550)
 assert(!flipped());assert.equal(run('state.count'),0)
 start();move(-72,0,200);card.fire('touchcancel',{})
 assert.equal(card.style.transform,'');assert.equal(run('state.count'),0)
 start();assert(move(-12,5,21).prevented);end(-31,11,72)
 await wait()
 assert.equal(run('state.count'),1)
 assert(!run('state.queue.includes("менән")'))
 assert(card.fire('click',{}).stopped)
 assert(!flipped())
 el('undo').onclick()
 start();end(32,0,80)
 await wait()
 assert(run('state.queue.indexOf("менән")>=20&&state.queue.indexOf("менән")<=50'))
 assert.equal(run('state.review[0]'),'менән')
 el('undo').onclick()
 start();move(33,8,340);end(62,12,900)
 await wait()
 const gap=run('state.queue.indexOf("менән")')
 assert(gap>=20&&gap<=50)
 run("show('stats')")
 assert.match(el('stats').innerHTML,/20–50 слов/)
 el('editInterval').onclick()
 assert.equal(el('intervalMin').value,'20')
 assert.equal(el('intervalMax').value,'50')
 const submit=(min,max)=>{
   el('intervalMin').value=min
   el('intervalMax').value=max
   el('intervalForm').onsubmit({preventDefault(){}})
 }
 for(const pair of [['','20'],['1.5','2'],['2','1'],['0','8'],['20',''],['3','3002']]){
   submit(...pair)
   assert.equal(el('intervalError').hidden,false)
   assert(run('state.interval.min===20&&state.interval.max===50'))
 }
 submit('7','7')
 assert.match(el('stats').innerHTML,/7 слов/)
 assert.equal(run('state.queue.indexOf("менән")'),gap)
 const stored=boot(storage)
 await wait()
 assert(stored.run('state.interval.min===7&&state.interval.max===7'))
 assert.equal(stored.run('state.queue.indexOf("менән")'),gap)
 stored.el('later').onclick()
 await wait()
 assert.equal(stored.run('state.queue[7]'),'мин')
 stored.el('help').onclick()
 assert.match(stored.el('content').innerHTML,/7 слов/)
 stored.el('helpInterval').onclick()
 stored.el('resetInterval').onclick()
 stored.el('intervalForm').onsubmit({preventDefault(){}})
 assert(stored.run('state.interval.min===20&&state.interval.max===50'))
 run("show('study')")
 el('undo').onclick()
 const mouse={pointerType:'mouse',isPrimary:true,button:0,pointerId:3,clientX:200,clientY:121,timeStamp:12}
 card.fire('pointerdown',mouse);card.fire('pointermove',{...mouse,clientX:182,timeStamp:32})
 card.fire('pointerup',{...mouse,clientX:118,timeStamp:82})
 await wait()
 assert.equal(run('state.queue[0]'),cards[1].w)
 run("show('browse')")
 const rows=el('rows')
 const row=i=>rows.children.find(c=>+c.dataset.index===i)
 assert.equal(row(1)['aria-current'],'true')
 function slide(n){el('position').value=n;el('position').oninput();el('position').onchange()}
 for(const n of [230,244,238,cards.length,1111,1,1050]){
  slide(n);assert(row(n-1));assert(rows.children.length<40)
  assert(rows.children.every((r,i)=>!i||+rows.children[i-1].dataset.index+1===+r.dataset.index))
 }
 function action(i,action){
  const button={dataset:{action},closest:()=>row(i)}
  rows.onclick({detail:1,target:{closest:()=>button}})
 }
 action(1049,'known')
 assert(!run('state.queue.includes(cards[1049].w)'))
 action(1049,'review')
 assert(run('state.review.includes(cards[1049].w)'))
 el('locate').onclick();assert(row(1))
 slide(1050);action(1049,'open')
 assert.equal(run('page'),'study')
 assert.equal(run('state.queue[0]'),cards[1049].w)
 assert.equal(run('state.queue[1]'),cards[1050].w)
 assert.equal(run('state.queue.length'),cards.length-1)
 const again=boot(storage)
 await wait()
 again.run("show('browse')")
 assert.equal(again.run('state.queue[0]'),cards[1049].w)
 assert.equal(again.run('state.review[0]'),cards[1049].w)
 assert.equal(again.run('state.queue.length'),cards.length-1)
 assert.equal(again.run('state.count'),1)
 // Restore in a second browser, including a dictionary-only bookmark.
 const source=boot({getItem(){},setItem(){}})
 await wait()
 source.run(`state.interval={min:4,max:9};state.goal=20
  state.saved=[cards[0].w,lex.find(([w])=>!map.has(w))[0]]
  advance(state,true,Date.now());advance(state,false,Date.now());`)
 const json=source.run('exportProgress(state,cards,lex)')
 const file={size:json.length,text:async()=>json}
 const destStorage={getItem(){return this.data},setItem(k,data){if(this.full)throw Error('quota');this.data=data}}
 const dest=boot(destStorage)
 await wait()
 dest.run("show('stats')")
 const original=dest.run('JSON.stringify(state)')
 for(const mutate of [
  b=>b.version++,b=>b.size++,b=>b.progress.interval.max=0,
  b=>b.progress.queue.push(b.progress.queue[0]),b=>b.progress.queue[0]='<invalid>',
  b=>b.progress.review.push(cards[0].w),b=>b.progress.saved.push('unknown'),
  b=>b.progress.undo.count=-1,b=>b.progress.goal='<bad>',b=>b.progress.day='invalid'
 ]){
  const b=JSON.parse(json);mutate(b)
  assert.throws(()=>dest.run('importProgress('+JSON.stringify(JSON.stringify(b))+',cards,lex)'))
 }
 const open=async f=>dest.run('previewProgress')(f)
 for(const f of [{text:async()=>'{bad'},{...file,size:17*1024*1024}]){
  await open(f)
  assert.equal(dest.el('modalTitle').textContent,'Импорт не выполнен')
  dest.el('close').onclick()
 }
 await open(file)
 dest.el('cancelRestore').onclick()
 assert.equal(dest.run('JSON.stringify(state)'),original)
 await open(file)
 destStorage.full=true
 dest.el('restore').onclick()
 assert.equal(dest.el('restoreError').hidden,false)
 assert.equal(dest.run('JSON.stringify(state)'),original)
 destStorage.full=false
 dest.el('restore').onclick()
 const copy=boot(destStorage)
 await wait()
 assert.deepEqual(JSON.parse(copy.run('JSON.stringify(state)')),JSON.parse(json).progress)
 copy.run('undoLast(state)')
 assert.equal(copy.run('state.queue[0]'),cards[1].w)
 // A fact swipe uses the same gestures, without consuming a word or its undo.
 const words=run('JSON.stringify({...state,interval:undefined})')
 run("show('study')")
 el('factsTab').onclick()
 assert.equal(run('activeId()'),'kurai')
 assert.match(el('definition').innerHTML,/Ҡурайсыға/)
 assert.match(el('definition').innerHTML,/<strong>көпшәнең артҡы яғында<\/strong>/)
 assert.match(el('original').innerHTML,/<strong>на обратной стороне трубки<\/strong>/)
 assert(run('document.body.classList.contains("factTheme")'))
 assert.equal(run('factText')('**<x>** & "'),'<span><strong>&lt;x&gt;</strong> &amp; "</span>')
 for(const f of require('./docs/facts.json').items){
  assert(run('topicIcons')[f.topic],f.topic)
  for(const value of [f.ba,f.ru]){
   const html=run('factText')(value)
   assert.equal(html.split('<span>').length,3,f.id)
   assert.equal(html.split('<strong>').length,2,f.id)
   assert(!html.includes('**'),f.id)
  }
 }
 assert(el('phrases').hidden&&el('freq').hidden)
 start('definition');end(0,0,50)
 assert(flipped())
 assert.match(el('translation').innerHTML,/курая/)
 assert.match(el('refs').innerHTML,/bashenc.online\/ru\/articles\/87423\//)
 el('mark').onclick()
 start('original');move(65,0,50);end(92,0,90)
 await wait()
 assert(run('state.facts.saved.includes("kurai")&&state.facts.review.includes("kurai")'))
 assert.equal(run('state.facts.queue.indexOf("kurai")'),7)
 el('undo').onclick()
 run('state.interval={...defaultInterval}')
 el('later').onclick()
 await wait()
 assert(run('state.facts.queue.indexOf("kurai")>=20&&state.facts.queue.indexOf("kurai")<=50'))
 assert(!flipped())
 el('undo').onclick()
 assert.equal(run('activeId()'),'kurai')
 start('definition');move(-80,2,70);end(-100,0,90)
 await wait()
 assert(!run('state.facts.queue.includes("kurai")'))
 assert.equal(run('activeId()'),'reef')
 el('wordsTab').onclick()
 assert(!run('document.body.classList.contains("factTheme")'))
 assert.equal(run('JSON.stringify({...state,facts:undefined,interval:undefined})'),words)
 assert(!el('freq').hidden)
 el('factsTab').onclick()
 run("selectTopics(['language','music'])")
 const hidden=run("state.facts.queue.filter(id=>!inTopics(id,state.facts.topics)).join()")
 const first=run('activeId()')
 el('later').onclick()
 await wait()
 assert.equal(run('state.facts.queue.filter(id=>inTopics(id,state.facts.topics)).at(-1)'),first)
 assert.equal(run("state.facts.queue.filter(id=>!inTopics(id,state.facts.topics)).join()"),hidden)
 const resumed=boot(storage)
 await wait()
 assert.equal(resumed.run('activeId()'),run('activeId()'))
 assert.equal(resumed.run('state.facts.count'),2)
 assert.equal(resumed.run('state.facts.topics.join()'),'language,music')
 resumed.el('undo').onclick()
 assert.equal(resumed.run('activeId()'),first)
 resumed.run("selectTopics(['music']);while(state.facts.queue.filter(id=>inTopics(id,['music'])).length>1)advanceFact(true);advanceFact(false);render()")
 assert(resumed.el('later').disabled)
 assert.match(resumed.el('definition').innerHTML,/минуту/)
 const backup=resumed.run('exportProgress(state,cards,lex)')
 const restore=data=>resumed.run('importProgress('+JSON.stringify(JSON.stringify(data))+',cards,lex)')
 assert.equal(restore(JSON.parse(backup)).facts.saved[0],'kurai')
 for(const mutate of [s=>s.topics.push('bogus'),s=>s.queue.push(s.queue[0]),s=>s.saved.push('bad'),s=>s.undo.review.push('bad')]){
  const data=JSON.parse(backup)
  mutate(data.progress.facts)
  assert.throws(()=>restore(data))
 }
 resumed.el('undo').onclick()
 resumed.el('known').onclick()
 await wait()
 assert.match(resumed.el('definition').innerHTML,/темы пройдены/)
 resumed.run("show('browse');savedOnly=true;factList();factDetail(factById.get('kurai'))")
 resumed.el('returnFact').onclick()
 assert.equal(resumed.run('activeId()'),'kurai')
 resumed.run("show('stats')")
 const before=resumed.run('JSON.stringify(state.facts)')
 await resumed.run('previewProgress')(file)
 resumed.el('restore').onclick()
 assert.equal(resumed.run('JSON.stringify(state.facts)'),before)
 console.log('Facts, topic filters, gestures, independent progress, import and short decks OK')
 // Reopen two independent decks, then undo several actions via the actual button.
 const historyStore={getItem(){return this.data},setItem(k,data){this.data=data}}
 const practice=boot(historyStore)
 await wait()
 const record=p=>p.run('JSON.stringify([activeDeck().queue,activeDeck().review,activeDeck().topics,activeDeck().count,activeDeck().due])')
 const turns=[],stories=[]
 const answer=async(list,action)=>{
  list.push(record(practice))
  practice.el(action).onclick()
  await wait()
 }
 for(const action of ['known','later','known','later','known'])await answer(turns,action)
 practice.el('factsTab').onclick()
 await answer(stories,'later')
 practice.run("selectTopics(['language','history'])")
 await answer(stories,'known')
 await answer(stories,'later')
 practice.run("selectTopics(['music'])")
 await answer(stories,'later')
 practice.el('mark').onclick()
 const both=practice.run('exportProgress(state,cards,lex)')
 const parsed=JSON.parse(both)
 for(const change of [
  b=>b.history[0][0]=[0,99999999],
  b=>b.history[0][0]=['unknown word'],
  b=>b.history[0][1]=[cards[0].w,cards[0].w],
  b=>b.history[0][2]=-1,
  b=>b.facts.history[0][5]=['bogus'],
  b=>b.facts.history[0][0]=[{}]
 ]){
  const corrupt=JSON.parse(both)
  change(corrupt.progress)
  assert.throws(()=>restore(corrupt))
 }
 const rewindBoth=p=>{
  for(const list of [stories,turns]){
   for(const expected of list.slice().reverse()){
    assert(!p.el('undo').disabled)
    p.el('undo').onclick()
    assert.equal(record(p),expected)
   }
   assert(p.el('undo').disabled)
   if(list===stories){
    assert.equal(p.run('state.facts.saved.length'),1)
    p.el('wordsTab').onclick()
   }
  }
 }
 const reopened=boot(historyStore)
 await wait()
 rewindBoth(reopened)
 reopened.run("show('stats')")
 await reopened.run('previewProgress')({size:both.length,text:async()=>both})
 reopened.el('restore').onclick()
 reopened.run("show('study')")
 rewindBoth(reopened)
 // An older backup contains just the most recent snapshot. Prepend that
 // turn to new practice, and ensure a different choice replaces the old one.
 delete parsed.progress.history
 delete parsed.progress.facts.history
 delete parsed.progress.facts.undo.topics
 const legacy=restore(parsed)
 assert.equal(legacy.facts.undo.topics.join(),'music')
 const prior=legacy.undo.queue[0]
 const previousWord=legacy.queue[0]
 const step=reopened.run('advance'),back=reopened.run('undoLast')
 step(legacy,true,Date.now())
 back(legacy)
 assert.equal(legacy.queue[0],previousWord)
 step(legacy,false,Date.now())
 back(legacy)
 back(legacy)
 assert.equal(legacy.queue[0],prior)
 assert(!legacy.undo)
 console.log('Per-deck undo through reload, filters, backup, branching and legacy saves OK')
 console.log('Backup, reload, validation, cancel, storage failure and undo OK')
 console.log('Tap, touch, mouse, navigation, list rendering and reload OK')
}
test().catch(err=>{console.error(err);process.exitCode=1})
