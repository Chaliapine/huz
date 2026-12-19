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

// Use the word scheduler on a projection of the queue. Hidden topics keep
// their places and never count towards the interval for visible cards.
function factTurn(s,visible){
 return {interval:state.interval,day:s.day,count:s.count,due:s.due,
  queue:s.queue.filter(visible),review:s.review.filter(visible)}
}
function mergeFactTurn(s,turn,visible,removed){
 let i=0
 const queue=s.queue.filter(id=>id!==removed).map(id=>visible(id)?turn.queue[i++]:id)
 // Returning a known fact adds one slot to the projection.
 s.queue=queue.concat(turn.queue.slice(i))
 s.review=s.review.filter(id=>!visible(id)).concat(turn.review)
}
function advanceFact(known){
 const s=state.facts,visible=id=>inTopics(id,s.topics)
 const turn=factTurn(s,visible)
 if(!turn.queue.length)return
 advance(turn,known,Date.now())
 s.undo={...turn.undo,queue:s.queue,review:s.review}
 mergeFactTurn(s,turn,visible,known?turn.undo.queue[0]:null)
 s.count=turn.count
 s.due=turn.due
}
function editFact(f,action){
 const s=state.facts
 let outside=!inTopics(f.id,s.topics)
 if(outside&&action==='open'){
  // Keep the user's other topics selected when jumping outside the filter.
  s.topics=[...s.topics,f.topic]
  if(s.topics.length===Object.keys(facts.topics).length)s.topics=[]
  s.due=0
  s.undo=null
  outside=false
  toast('К занятиям добавлена тема «'+facts.topics[f.topic]+'»')
 }
 const topics=outside?[f.topic]:s.topics
 const visible=id=>inTopics(id,topics)
 const turn=factTurn(s,visible)
 if(action==='open'){
  if(turn.queue[0]===f.id&&!s.due)return true
  focusWord(turn,f.id,facts.items.filter(item=>visible(item.id)))
 }else if(!setWordStatus(turn,f.id,action))return false
 mergeFactTurn(s,turn,visible,action==='known'?f.id:null)
 if(!outside)s.due=turn.due
 s.undo=null
 return true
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
// Only paragraph breaks and a marked key phrase are supported. Treat all
// other text as literal, including angle brackets in future examples.
function factText(text){
 return text.split('\n\n').map(part=>
  '<span>'+escapeText(part).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')+'</span>'
 ).join('\n')
}
const topicIcons={
 music:'<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17" rx="3" ry="2.6"/><ellipse cx="18" cy="15" rx="3" ry="2.6"/>',
 nature:'<path d="M2 19 10 5 18 19ZM13 10l3-4 6 13h-4M7 11l3 2 3-2"/>',
 language:'<path d="M4 19l6-15 6 15M6 14h8m2-5h5m-5 5h5"/>',
 history:'<path d="M3 9l9-6 9 6H3ZM6 12v6m6-6v6m6-6v6M3 21h18"/>',
 myth:'<path d="M10 3q0 8 8 9-8 1-8 9-1-8-8-9 7-1 8-9Zm9-1v6m-3-3h6"/>',
 people:'<circle cx="12" cy="7" r="4"/><path d="M4 21q0-7 8-7t8 7"/>',
 custom:'<path d="M3 12l9-8 9 8v8H3ZM9 20v-6h6v6M3 12h18"/>',
 roots:'<path d="M12 21V10m0 7 6-5m-6 2-6-4M7 21h10"/><circle cx="12" cy="6" r="3"/><circle cx="4" cy="9" r="2"/><circle cx="20" cy="10" r="2"/>',
 names:'<path d="M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
 food:'<path d="M2 11h20q-1 9-10 9T2 11ZM7 7V4m5 3V2m5 5V4"/>',
 world:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>',
 science:'<path d="M8 3h8m-6 0v7L4 20h16l-6-10V3M8 14h8"/>'
}
function renderFact(f){
 $('factTopic').innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+topicIcons[f.topic]+'</svg>'+escapeText(facts.topics[f.topic])
 $('word').classList.toggle('longTitle',f.q.length>38)
 $('translation').classList.toggle('longTitle',f.title.length>38)
 $('word').style.fontSize=''
 $('word').innerHTML=escapeText(f.q)
 $('word').setAttribute('aria-label',f.q+' Показать перевод')
 $('definition').innerHTML=factText(f.ba)
 $('translation').innerHTML=escapeText(f.title)
 $('original').innerHTML=factText(f.ru)
 $('refs').innerHTML=factLinks(f)
}
function factDetail(f){
 const s=state.facts,known=!s.queue.includes(f.id)
 modal(f.title,'<h3 lang="ba">'+escapeText(f.q)+'</h3><p class="reading" lang="ba">'+factText(f.ba)+'</p><p class="reading">'+factText(f.ru)+'</p>'+
  '<div class="factLinks">'+factLinks(f)+'</div><button id="saveFact" class="link">'+
  (s.saved.includes(f.id)?'Убрать из избранного':'В избранное')+'</button>'+
  (known?'<button class="primary" id="returnFact">Вернуть в занятия</button>':''))
 $('saveFact').onclick=()=>{toggle(f.id,s);dialog.close();openBrowser(true)}
 if(known)$('returnFact').onclick=()=>{
  editFact(f,'review')
  save()
  dialog.close()
  openBrowser(true)
  toast(inTopics(f.id,s.topics)?'Факт вернулся в занятия':'Факт вернулся в тему «'+facts.topics[f.topic]+'»')
 }
}
function factStats(){
 const s=state.facts,total=facts.items.length,known=s?total-s.queue.length:0
 return '<div class="panel">Факты · знаю<br><b>'+known+' из '+total+'</b><div class="track"><div style="width:'+100*known/total+'%"></div></div><p>Сегодня · '+(s?.count||0)+' из '+state.goal+'<br>На повторении · '+(s?.review.length||0)+'<br>В избранном · '+(s?.saved.length||0)+'</p></div>'
}
