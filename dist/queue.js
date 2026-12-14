function advance(state,known,now){
 const [word,...queue]=state.queue;
 if(!word)return
 state.undo={queue:state.queue,day:state.day,count:state.count,due:state.due,review:state.review||[]}
 state.review=(state.review||[]).filter(w=>w!==word)
 state.due=0
 if(!known){
   state.review.push(word)
   queue.splice(5,0,word)
   if(queue.length===1)state.due=now+60000
 }
 state.queue=queue
 state.count++
}
function undoLast(s){
 if(s.undo)Object.assign(s,s.undo,{undo:null})
}

// V1 stored only words that were still in play. Missing original cards are known.
function upgradeQueue(state,cards){
 if(state.deckVersion===2)return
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
 state.deckVersion=2
}

// A list edit changes mastery, not today's number of practice attempts.
function setWordStatus(s,word,status){
 const known=status==='known'
 const active=s.queue.includes(word)
 if(known&&!active||!known&&s.review.includes(word))return false
 s.undo=null
 if(known){
  s.queue=s.queue.filter(w=>w!==word)
  s.review=s.review.filter(w=>w!==word)
 }else{
  s.review.push(word)
  const index=s.queue.indexOf(word)
  if(index<0||index>5){
   if(index>=0)s.queue.splice(index,1)
   s.queue.splice(5,0,word)
  }
 }
 if(s.queue.length!==1||!active)s.due=0
 return true
}
function focusWord(s,word,cards){
 if(s.queue[0]===word&&!s.due)return
 const index=cards.findIndex(c=>c.w===word)
 if(index<0)return
 // Start a new pass from the selected rank. Wrap around without losing skipped words.
 const active=new Set(s.queue)
 if(!active.has(word))s.review.push(word)
 active.add(word)
 s.queue=cards.slice(index).concat(cards.slice(0,index)).filter(c=>active.has(c.w)).map(c=>c.w)
 s.due=0
 s.undo=null
}
