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
 function turn(s){
  const queue=words(s.queue,deck)
  const review=words(s.review??[],new Set(queue))
  check(Number.isSafeInteger(s.count)&&s.count>=0&&s.count<1e9)
  check(typeof s.day==='string'&&new Date(s.day).toDateString()===s.day&&s.day!=='Invalid Date')
  check(Number.isSafeInteger(s.due)&&s.due>=0&&(!s.due||queue.length===1))
  // A last-card pause lasts at most one minute, even across device clocks.
  return {queue,review,count:s.count,day:s.day,due:Math.min(s.due,Date.now()+60000)}
 }
 check(input.deckVersion===3&&[5,10,20,30].includes(input.goal))
 check(validInterval(input.interval,cards.length-1))
 const {min,max}=input.interval
 return {...turn(input),deckVersion:3,goal:input.goal,interval:{min,max},
         saved:words(input.saved,dictionary),undo:input.undo==null?null:turn(input.undo)}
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
