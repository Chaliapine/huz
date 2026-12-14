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
