// Only the study state is portable. Never merge properties from an imported
// object directly into state (especially the snapshot used by undoLast).
function checkProgress(input,cards,lex){
 const check=ok=>{if(!ok)throw new Error('Invalid progress')}
 const deck=new Set(cards.map(c=>c.w))
 const dictionary=new Set([...deck,...lex.map(([w])=>w)])
 function words(values,valid){
  check(Array.isArray(values)&&values.length<=valid.size)
  check(new Set(values).size===values.length&&values.every(w=>valid.has(w)))
  return values.slice()
 }
 function turn(s,valid=deck,visible=()=>true){
  const queue=words(s.queue,valid)
  const review=words(s.review??[],new Set(queue))
  check(Number.isSafeInteger(s.count)&&s.count>=0&&s.count<1e9)
  check(typeof s.day==='string'&&new Date(s.day).toDateString()===s.day&&s.day!=='Invalid Date')
  check(Number.isSafeInteger(s.due)&&s.due>=0&&(!s.due||queue.filter(visible).length===1))
  // A last-card pause lasts at most one minute, even across device clocks.
  return {queue,review,count:s.count,day:s.day,due:Math.min(s.due,Date.now()+60000)}
 }
 check(input.deckVersion===3&&[5,10,20,30].includes(input.goal))
 check(validInterval(input.interval,cards.length-1))
 const {min,max}=input.interval
 const result={...turn(input),deckVersion:3,goal:input.goal,interval:{min,max},
         saved:words(input.saved,dictionary),undo:input.undo==null?null:turn(input.undo)}
 if(input.facts!=null){
  const f=input.facts
  check(typeof f.active==='boolean')
  const ids=new Set(words(f.ids,new Set(factById.keys())))
  const allTopics=new Set(Object.keys(facts.topics))
  const topics=words(f.topics,allTopics)
  const additions=facts.items.map(f=>f.id).filter(id=>!ids.has(id))
  function factTurn(t){
   // A previous version also saved the topic filter on the last undo.
   const selected=t.topics==null?topics:words(t.topics,allTopics)
   const visible=id=>inTopics(id,selected)
   const copy=turn(t,ids,visible)
   if(t!==f&&t.topics!=null)copy.topics=selected
   copy.queue.push(...additions)
   if(copy.due&&additions.some(visible))copy.due=0
   return copy
  }
  result.facts={...factTurn(f),ids:[...ids,...additions],active:f.active,topics,
    saved:words(f.saved,ids),undo:f.undo==null?null:factTurn(f.undo)}
 }
 return result
}
function exportProgress(state,cards,lex){
 const progress=checkProgress(state,cards,lex)
 return JSON.stringify({format:'huz-progress',version:1,created:new Date().toISOString(),size:cards.length,progress})
}
function importProgress(text,cards,lex){
 const data=JSON.parse(text.replace(/^\uFEFF/,''))
 if(data?.format!=='huz-progress'||data.version!==1||data.size!==cards.length)
  throw new Error('Incompatible backup')
 return checkProgress(data.progress,cards,lex)
}
