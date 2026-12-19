const defaultInterval = Object.freeze({min:20,max:50})

function validInterval(range,limit){
 return Number.isInteger(range?.min)&&Number.isInteger(range?.max)&&
   range.min>=1&&range.min<=range.max&&range.max<=limit
}

// Queue positions count intervening cards. Reserve existing repeats so a new
// one can't silently postpone earlier ones beyond the chosen upper bound.
function arrangeQueue(s,order,{repeat,focus,random=Math.random}={}){
 const pending=new Set(s.review)
 const slots=Array(order.length).fill(null)
 const fixed=[]
 s.queue.forEach((word,index)=>{
   if(pending.has(word)&&word!==repeat&&word!==focus)fixed.push({word,index})
 })
 let start=0
 if(focus){slots[0]=focus;start=1}
 // Pack only when a list edit removes a slot or the user explicitly jumps.
 fixed.forEach(({word,index},i)=>{
   const at=Math.max(start,Math.min(index,slots.length-fixed.length+i))
   slots[at]=word
   start=at+1
 })
 if(repeat){
   const {min,max}=s.interval||defaultInterval
   const last=slots.length-1,choices=[]
   for(let i=Math.min(min,last);i<=Math.min(max,last);i++){
     if(!slots[i])choices.push(i)
   }
   // A bulk list edit can reserve the entire window before any cards advance.
   // Prefer the next free slot, or the end of a short deck.
   let at=choices.length?choices[Math.floor(random()*choices.length)]:slots.indexOf(null,min)
   if(at<0){
     slots.splice(slots.lastIndexOf(null),1)
     at=last
   }
   slots[at]=repeat
 }
 const ordinary=order.filter(w=>w!==focus&&!pending.has(w))
 let i=0
 return slots.map(w=>w??ordinary[i++])
}

function scheduleRepeat(s,word,random){
 const order=s.queue.includes(word)?s.queue:[...s.queue,word]
 s.review=[...s.review,word]
 s.queue=arrangeQueue(s,order,{repeat:word,random})
}

// Only the most recent turn is a snapshot (also the format of older saves).
// For earlier turns, keep runs of ids from the next turn plus any removed
// cards. E.g. undoing "known" needs just [id, 0, remainingLength]. Replaying
// random draws would lose the exact positions of already scheduled reviews.
function reverseRuns(before,after){
 if(before.length===after.length&&before.every((id,i)=>id===after[i]))return null
 if(before.length===after.length+1&&after.every((id,i)=>id===before[i+1]))
  return after.length?[before[0],0,after.length]:[before[0]]
 const index=new Map(after.map((v,k)=>[v,k]))
 const runs=[]
 for(let i=0;i<before.length;){
  const start=index.get(before[i])
  if(start==null){runs.push(before[i++]);continue}
  let length=1
  while(i+length<before.length&&before[i+length]===after[start+length])length++
  runs.push(start,length)
  i+=length
 }
 return runs
}
function unpackRuns(runs,after){
 if(runs===null)return after.slice()
 if(!Array.isArray(runs))throw Error('Invalid undo history')
 const before=[]
 let copied=0
 for(let i=0;i<runs.length;i++){
  const start=runs[i]
  if(typeof start==='string'){before.push(start);continue}
  const length=runs[++i]
  if(!Number.isInteger(start)||start<0||!Number.isInteger(length)||length<1||
     start+length>after.length||copied+length>after.length)throw Error('Invalid undo range')
  copied+=length
  for(let j=0;j<length;j++)before.push(after[start+j])
 }
 return before
}
function packTurn(before,after){
 return [reverseRuns(before.queue,after.queue),reverseRuns(before.review||[],after.review||[]),
  before.count,before.day===after.day?null:before.day,before.due,before.topics??null]
}
function unpackTurn(entry,after){
 if(!Array.isArray(entry)||entry.length!==6)throw Error('Invalid undo entry')
 const [queue,review,count,day,due,topics]=entry
 const turn={queue:unpackRuns(queue,after.queue),review:unpackRuns(review,after.review),
  count,day:day??after.day,due}
 if(topics!=null)turn.topics=topics
 return turn
}
function rememberTurn(s){
 const turn={queue:s.queue,review:s.review||[],day:s.day,count:s.count,due:s.due}
 if(s.topics)turn.topics=s.topics
 if(s.undo){
  s.history??=[]
  s.history.push(packTurn(s.undo,turn))
 }
 s.undo=turn
}
function undoLast(s){
 if(!s.undo)return
 const turn=s.undo
 const undo=s.history?.length?unpackTurn(s.history.at(-1),turn):null
 s.history?.pop()
 Object.assign(s,turn,{undo})
}

function advance(state,known,now,random){
 const [word,...queue]=state.queue
 if(!word)return
 rememberTurn(state)
 applyAnswer(state,word,queue,known,now,random)
}
function applyAnswer(state,word,queue,known,now,random){
 state.review=(state.review||[]).filter(w=>w!==word)
 state.due=0
 state.queue=queue
 if(!known){
   scheduleRepeat(state,word,random)
   if(!queue.length)state.due=now+60000
 }
 state.count++
}

// V1 stored only words that were still in play. Missing original cards are known.
function upgradeQueue(state,cards){
 if(state.deckVersion===3)return
 // V2 already has all the other words. Preserve the current queue, including
 // scheduled repeats, and insert new material after the first six cards.
 if(state.deckVersion===2){
   const additions=cards.filter(c=>c.w==='бая'||c.w==='ара-тирә').map(c=>c.w)
   const rank=new Map(cards.map((c,i)=>[c.w,i]))
   for(const turn of [state,state.undo]){
     if(!turn)continue
     turn.queue=turn.queue.slice()
     for(const w of additions){
       if(turn.queue.includes(w))continue
       const next=turn.queue.findIndex((other,i)=>i>=6&&rank.get(other)>rank.get(w))
       turn.queue.splice(next<0?turn.queue.length:next,0,w)
     }
     if(turn.due&&turn.queue.length>1){
       turn.queue.push(turn.queue.shift())
       turn.due=0
     }
   }
   state.deckVersion=3
   return
 }
 const original=new Set(cards.filter(c=>c.legacy).map(c=>c.w))
 function upgrade(turn){
   const remaining=new Set(turn.queue)
   const keep=turn.queue.filter(w=>original.has(w)).slice(0,6)
   const pinned=new Set(keep)
   turn.queue=keep.concat(cards.filter(c=>!pinned.has(c.w)&&(!c.legacy||remaining.has(c.w))).map(c=>c.w))
   if(turn.queue.length>1)turn.due=0
 }
 upgrade(state)
 if(state.undo)upgrade(state.undo)
 state.deckVersion=3
}

// A list edit changes mastery, not today's number of practice attempts.
function setWordStatus(s,word,status,random){
 const known=status==='known'
 const active=s.queue.includes(word)
 if(known&&!active||!known&&s.review.includes(word))return false
 rememberTurn(s)
 if(known){
  s.review=s.review.filter(w=>w!==word)
  s.queue=arrangeQueue(s,s.queue.filter(w=>w!==word))
 }else{
  scheduleRepeat(s,word,random)
 }
 if(s.queue.length!==1||!active)s.due=0
 return true
}
function focusWord(s,word,cards){
 if(s.queue[0]===word&&!s.due)return
 const index=cards.findIndex(c=>c.w===word)
 if(index<0)return
 rememberTurn(s)
 // Start a new pass from the selected rank. Wrap around without losing skipped words.
 const active=new Set(s.queue)
 if(!active.has(word))s.review=[...s.review,word]
 active.add(word)
 const order=cards.slice(index).concat(cards.slice(0,index)).filter(c=>active.has(c.w)).map(c=>c.w)
 s.queue=arrangeQueue(s,order,{focus:word})
 s.due=0
}
