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
 // Validate each prior turn against its successor, retaining only the compact
 // patches. New facts must be available even when undoing an older session.
 function history(s,read,extend=t=>t){
  let previous=s.undo==null?null:read(s.undo)
  const result={undo:previous&&extend(previous)}
  if(s.history==null)return result
  check(Array.isArray(s.history)&&(!s.history.length||previous))
  result.history=[]
  for(let i=s.history.length-1;i>=0;i--){
   const restored=read(unpackTurn(s.history[i],previous))
   result.history.push(packTurn(extend(restored),extend(previous)))
   previous=restored
  }
  result.history.reverse()
  return result
 }
 check(input.deckVersion===3&&[5,10,20,30].includes(input.goal))
 check(validInterval(input.interval,cards.length-1))
 const {min,max}=input.interval
 const result={...turn(input),deckVersion:3,goal:input.goal,interval:{min,max},
         saved:words(input.saved,dictionary),...history(input,turn)}
 if(input.facts!=null){
  const f=input.facts
  check(typeof f.active==='boolean')
  const ids=new Set(words(f.ids,new Set(factById.keys())))
  const allTopics=new Set(Object.keys(facts.topics))
  const additions=facts.items.map(f=>f.id).filter(id=>!ids.has(id))
  function factTurn(t){
   // Older backups only stored the filter on the current turn.
   const topics=words(t.topics??f.topics,allTopics)
   return {...turn(t,ids,id=>inTopics(id,topics)),topics}
  }
  function extend(t){
   if(!additions.length)return t
   const due=additions.some(id=>inTopics(id,t.topics))?0:t.due
   return {...t,queue:t.queue.concat(additions),due}
  }
  result.facts={...extend(factTurn(f)),ids:[...ids,...additions],active:f.active,
    saved:words(f.saved,ids),...history(f,factTurn,extend)}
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
