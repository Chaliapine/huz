const $=id=>document.getElementById(id)
const shapes={
 cards:'<rect x="7" y="5" width="13" height="16" rx="2.5" transform="rotate(10 13 13)"/><path d="M4 17 2 6q-.2-2 2-2.5l8-1.3"/>',
 book:'<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4Q16 3 12 6v15"/>',
 chart:'<path stroke-width="2.6" d="M5 20v-6m7 6V5m7 15V9"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 2.5M12 17h.01"/>',
 flame:'<path stroke="none" fill="#ff9143" d="M11 1C13 8 3 9 4 16a8.3 8.3 0 0 0 16.5-2C20 9 18 7 17 6c0 3-1 4-2 4C16 6 14 3 11 1Z"/><path fill="#ffdc70" stroke="none" d="M12 12c.5 3-4 4-3.5 7a3.7 3.7 0 0 0 7.3-1C16 15 13 13 12 12"/>',
 mark:'<path d="M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-4.8Z"/>',
 bars:'<path stroke-width="3" d="M4 19v-3m5 3v-7m5 7V8m5 11V4"/>',
 flip:'<path d="M3 9C5 4 18 4 21 9l-1-5m1 5-5 .5M21 15c-2 5-15 5-18 0l1 5m-1-5 5-.5"/>',
 check:'<path stroke-width="2.5" d="m4 12 5 5L20 6"/>',
 undo:'<path d="M9 4 3 10l6 6M3 10h11q7 0 7 7v2"/>',
 repeat:'<path d="M20 5v5h-5M4 19v-5h5M4 9a8.5 8.5 0 0 1 16 1M4 14a8.5 8.5 0 0 0 16 1"/>',
 tap:'<path d="M8 10a5 5 0 1 1 8 0M10 15V7a1.8 1.8 0 0 1 3.6 0v5c6 .5 7 1.5 6 6l-1 4H10l-5-7q0-3 5 0Z"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>'
}
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+shapes[k]+'</svg>'}
document.querySelectorAll('i').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const today=()=>new Date().toDateString()
const db='huz-v1',dialog=document.querySelector('dialog'),card=$('card')
let cards,lex,map,state,page='study',filter='all',busy=false,drag,timer,toastId
const escapeText=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const link=(url,title)=>'<a target="_blank" rel="noopener" href="'+url+'">'+title+'</a>'
const wiki=w=>link('https://ru.wiktionary.org/wiki/'+encodeURIComponent(w)+'#Башкирский','Викисловарь')
const repo='https://github.com/Azzi-oo/bashkirian_dictionary'
const corpus='https://github.com/common-voice/common-voice/blob/main/server/data/ba/sentence-collector.txt'
function refs(c){return c.sources.map(k=>k==='wiki'?wiki(c.w):link(repo,k==='ru'?'Русско-башкирский словарь':'Башкирско-русский словарь')).join(' · ')}
function modal(title,html){
 $('modalTitle').textContent=title
 $('content').innerHTML=html
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog) {
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
}}
function toast(t){
 clearTimeout(toastId);$('toast').hidden=false;$('toast').textContent=t
 toastId=setTimeout(()=>$('toast').hidden=true,2200)
}
function save(){
 try{localStorage.setItem(db,JSON.stringify(state))}catch{toast('Браузер не сохраняет прогресс')}
}
function day(){
 if(state.day!==today()){state.count=0;state.day=today();save()}
}
function progress(){
 day()
 $('goal').innerHTML='<strong>'+state.count+'</strong> / '+state.goal
 $('fill').style.width=Math.min(100,state.count/state.goal*100)+'%'
}
function goal(){
 modal('Цель на день','<p>Сколько карточек вы хотите пройти за день? Повторы тоже учитываются.</p><div class="tabs">'+[5,10,20,30].map(n=>'<button data-goal="'+n+'" class="'+(n===state.goal?'active':'')+'">'+n+'</button>').join('')+'</div>')
 document.querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>{state.goal=+b.dataset.goal;save();progress();if(page==='stats')stats();dialog.close()})
}
$('goal').onclick=goal
function info(){
 const c=current()
 const example=page==='study'&&c?'<p><b>'+c.w+' · '+c.score+' / 1000</b><br>Башкирская форма встретилась '+c.n+' раз.'+(c.rn?' Русский перевод учтён в расчёте.':' Для этого перевода использована только башкирская частота.')+'</p>':''
 modal('О словах и частотности',example+
 '<p>В занятиях '+cards.length+' карточек. Словарь содержит '+lex.length+' слов, включая карточки. Переводы взяты из '+link('https://kaikki.org/ruwiktionary/Башкирский/index.html','русского Викисловаря через Kaikki.org')+' и '+link(repo,'базы bashkort.db')+'. На обороте указан источник выбранного значения.</p>'+
 '<h3>Как считаем баллы</h3><p>65% оценки даёт частота башкирского слова в 154 009 строках '+link(corpus,'Mozilla Common Voice')+', 35% — частота первого русского перевода в '+link('https://github.com/hermitdave/FrequencyWords/blob/master/content/2018/ru/ru_50k.txt','FrequencyWords / OpenSubtitles 2018')+'. Если подходящей русской формы нет в списке, используем только башкирские данные.</p>'+
 '<p>Для каждого языка берём логарифм числа вхождений плюс один и делим на такой же показатель самой частой формы. Итог приводим к шкале от 0 до 1000. Это приблизительная оценка разговорной частоты. Формы считаются отдельно, значения омонимов вместе.</p>'+
 '<h3>Примеры и лицензии</h3><p>Пояснения составлены для занятий. Примеры взяты из Common Voice или написаны для карточек. Не все примеры проверены на соответствие значению. Нужна вычитка носителем языка.</p><p>Статьи сокращены. Авторы Викисловаря указаны в истории каждой статьи. Данные Викисловаря и FrequencyWords и их адаптации доступны по '+link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')+'.</p>')
}
$('help').onclick=()=>{
 modal('Как заниматься','<p><b>Нажмите на слово</b>, чтобы увидеть перевод и источник. Ещё одно нажатие вернёт пример.</p><p><b>Влево · Знаю</b><br>Слово уйдёт из занятий. Вернуть его можно в словаре.</p><p><b>Вправо · Повторить</b><br>Карточка вернётся после пяти других. Если их меньше, она попадёт в конец очереди. Последнее слово вернётся через минуту.</p><p>Закладка сохраняет слово в избранном. Круглая кнопка между ответами отменяет последний свайп.</p><p>На компьютере используйте клавиши влево, вправо и пробел. Прогресс хранится только в этом браузере.</p><button class="link" id="more">Источники и частотность</button>')
 $('more').onclick=info
}
function highlight(c){return escapeText(c.e).split(/(?<=[.!?])\s+/).map(line=>'<div>'+line.replace(new RegExp('(^|[^а-яёәғҡңөүһҫҙ])('+c.w+')(?=$|[^а-яёәғҡңөүһҫҙ])','giu'),'$1<b>$2</b>')+'</div>').join('')}
function flip(){
 if(!current()||busy)return
 const turned=card.classList.toggle('flipped')
 $('front').inert=turned;$('back').inert=!turned
 document.querySelector('.hint').innerHTML=icon('tap')+(turned?'Нажмите на перевод, чтобы вернуться':'Нажмите на слово, чтобы увидеть перевод')
}
const current=()=>map.get(state.queue[0])
function bookmark(){
 const saved=state.saved.includes(current().w)
 $('mark').classList.toggle('on',saved)
 $('mark').setAttribute('aria-label',saved?'Убрать из избранного':'Добавить в избранное')
}
function toggle(w){state.saved=state.saved.includes(w)?state.saved.filter(x=>x!==w):[...state.saved,w];save()}
$('mark').onclick=()=>{toggle(current().w);bookmark();toast(state.saved.includes(current().w)?'Добавлено в избранное':'Удалено из избранного')}
$('freq').onclick=info
$('word').onclick=$('translation').onclick=flip
function render(){
 progress()
 clearTimeout(timer)
 const c=current(),wait=state.due-Date.now(),ready=c&&wait<=0
 $('undo').disabled=!state.undo
 $('known').disabled=$('later').disabled=!ready
 const turn=card.querySelector('.turn')
 turn.style.transition='none';card.classList.remove('flipped')
 $('front').inert=false;$('back').inert=true
 card.offsetWidth;turn.style.transition=''
 card.querySelector('.meta').hidden=!ready
 $('word').hidden=$('examples').hidden=card.querySelector('.quote').hidden=!ready
 document.querySelector('.hint').innerHTML=ready?icon('tap')+'Нажмите на слово, чтобы увидеть перевод':''
 if(!ready){
  $('definition').innerHTML=c?'<b>Время для паузы</b><br>Последнее слово вернётся через минуту.':'<b>Все слова пройдены!</b><br>В словаре можно вернуть слова для повторения.'
  if(c)timer=setTimeout(render,wait+30)
  return
 }
 $('freq').innerHTML=icon('bars')+c.score+' <span>/ 1000</span>'
 $('freq').title='Частотность · '+c.n+' вхождений'
 bookmark()
 $('word').innerHTML=c.w[0].toUpperCase()+c.w.slice(1)+icon('flip')
 $('word').style.fontSize=c.w.length>5?'clamp(1.38rem,'+Math.min(11,110/c.w.length)+'cqw,'+Math.min(3.8,38/c.w.length)+'rem)':''
 $('word').setAttribute('aria-label',c.w+' — показать перевод')
 $('definition').textContent=c.d
 $('examples').innerHTML=highlight(c)
 $('translation').innerHTML=c.t+icon('flip')
 $('original').textContent=c.w
 $('refs').innerHTML='Перевод · '+refs(c)+'<br>Примеры · '+(c.cv?link(corpus,'Common Voice'):'учебные')
}
function choose(known){
 if(!current()||busy||state.due>Date.now())return
 busy=true;drag=null;day()
 advance(state,known,Date.now());save()
 card.style.transition='';card.style.transform='translateX('+(known?-130:130)+'%) rotate('+(known?-13:13)+'deg)';card.style.opacity=0
 setTimeout(()=>{
  card.style.transition='none';card.style.transform='scale(.97)'
  render();card.offsetWidth;card.style.transition='';card.style.transform='';card.style.opacity=1
  busy=false
  if(state.count===state.goal)toast('Цель на сегодня достигнута!')
 },matchMedia('(prefers-reduced-motion: reduce)').matches?0:245)
}
$('known').onclick=()=>choose(true)
$('later').onclick=()=>choose(false)
$('undo').onclick=()=>{if(!busy){undoLast(state);save();render()}}
card.onpointerdown=e=>{
 if(!e.isPrimary||busy||e.button||e.target.closest('a,.meta')||$('later').disabled)return
 drag={x:e.clientX,y:e.clientY,id:e.pointerId,dx:0}
}
card.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.dx&&Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8){drag=null;return}
 if(!drag.dx&&Math.abs(dx)<9)return
 card.setPointerCapture(e.pointerId)
 drag.dx=dx;card.style.transition='none'
 card.style.transform='translateX('+dx+'px) rotate('+dx/26+'deg)'
 $('later').style.transform=dx>35?'scale(1.05)':''
 $('known').style.transform=dx< -35?'scale(1.05)':''
}
card.onpointerup=card.onpointercancel=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const dx=drag.dx;drag=null
 $('later').style.transform=$('known').style.transform=''
 card.style.transition=''
 if(e.type==='pointerup'&&Math.abs(dx)>card.offsetWidth*.21)choose(dx<0)
 else card.style.transform=''
}
document.onkeydown=e=>{
 if(dialog.open||page!=='study'||!state||e.repeat||e.target.closest('a,input'))return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')choose(e.key==='ArrowLeft')
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();flip()}
}
function detail(w){
 const c=map.get(w),saved=state.saved.includes(w),row=lex.find(x=>x[0]===w)
 modal(w,'<p>'+escapeText(c?c.t:row[1])+'</p>'+(c?'<p lang="ba">'+c.d+'</p>'+highlight(c):'')+'<p>Частотность '+(c?c.score:row[2])+' / 1000<br>'+(c?refs(c):wiki(w))+'</p><button id="saveWord" class="link">'+(saved?'Убрать из избранного':'В избранное')+'</button>'+(c&&!state.queue.includes(w)?'<button class="primary" id="return">Вернуть в занятия</button>':''))
 $('saveWord').onclick=()=>{toggle(w);dialog.close();list()}
 if($('return'))$('return').onclick=()=>{state.queue.push(w);state.undo=null;state.due=0;save();dialog.close();toast('Слово вернулось в занятия');list()}
}
function list(limit=50){
 const q=$('search').value.trim().toLowerCase()
 const favorites=new Set(state.saved)
 let rows=lex.filter(([w,t])=>(filter==='all'||(filter==='saved'?favorites.has(w):map.has(w)))&&(!q||w.includes(q)||t.toLowerCase().includes(q)||map.get(w)?.t.includes(q)))
 $('total').textContent='Найдено слов · '+rows.length
 if(q)rows.sort((a,b)=>Number(b[0].startsWith(q))-Number(a[0].startsWith(q)))
 $('results').innerHTML=rows.length?'':'<p>'+(q?'Ничего не найдено':'Сохраните слово, нажав на закладку.')+'</p>'
 for(const [w,t,s] of rows.slice(0,limit)){
  const b=document.createElement('button');b.className='entry'
  b.innerHTML='<small>'+(state.saved.includes(w)?'★ ':'')+s+' / 1000</small><strong lang="ba">'+w+'</strong>'+escapeText(map.get(w)?.t||t)
  b.onclick=()=>detail(w);$('results').append(b)
 }
 if(rows.length>limit){const b=document.createElement('button');b.textContent='Показать ещё';b.className='link';b.onclick=()=>list(limit+50);$('results').append(b)}
}
$('search').oninput=()=>list()
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
 filter=b.dataset.filter
 document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));list()
})
function stats(){
 day()
 const known=cards.length-state.queue.length
 $('stats').innerHTML='<h1>Прогресс</h1><div class="panel">Сегодня<br><b>'+state.count+' из '+state.goal+'</b><div class="track"><div style="width:'+Math.min(100,100*state.count/state.goal)+'%"></div></div><button class="link" id="edit">Изменить цель</button></div><div class="panel">Знаю<br><b>'+known+' из '+cards.length+'</b><div class="track"><div style="width:'+100*known/cards.length+'%"></div></div><p>Осталось в занятиях · '+state.queue.length+'<br>В избранном · '+state.saved.length+'</p></div><button class="link" id="details">Источники и частотность</button><button class="primary" id="resume">К карточкам</button>'
 $('edit').onclick=goal;$('details').onclick=info;$('resume').onclick=()=>show('study')
}
function show(next){
 if(!state||busy)return
 page=next
 document.querySelectorAll('main section').forEach(s=>s.hidden=s.id!==page)
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page))
 if(page==='study')render()
 if(page==='stats')stats()
 if(page==='dict')list()
 window.scrollTo(0,0)
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page))
document.onvisibilitychange=()=>{if(!document.hidden&&state){progress();if(page==='stats')stats()}}
async function start(){
 [cards,lex]=await Promise.all(['cards','lex'].map(name=>fetch(name+'.json').then(r=>r.json())))
 map=new Map(cards.map(c=>[c.w,c]))
 const included=new Set(lex.map(r=>r[0]))
 for(const c of cards)if(!included.has(c.w))lex.push([c.w,c.t,c.score])
 lex.sort((a,b)=>b[2]-a[2])
 try{state=JSON.parse(localStorage.getItem(db))}catch{}
 state??={deckVersion:2,queue:cards.map(c=>c.w),saved:[],day:today(),goal:10,count:0,due:0}
 if(state.deckVersion!==2){upgradeQueue(state,cards);save()}
 render()
}
start().catch(()=>{$('study').innerHTML='<p>Не удалось загрузить слова. Обновите страницу.</p>'})
