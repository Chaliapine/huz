// Stable ids keep progress independent of spelling edits and display order.
let facts,factById,savedOnly=false
const inFacts=()=>!!state.facts?.active
const activeDeck=()=>inFacts()?state.facts:state
const inTopics=(id,topics)=>!topics.length||topics.includes(factById.get(id).topic)
const firstFact=()=>state.facts.queue.find(id=>inTopics(id,state.facts.topics))

function newFacts(){
 const ids=facts.items.map(f=>f.id)
 return {ids,active:true,queue:ids.slice(),review:[],saved:[],topics:[],count:0,day:today(),due:0,undo:null}
}
function switchDeck(active){
 if(!state||busy||active===inFacts())return
 state.facts??=newFacts()
 state.facts.active=active
 savedOnly=false
 save()
 show(page)
}

// Schedule among the selected topics only. Leave every hidden card in its
// relative place so that switching filters never marks other cards as known.
function advanceFact(known){
 const s=state.facts
 const visible=id=>inTopics(id,s.topics)
 const turn={...s,interval:state.interval,queue:s.queue.filter(visible),review:s.review.filter(visible)}
 advance(turn,known,Date.now())
 const undo={...turn.undo,queue:s.queue,review:s.review}
 let index=0
 const queue=known?s.queue.filter(id=>id!==turn.undo.queue[0]):
  s.queue.map(id=>visible(id)?turn.queue[index++]:id)
 const review=s.review.filter(id=>!visible(id)).concat(turn.review)
 Object.assign(s,{queue,review,undo,count:turn.count,due:turn.due})
}
function selectTopics(topics){
 const s=state.facts
 if(topics.length===Object.keys(facts.topics).length)topics=[]
 if(s.topics.join()!==topics.join()){
  s.topics=topics
  s.due=0
  s.undo=null
  save()
  render()
 }
}
function topicDialog(){
 const s=state.facts
 modal('Темы фактов','<p>Выберите одну или несколько тем. Счётчик показывает, сколько карточек осталось в каждой.</p>'+
  '<button class="link" id="pickAll">Выбрать все</button><div id="topicList">'+
  Object.entries(facts.topics).map(([id,name])=>{
   const n=s.queue.filter(key=>factById.get(key).topic===id).length
   return '<label><input type="checkbox" value="'+id+'" '+(!s.topics.length||s.topics.includes(id)?'checked':'')+'>'+name+'<small>'+n+'</small></label>'
  }).join('')+'</div><button id="applyTopics" class="primary">Применить</button>')
 const boxes=Array.from(document.querySelectorAll('#topicList input'))
 const selected=()=>boxes.filter(b=>b.checked).map(b=>b.value)
 function update(){
  const n=selected().length
  $('pickAll').textContent=n===boxes.length?'Снять все отметки':'Выбрать все'
  $('applyTopics').disabled=!n
  $('applyTopics').textContent=n?'Применить · '+n:'Выберите тему'
 }
 $('pickAll').onclick=()=>{
  const all=selected().length===boxes.length
  boxes.forEach(b=>b.checked=!all)
  update()
 }
 $('topicList').onchange=update
 $('applyTopics').onclick=()=>{selectTopics(selected());dialog.close()}
 update()
}
function factLinks(f){
 return f.sources.map(key=>{
  const [name,url]=facts.sources[key]
  return link(url,icon('book')+escapeText(name))
 }).join('')
}
function renderFact(f){
 $('factTopic').textContent=facts.topics[f.topic]
 $('word').style.fontSize=''
 $('word').innerHTML=escapeText(f.q)+icon('flip')
 $('word').setAttribute('aria-label',f.q+' Показать перевод')
 $('definition').textContent=f.ba
 $('translation').innerHTML=escapeText(f.title)+icon('flip')
 $('original').textContent=f.ru
 $('refs').innerHTML=factLinks(f)
}
function factDetail(f){
 const s=state.facts,known=!s.queue.includes(f.id)
 modal(f.title,'<h3 lang="ba">'+escapeText(f.q)+'</h3><p lang="ba">'+escapeText(f.ba)+'</p><p>'+escapeText(f.ru)+'</p>'+
  '<div class="factLinks">'+factLinks(f)+'</div><button id="saveFact" class="link">'+
  (s.saved.includes(f.id)?'Убрать из избранного':'В избранное')+'</button>'+
  (known?'<button class="primary" id="returnFact">Вернуть в занятия</button>':''))
 $('saveFact').onclick=()=>{toggle(f.id,s);dialog.close();factList()}
 if(known)$('returnFact').onclick=()=>{
  s.queue.push(f.id)
  s.undo=null
  s.due=0
  save()
  dialog.close()
  factList()
  toast(inTopics(f.id,s.topics)?'Факт вернулся в занятия':'Факт вернулся в тему «'+facts.topics[f.topic]+'»')
 }
}
function factList(){
 const s=state.facts
 $('allFacts').classList.toggle('active',!savedOnly)
 $('savedFacts').classList.toggle('active',savedOnly)
 const saved=new Set(s.saved),remaining=new Set(s.queue),review=new Set(s.review),first=firstFact()
 const items=facts.items.filter(f=>!savedOnly||saved.has(f.id))
 $('factRows').innerHTML=items.map(f=>{
  const status=!remaining.has(f.id)?'Знаю':first===f.id?'Текущий':review.has(f.id)?'Повторить':''
  return '<button class="entry" data-fact="'+f.id+'"><small>'+status+'</small><span class="rank">'+
   (saved.has(f.id)?'★ ':'')+facts.topics[f.topic]+'</span><strong lang="ba">'+escapeText(f.q)+'</strong>'+escapeText(f.title)+'</button>'
 }).join('')||'Нажмите на закладку на карточке, чтобы сохранить факт.'
 document.querySelectorAll('[data-fact]').forEach(b=>b.onclick=()=>factDetail(factById.get(b.dataset.fact)))
}
function factStats(){
 const s=state.facts,total=facts.items.length,known=s?total-s.queue.length:0
 return '<div class="panel">Факты · знаю<br><b>'+known+' из '+total+'</b><div class="track"><div style="width:'+100*known/total+'%"></div></div><p>Сегодня · '+(s?.count||0)+' из '+state.goal+'<br>На повторении · '+(s?.review.length||0)+'<br>В избранном · '+(s?.saved.length||0)+'</p></div>'
}
