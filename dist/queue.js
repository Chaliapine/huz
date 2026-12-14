function advance(state,known,now){
 const [word,...queue]=state.queue;
 if(!word)return
 state.undo={queue:state.queue,day:state.day,count:state.count,due:state.due}
 state.due=0
 if(!known){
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
