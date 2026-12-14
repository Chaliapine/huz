// One gesture per contact. Keep native vertical scrolling until the axis is clear.
function beginStroke(x,y,t,width){
 return {x,y,t,width,axis:null,dx:0,dy:0,anchorX:x,anchorT:t,lastT:t}
}
function moveStroke(s,x,y,t){
 const dx=x-s.x,dy=y-s.y,ax=Math.abs(dx),ay=Math.abs(dy)
 if(!s.axis){
  if(ax>=8&&ax>=ay*1.08)s.axis='x'
  else if(ay>=10&&ay>ax)s.axis='y'
 }
 if(t-s.anchorT>105){
  s.anchorX=s.x+s.dx
  s.anchorT=s.lastT
 }
 s.dx=dx;s.dy=dy;s.lastT=t
}
function strokeResult(s){
 if(!s.axis)return 'tap'
 if(s.axis==='y')return 'cancel'
 const distance=Math.abs(s.dx)
 const velocity=(s.x+s.dx-s.anchorX)/Math.max(1,s.lastT-s.anchorT)
 const flick=distance>=24&&velocity*Math.sign(s.dx)>=.32
 if(distance>=Math.min(56,s.width*.15)||flick)return s.dx<0?'known':'repeat'
 return 'cancel'
}

function bindCardGestures(el,ready,flip,choose){
 let stroke=null,ignoreClick=false
 const feedback=document.getElementById('feedback')
 const nativeTouch='ontouchstart' in window
 const control='a,#freq,#mark,#allSources'
 function reset(){
  el.style.transition=''
  el.style.transform=''
  el.classList.remove('dragging')
  feedback.hidden=true
  for(const id of ['known','later'])document.getElementById(id).classList.remove('pending')
 }
 function cancel(){
  if(!stroke)return
  stroke=null
  ignoreClick=true
  reset()
 }
 function begin(point,t,id,isTouch){
  ignoreClick=false
  if(!ready()){ignoreClick=true;return}
  stroke=beginStroke(point.clientX,point.clientY,t,el.offsetWidth)
  stroke.id=id
  stroke.touch=isTouch
  stroke.control=point.target.closest(control)
 }
 function move(point,t,event){
  if(!stroke)return
  moveStroke(stroke,point.clientX,point.clientY,t)
  if(stroke.axis!=='x')return
  if(event.cancelable)event.preventDefault()
  const x=stroke.dx
  el.style.transition='none'
  el.classList.add('dragging')
  el.style.transform='translate3d('+x+'px,0,0) rotate('+Math.max(-10,Math.min(10,x/28))+'deg)'
  const left=x<0
  feedback.hidden=Math.abs(x)<16
  feedback.textContent=left?'Знаю':'Повторить'
  feedback.className=left?'left':'right'
  document.getElementById('known').classList.toggle('pending',left&&!feedback.hidden)
  document.getElementById('later').classList.toggle('pending',!left&&!feedback.hidden)
 }
 function end(point,t,event){
  if(!stroke)return
  const s=stroke
  moveStroke(s,point.clientX,point.clientY,t)
  stroke=null
  const result=strokeResult(s)
  if(result==='tap'&&s.control)return // let the link or utility button receive its click
  ignoreClick=true
  if(s.axis!=='y'&&event.cancelable)event.preventDefault()
  reset()
  if(!ready())return
  if(result==='tap')flip()
  if(result==='known'||result==='repeat')choose(result==='known')
 }
 // Safari can cancel pointer events as soon as scrolling starts. Track the
 // original touch identifier and explicitly prevent only horizontal panning.
 el.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){cancel();return}
  const p=e.touches[0]
  begin(p,e.timeStamp,p.identifier,true)
 },{passive:true})
 el.addEventListener('touchmove',e=>{
  if(!stroke?.touch)return
  if(e.touches.length!==1){cancel();return}
  if(e.touches[0].identifier===stroke.id)move(e.touches[0],e.timeStamp,e)
 },{passive:false})
 el.addEventListener('touchend',e=>{
  if(!stroke?.touch)return
  const p=Array.from(e.changedTouches).find(p=>p.identifier===stroke.id)
  if(p)end(p,e.timeStamp,e)
 },{passive:false})
 el.addEventListener('touchcancel',cancel)
 el.addEventListener('pointerdown',e=>{
  if((nativeTouch&&e.pointerType==='touch')||!e.isPrimary||e.button!==0||stroke)return
  begin(e,e.timeStamp,e.pointerId,false)
  if(stroke)(stroke.control||el).setPointerCapture(e.pointerId)
 })
 el.addEventListener('pointermove',e=>{
  if((nativeTouch&&e.pointerType==='touch')||!stroke||stroke.touch||stroke.id!==e.pointerId)return
  move(e,e.timeStamp,e)
  if(stroke.axis==='x'&&!el.hasPointerCapture(e.pointerId))el.setPointerCapture(e.pointerId)
 })
 el.addEventListener('pointerup',e=>{
  if((!nativeTouch||e.pointerType!=='touch')&&stroke&&!stroke.touch&&stroke.id===e.pointerId)end(e,e.timeStamp,e)
 })
 for(const type of ['pointercancel','lostpointercapture'])el.addEventListener(type,e=>{
  if(stroke&&!stroke.touch&&e.pointerId===stroke.id)cancel()
 })
 el.addEventListener('dragstart',e=>e.preventDefault())
 el.addEventListener('click',e=>{
  if(ignoreClick&&e.detail>0){
   e.preventDefault();e.stopImmediatePropagation()
   return
  }
  if(!e.target.closest(control)&&ready())flip()
 },true)
 window.addEventListener('blur',cancel)
 return cancel
}
