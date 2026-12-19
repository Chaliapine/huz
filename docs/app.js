const $=id=>document.getElementById(id)
const shapes={
 sliders:'<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4"/>',
 browse:'<path d="M9 5h12M9 12h12M9 19h12"/><path stroke-width="3" d="M3 5h.2M3 12h.2M3 19h.2"/>',
 locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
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
let cards,lex,library,phrases,map,state,page='study',filter='all',busy=false,timer,toastId
const escapeText=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const link=(url,title)=>'<a target="_blank" rel="noopener" href="'+url+'">'+title+'</a>'
const wiki=w=>link('https://ru.wiktionary.org/wiki/'+encodeURIComponent(w)+'#Башкирский','Викисловарь')
const repo='https://github.com/Azzi-oo/bashkirian_dictionary'
const corpus='https://github.com/common-voice/common-voice/blob/main/server/data/ba/sentence-collector.txt'
function refs(c){
 return c.sources.map(k=>{
  if(k==='wiki')return wiki(c.w)
  if(k==='print')return library.refs[c.w].filter(r=>r[3]==='pair'&&['edvis','ba'].includes(r[0])).map(r=>bookLink(r,true)).join(' · ')
  return link(repo,k==='ru'?'bashkort.db (ru → ba)':'bashkort.db (ba → ru)')
 }).join(' · ')
}
const bookLabels={edvis:'Эдвис',ba:'Башкирско-русский',rb:'Русско-башкирский',a:'Академический',b:'Толковый',sm:'Двуязычный',h:'Башкирско-русский'}
function bookLink([key,print,pdf],short=false){
 const b=library.books[key]
 const title=short?bookLabels[key.replace(/\d+$/,'')]:b.name
 const volume=b.vol?', т. '+b.vol:''
 return link(b.url+'#page='+pdf,title+' · '+b.year+volume+', с. '+print)
}
function evidence([key,print,pdf,kind,gloss,form]){
 const translation=escapeText(gloss.join(', '))
 if(kind==='pair')return 'Совпадение в статье · '+translation
 if(kind==='related')return 'Другая форма · '+form+' — '+translation
 if(kind==='lemma')return 'Словарная форма · '+form
 if(kind==='grammar')return 'Упоминание в грамматике'
 if(kind==='text')return 'Только упоминание в тексте'
 return 'Слово найдено · перевод не подтверждён'
}
function phraseList(w,withSources=false){
 const pairs=phrases[w]
 if(!pairs?.length)return ''
 const rows=pairs.map(([ba,ru,...ref])=>{
  const source=withSources?bookLink(ref)+'<small>PDF, стр. '+ref[2]+'</small>':''
  return '<li><b lang="ba">'+escapeText(ba)+'</b> — '+escapeText(ru)+source+'</li>'
 }).join('')
 const heading=withSources?'<h3>Словосочетания</h3>':'<span class="caption">Словосочетания</span>'
 return heading+'<ul class="'+(withSources?'citations phraseSources':'phraseList')+'">'+rows+'</ul>'
}
function bookDetails(w){
 const c=map.get(w),rows=library.refs[w]||[]
 const notes=rows.map(r=>{
  const [key,print,pdf]=r,b=library.books[key]
  return '<li>'+bookLink(r)+'<small>'+(b.editor?b.editor+' · ':'')+(b.letters?b.letters+' · ':'')+'PDF, стр. '+pdf+'</small><div>'+evidence(r)+'</div></li>'
 }).join('')
 return phraseList(w,true)+'<h3>Сверка с книгами</h3>'+(notes?'<ul class="citations">'+notes+'</ul><p class="fine">Сверка по тексту книг автоматическая, отдельные статьи проверены по сканам. Совпадение относится к указанным словам. У омонимов значение может отличаться. Если PDF открылся с начала, перейдите к указанной странице файла.</p>':'<p>В проверенных книгах страницу для этого слова найти не удалось. Перевод требует проверки.</p>')+
 '<h3>Откуда взяты данные</h3><p>Перевод · '+(c?refs(c):wiki(w))+(c&&c.sources.some(k=>k==='ba'||k==='ru')?'<br>Печатный первоисточник базы bashkort.db неизвестен.':'')+(c?'<br>Пояснение · учебное<br>Примеры · '+(c.cv?link(corpus,'Common Voice'):'учебные'):'')+'</p>'
}
function cardSources(c){
 const best=library.refs[c.w]?.[0]
 $('refs').innerHTML=(best?'<span>'+evidence(best)+'</span>'+bookLink(best,true):'<span>Страница в книгах не найдена</span>')+
  '<button id="allSources">'+icon('book')+'Все источники</button>'
 $('allSources').onclick=()=>modal(c.w,bookDetails(c.w))
}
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
 for(const s of [state,state.facts]){
  if(s&&s.day!==today()){s.count=0;s.day=today();save()}
 }
}
function progress(){
 day()
 const {count}=activeDeck()
 $('goal').innerHTML='<strong>'+count+'</strong> / '+state.goal
 $('fill').style.width=Math.min(100,count/state.goal*100)+'%'
}
function goal(){
 modal('Цель на день','<p>Сколько карточек вы хотите пройти за день? Цель одна для обеих колод. Считаем занятия в каждой отдельно, включая повторы.</p><div class="tabs">'+[5,10,20,30].map(n=>'<button data-goal="'+n+'" class="'+(n===state.goal?'active':'')+'">'+n+'</button>').join('')+'</div>')
 document.querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>{state.goal=+b.dataset.goal;save();progress();if(page==='stats')stats();dialog.close()})
}
$('goal').onclick=goal
function intervalLabel(fact=false){
 const {min,max}=state.interval
 const forms=fact?['факт','факта','фактов']:['слово','слова','слов']
 if(min!==max)return min+'–'+max+' '+forms[2]
 const last=min%10,teens=min%100
 return min+' '+forms[teens>=11&&teens<=14?2:last===1?0:last>=2&&last<=4?1:2]
}
function intervalSettings(){
 const limit=cards.length-1
 modal('Интервал повторов',
  '<p>Сколько других карточек показать перед повтором? Настройка общая для слов и фактов. Каждая колода считает свои карточки. После каждого «Повторить» или «Не знаю» приложение выбирает случайное число в этих границах.</p>'+
  '<form id="intervalForm" novalidate><div class="intervalFields">'+
  '<label>От<input id="intervalMin" type="number" min="1" max="'+limit+'" step="1" inputmode="numeric" required aria-describedby="intervalError"></label>'+
  '<label>До<input id="intervalMax" type="number" min="1" max="'+limit+'" step="1" inputmode="numeric" required aria-describedby="intervalError"></label></div>'+
  '<p id="intervalError" role="alert" hidden></p>'+
  '<button type="button" class="link" id="resetInterval">По умолчанию · '+defaultInterval.min+'–'+defaultInterval.max+'</button>'+
  '<p class="fine">Для постоянного интервала укажите одинаковые числа. Изменения действуют для новых повторов. Если в выбранных темах или в колоде осталось мало карточек, карточка вернётся в конце очереди. Если все места в интервале заняты, выберем ближайшее свободное после него.</p>'+
  '<button type="submit" class="primary">Сохранить</button></form>')
 const low=$('intervalMin'),high=$('intervalMax'),error=$('intervalError')
 function populate({min,max}){
  low.value=String(min)
  high.value=String(max)
  error.hidden=true
 }
 populate(state.interval)
 low.oninput=high.oninput=()=>{error.hidden=true}
 $('resetInterval').onclick=()=>populate(defaultInterval)
 $('intervalForm').onsubmit=e=>{
   e.preventDefault()
   const min=Number(low.value),max=Number(high.value)
   if(!validInterval({min,max},limit)){
     error.textContent=min>max&&max>=1?'Значение «До» должно быть не меньше «От».':'Введите целые числа от 1 до '+limit+'.'
     error.hidden=false
     return
   }
   state.interval={min,max}
   save()
   dialog.close()
   if(page==='stats')stats()
 }
}
function info(){
 const c=inFacts()?null:current()
 const example=page==='study'&&c?'<p><b>'+c.w+' · '+c.score+' / 1000</b><br>Башкирская форма встретилась '+c.n+' раз.'+(c.rn?' Русский перевод учтён в расчёте.':' Для этого перевода использована только башкирская частота.')+'</p>':''
 modal('О словах и частотности',example+
 '<p>В занятиях '+cards.length+' карточек. Словарь содержит '+lex.length+' слов, включая карточки. Переводы взяты из '+link('https://kaikki.org/ruwiktionary/Башкирский/index.html','русского Викисловаря через Kaikki.org')+', '+link(repo,'базы bashkort.db')+' и печатных словарей. Библиография базы bashkort.db не установлена.</p>'+
 '<h3>Сверка с печатными словарями</h3><p>На обороте карточки можно открыть страницу издания. В разделе «Все источники» указаны найденные варианты перевода, другие формы слова и упоминания без подтверждения перевода. Проверка автоматическая, возможны ошибки распознавания и несовпадения значений. Пояснения и примеры отдельно по книгам не сверялись.</p>'+
 '<p>Использованы издания 1958, 1993, 1996, 2005, 2014 и 2017 годов, а также доступные части академического словаря. Для него доступны тома 1, 2 и часть тома 4. Для однотомников указан год и страница.</p>'+
 '<h3>Как считаем баллы</h3><p>65% оценки даёт частота башкирского слова в 154 009 строках '+link(corpus,'Mozilla Common Voice')+', 35% — частота первого русского перевода в '+link('https://github.com/hermitdave/FrequencyWords/blob/master/content/2018/ru/ru_50k.txt','FrequencyWords / OpenSubtitles 2018')+'. Если подходящей русской формы нет в списке, используем только башкирские данные.</p>'+
 '<p>Для каждого языка берём логарифм числа вхождений плюс один и делим на такой же показатель самой частой формы. Итог приводим к шкале от 0 до 1000. Это приблизительная оценка разговорной частоты. Формы считаются отдельно, значения омонимов вместе.</p>'+
 '<h3>Примеры и лицензии</h3><p>Пояснения и примеры написаны для занятий. Каждая история показывает одно из значений слова. Тексты ещё требуют вычитки носителем башкирского языка.</p><p>Статьи сокращены. Авторы Викисловаря указаны в истории каждой статьи. Данные Викисловаря и FrequencyWords и их адаптации доступны по '+link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')+'.</p>')
}
$('help').onclick=()=>{
 if(!state)return
 modal('Как заниматься','<p><b>Слова и факты</b> можно изучать независимо. В «Фактах» выберите темы, читайте вопрос и ответ на башкирском. Коснитесь карточки для перевода и источников. В «Списке» кнопка «Читать» открывает текст и источники без смены текущей карточки.</p><p><b>Нажмите на карточку</b>, чтобы увидеть перевод. Если в словарях нашлись подходящие сочетания, они появятся под словом. Страницы для каждого сочетания есть в разделе «Все источники». Ещё одно нажатие на карточку вернёт пример.</p><p>Во вкладке «Список» нажмите на слово или заголовок факта, чтобы продолжить с него. Пропущенные карточки останутся в занятиях. Если тема факта не выбрана, она добавится к занятиям. «Знаю» убирает карточку, «Не знаю» назначает повтор с выбранным интервалом. Выбор уже знакомой карточки возвращает её в занятия.</p><p><b>Влево · Знаю</b><br>Карточка уйдёт из занятий. Вернуть слово можно в словаре, факт — в списке.</p><p><b>Вправо · Повторить</b><br>Интервал до повтора · <b>'+intervalLabel()+' или '+intervalLabel(true)+'</b>. Если других карточек меньше, карточка попадёт в конец очереди. Последняя карточка вернётся через минуту.<br><button class="link" id="helpInterval">Настроить повторы</button></p><p>Закладка сохраняет карточку в избранном. Круглая кнопка между ответами отменяет последний свайп.</p><p>На компьютере используйте клавиши влево, вправо и пробел. Прогресс хранится в этом браузере. Чтобы перенести его, откройте «Прогресс» и нажмите «Экспорт». На другом устройстве выберите «Импорт».</p><button class="link" id="more">Источники и частотность</button>')
 $('helpInterval').onclick=intervalSettings
 $('more').onclick=info
}
function highlight(c){
 const focus=c.focus||c.w
 return escapeText(c.e).replace(/[а-яёәғҡңөүһҫҙ]+(?:-[а-яёәғҡңөүһҫҙ]+)*/giu,
  word=>word.toLowerCase()===focus?'<b>'+word+'</b>':word)
}
function lesson(c){
 return '<div class="lesson" lang="ba"><span class="caption">Аңлатма</span>'+escapeText(c.d)+
  '<span class="caption">Миҫал</span>'+highlight(c)+'</div>'
}
function flip(){
 if(!current()||busy||$('later').disabled)return
 const turned=card.classList.toggle('flipped')
 $('front').inert=turned;$('back').inert=!turned
 document.querySelector('.hint').innerHTML=icon('tap')+(turned?'Нажмите на карточку, чтобы вернуться':'Нажмите на карточку, чтобы увидеть перевод')
}
const activeId=()=>inFacts()?firstFact():state.queue[0]
const current=()=>inFacts()?factById.get(activeId()):map.get(activeId())
$('wordsTab').onclick=()=>switchDeck(false)
$('factsTab').onclick=()=>switchDeck(true)
$('topics').onclick=()=>{if(!busy)topicDialog()}
$('savedFacts').onclick=()=>{savedOnly=true;openBrowser()}
$('allFacts').onclick=()=>{savedOnly=false;openBrowser()}
function bookmark(){
 const saved=activeDeck().saved.includes(activeId())
 $('mark').classList.toggle('on',saved)
 $('mark').setAttribute('aria-label',saved?'Убрать из избранного':'Добавить в избранное')
}
function toggle(w,s=state){s.saved=s.saved.includes(w)?s.saved.filter(x=>x!==w):[...s.saved,w];save()}
$('mark').onclick=()=>{if(busy||!current())return;toggle(activeId(),activeDeck());bookmark();toast(activeDeck().saved.includes(activeId())?'Добавлено в избранное':'Удалено из избранного')}
$('freq').onclick=info
const cancelGesture=bindCardGestures(card,()=>page==='study'&&state&&!busy&&!$('later').disabled&&!!current(),flip,choose)
function deckButtons(){
 document.body.classList.toggle('factTheme',inFacts()&&(page==='browse'||page==='study'))
 $('wordsTab').setAttribute('aria-pressed',!inFacts())
 $('factsTab').setAttribute('aria-pressed',inFacts())
}
function render(){
 progress()
 clearTimeout(timer)
 const s=activeDeck(),fact=inFacts(),c=current(),wait=s.due-Date.now(),ready=c&&wait<=0
 deckButtons()
 $('topics').hidden=$('factTopic').hidden=!fact
 $('topicCount').textContent=fact&&s.topics.length?'Темы · '+s.topics.length:'Все темы'
 card.classList.toggle('factCard',fact)
 $('freq').hidden=fact
 $('original').lang=fact?'ru':'ba'
 $('definition').lang=ready?'ba':'ru'
 $('undo').disabled=!s.undo
 $('known').disabled=$('later').disabled=!ready
 const turn=card.querySelector('.turn')
 turn.style.transition='none';card.classList.remove('flipped')
 $('front').inert=false;$('back').inert=true
 card.offsetWidth;turn.style.transition=''
 card.querySelector('.meta').hidden=!ready
 $('back').hidden=!ready
 $('word').hidden=!ready
 $('examples').hidden=$('explanationLabel').hidden=$('exampleLabel').hidden=fact||!ready
 $('phrases').innerHTML=ready&&!fact?phraseList(c.w):''
 $('phrases').hidden=!ready||fact||!phrases[c.w]?.length
 document.querySelector('.hint').innerHTML=ready?icon('tap')+'Нажмите на карточку, чтобы увидеть перевод':''
 if(!ready){
  $('definition').innerHTML=c?'<b>Время для паузы</b><br>Последняя карточка вернётся через минуту.':fact?
   (s.queue.length?'<b>Выбранные темы пройдены!</b><br>Выберите другие темы над карточкой.':'<b>Все факты пройдены!</b><br>В списке можно вернуть факты для повторения.'):'<b>Все слова пройдены!</b><br>В словаре можно вернуть слова для повторения.'
  if(c)timer=setTimeout(render,wait+30)
  return
 }
 bookmark()
 if(fact)return renderFact(c)
 $('freq').innerHTML=icon('bars')+c.score+' <span>/ 1000</span>'
 $('freq').title='Частотность · '+c.n+' вхождений'
 $('word').innerHTML=c.w[0].toUpperCase()+c.w.slice(1)+icon('flip')
 $('word').style.fontSize=c.w.length>5?'clamp(1.38rem,'+Math.min(11,110/c.w.length)+'cqw,'+Math.min(3.8,38/c.w.length)+'rem)':''
 $('word').setAttribute('aria-label',c.w+' — показать перевод')
 $('definition').textContent=c.d
 $('examples').innerHTML=highlight(c)
 $('translation').innerHTML=c.t+icon('flip')
 $('original').textContent=c.w
 cardSources(c)
}
function choose(known){
 if(!current()||busy||activeDeck().due>Date.now())return
 busy=true;cancelGesture();day()
 if(inFacts())advanceFact(known)
 else advance(state,known,Date.now())
 save()
 card.style.transition='';card.style.transform='translateX('+(known?-130:130)+'%) rotate('+(known?-13:13)+'deg)';card.style.opacity=0
 setTimeout(()=>{
  card.style.transition='none';card.style.transform='scale(.97)'
  render();card.offsetWidth;card.style.transition='';card.style.transform='';card.style.opacity=1
  busy=false
  if(activeDeck().count===state.goal)toast('Цель на сегодня достигнута!')
 },matchMedia('(prefers-reduced-motion: reduce)').matches?0:165)
}
$('known').onclick=()=>choose(true)
$('later').onclick=()=>choose(false)
$('undo').onclick=()=>{if(!busy){undoLast(activeDeck());save();render()}}
document.onkeydown=e=>{
 if(dialog.open||page!=='study'||!state||e.repeat||e.target.closest('a,input'))return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')choose(e.key==='ArrowLeft')
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();flip()}
}
function detail(w){
 const c=map.get(w),saved=state.saved.includes(w),row=lex.find(x=>x[0]===w)
 modal(w,'<p>'+escapeText(c?c.t:row[1])+'</p>'+(c?lesson(c):'')+'<p>Частотность '+(c?c.score:row[2])+' / 1000</p>'+bookDetails(w)+'<button id="saveWord" class="link">'+(saved?'Убрать из избранного':'В избранное')+'</button>'+(c&&!state.queue.includes(w)?'<button class="primary" id="return">Вернуть в занятия</button>':''))
 $('saveWord').onclick=()=>{toggle(w);dialog.close();list()}
 if($('return'))$('return').onclick=()=>{setWordStatus(state,w,'review');save();dialog.close();toast('Слово вернулось в занятия');list()}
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
function downloadProgress(){
 try{
  day()
  const file=new Blob([exportProgress(state,cards,lex)],{type:'application/json'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download='huz-'+new Date().toISOString().slice(0,10)+'.json'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch{toast('Не удалось создать файл прогресса')}
}
async function previewProgress(file){
 if(!file)return
 let next
 try{
  if(file.size>16*1024*1024)throw new Error('File too large')
  next=importProgress(await file.text(),cards,lex)
 }catch{
  modal('Импорт не выполнен','<p>Выберите файл JSON, сохранённый через «Экспорт» в Һүҙ. Файл повреждён или не подходит к этой версии колоды. Ваш прогресс сохранён без изменений.</p>')
  return
 }
 if(page!=='stats')return
 const summary=s=>'<b>Слова</b><div class="summary"><span>Знаю <b>'+(cards.length-s.queue.length)+'</b></span><span>Повторить <b>'+s.review.length+'</b></span><span>Избранное <b>'+s.saved.length+'</b></span></div>'+
  (s.facts?'<p>Факты · знаю '+(facts.items.length-s.facts.queue.length)+' · повторить '+s.facts.review.length+' · в избранном '+s.facts.saved.length+'</p>':'')
 modal('Заменить прогресс?',
  '<h3>На устройстве</h3>'+summary(state)+'<h3>В файле</h3>'+summary(next)+
  (!next.facts&&state.facts?'<p>В файле нет фактов. Их текущий прогресс останется на устройстве.</p>':'')+
  '<p>Занятия со словами продолжатся '+(next.queue.length?'со слова «<b lang="ba">'+escapeText(next.queue[0])+'</b>».':'с завершённой колодой.')+
  ' Импорт заменит текущую очередь, отметки, избранное, цель и интервал повторов.</p>'+
  '<button class="link" id="keepCopy">Скачать текущий прогресс</button>'+
  '<p id="restoreError" role="alert" hidden>Браузер не смог сохранить данные. Проверьте свободное место и доступ к хранилищу.</p>'+
  '<button class="primary" id="restore">Заменить прогресс</button><button class="link" id="cancelRestore">Отмена</button>')
 $('keepCopy').onclick=downloadProgress
 $('cancelRestore').onclick=()=>dialog.close()
 $('restore').onclick=()=>{
  if(!next.facts&&state.facts)next.facts=state.facts
  if(next.day!==today()){next.count=0;next.day=today()}
  try{localStorage.setItem(db,JSON.stringify(next))}
  catch{$('restoreError').hidden=false;return}
  state=next
  dialog.close()
  stats()
  toast('Прогресс восстановлен')
 }
}
function transferPanel(){
 return '<div class="panel transfer"><strong>Перенос прогресса</strong>'+
  '<p>Сохраните занятия в файл и откройте его на другом устройстве или в другом браузере.</p>'+
  '<div class="actions"><button id="exportProgress">'+icon('download')+'Экспорт</button>'+
  '<button id="importProgress">'+icon('upload')+'Импорт</button></div>'+
  '<input type="file" id="backupFile" accept=".json,application/json" hidden></div>'
}
function bindTransfer(){
 const input=$('backupFile')
 $('exportProgress').onclick=downloadProgress
 $('importProgress').onclick=()=>input.click()
 input.onchange=()=>{
  const file=input.files[0]
  input.value=''
  previewProgress(file)
 }
}
function stats(){
 day()
 const known=cards.length-state.queue.length
 $('stats').innerHTML='<h1>Прогресс</h1><div class="panel">Слова · сегодня<br><b>'+state.count+' из '+state.goal+'</b><div class="track"><div style="width:'+Math.min(100,100*state.count/state.goal)+'%"></div></div><button class="link" id="edit">Изменить цель</button></div>'+
 '<button class="panel intervalPanel" id="editInterval"><span class="intervalIcon">'+icon('repeat')+'</span><span>Повторы в обеих колодах<br><b>'+intervalLabel(inFacts())+'</b></span><span class="changeInterval">Изменить</span></button>'+
 '<div class="panel">Слова · знаю<br><b>'+known+' из '+cards.length+'</b><div class="track"><div style="width:'+100*known/cards.length+'%"></div></div><p>Осталось в занятиях · '+state.queue.length+'<br>В избранном · '+state.saved.length+'</p></div>'+factStats()+transferPanel()+
 '<div class="offline"><strong role="status" id="offlineStatus"></strong><small>Для открытия книг и статей по ссылкам нужен интернет.</small></div>'+
 '<button class="link" id="details">Источники и частотность</button><button class="primary" id="resume">К карточкам</button>'
 bindTransfer()
 offlineStatus(offlineMessage,offlineReady)
 $('editInterval').onclick=intervalSettings
 $('edit').onclick=goal;$('details').onclick=info;$('resume').onclick=()=>show('study')
}
function show(next){
 if(!state||busy)return
 cancelGesture()
 clearTimeout(timer)
 $('decks').hidden=next!=='browse'&&next!=='study'
 document.body.classList.toggle('browsing',next==='browse')
 page=next
 deckButtons()
 document.querySelectorAll('main section').forEach(s=>s.hidden=s.id!==page)
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page))
 if(page==='browse')openBrowser()
 if(page==='study')render()
 if(page==='stats')stats()
 if(page==='dict')list()
 window.scrollTo(0,0)
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page))
document.onvisibilitychange=()=>{if(!document.hidden&&state&&(state.day!==today()||state.facts&&state.facts.day!==today())){progress();if(page==='stats')stats()}}
// Fixed-height window keeps the study list light even on a phone.
const viewport=$('viewport'),rows=$('rows'),position=$('position')
let browseItems,remaining,reviews,rowHeight,startRow,endRow,frame
function updateBrowserState(){
 const s=activeDeck()
 remaining=new Set(s.queue)
 reviews=new Set(s.review)
 $('locate').disabled=!activeId()
}
function drawRow(node,index){
 const fact=inFacts(),c=browseItems[index],id=cardId(c),current=activeId()===id
 const known=!remaining.has(id),review=reviews.has(id)
 node.className=fact?'studyRow factRow':'studyRow'
 node.dataset.index=index
 node.setAttribute('role','listitem')
 node.setAttribute('aria-posinset',index+1)
 node.setAttribute('aria-setsize',browseItems.length)
 node.setAttribute('aria-current',current?'true':'false')
 const title=escapeText(fact?c.q:c.w)
 const label=(fact?'факт ':'слово ')+title.replaceAll('"','&quot;')
 const star=fact&&state.facts.saved.includes(id)?' ★':''
 const topic=fact?'<span class="rowTopic">'+escapeText(facts.topics[c.topic])+'</span>':''
 const read=fact?'<button data-action="read" aria-label="Читать '+label+'">'+icon('book')+'Читать</button>':''
 if(!fact)node.style.setProperty('--word-length',c.w.length)
 node.innerHTML='<button data-action="open" class="openWord" aria-label="Сделать текущим '+label+'">'+
  '<span class="rank">№ '+(index+1)+star+(current?'<b>'+(fact?'Текущий':'Текущее')+'</b>':'')+'</span>'+topic+
  '<strong lang="ba">'+title+'</strong><span class="meaning">'+escapeText(fact?c.title:c.t)+'</span></button>'+
  '<div class="answers"><button data-action="known" aria-label="Знаю '+label+'" aria-pressed="'+known+'">'+icon('check')+'Знаю</button>'+
  '<button data-action="review" aria-label="Не знаю '+label+'" aria-pressed="'+review+'">'+icon('repeat')+'Не знаю</button>'+read+'</div>'
}
function paintRows(force=false){
 if(!browseItems.length)return
 const first=Math.max(0,Math.floor(viewport.scrollTop/rowHeight))
 const visible=Math.ceil(viewport.clientHeight/rowHeight)
 const last=browseItems.length-1
 const atEnd=viewport.scrollHeight>viewport.clientHeight&&viewport.scrollTop+viewport.clientHeight>=viewport.scrollHeight-1
 const index=atEnd?last:Math.min(first,last)
 if(!scrubbing){
  position.value=index+1
  $('ordinal').textContent=(index+1)+' / '+browseItems.length
 }
 if(!force&&first>=startRow+3&&first+visible<=endRow-3)return
 const from=Math.max(0,first-10),to=Math.min(browseItems.length,first+visible+11)
 if(!force&&startRow===from&&endRow===to)return
 startRow=from;endRow=to
 const keep=new Map()
 for(const node of Array.from(rows.children)){
  const i=+node.dataset.index
  if(i<from||i>=to)node.remove()
  else keep.set(i,node)
 }
 for(let i=from;i<to;i++){
  const existing=keep.get(i)
  if(existing&&!force)continue
  const node=existing||document.createElement('div')
  drawRow(node,i)
  if(!existing){
   node.style.top=(i*rowHeight)+'px'
   rows.insertBefore(node,rows.children[i-from]||null)
  }
 }
}
function seekRow(i,center=false){
 viewport.scrollTop=i*rowHeight-(center?(viewport.clientHeight-rowHeight)/2:0)
 paintRows()
}
function locate(){
 const id=activeId()
 const i=browseItems.findIndex(c=>cardId(c)===id)
 if(id&&i<0&&inFacts()&&savedOnly){
  savedOnly=false
  openBrowser()
  return
 }
 seekRow(Math.max(0,i),true)
}
function openBrowser(keepScroll=false){
 const fact=inFacts(),top=viewport.scrollTop
 const saved=fact&&savedOnly
 browseItems=fact?(saved?facts.items.filter(f=>state.facts.saved.includes(f.id)):facts.items):cards
 $('factFilters').hidden=!fact
 $('allFacts').classList.toggle('active',!saved)
 $('savedFacts').classList.toggle('active',saved)
 $('allFacts').setAttribute('aria-pressed',!saved)
 $('savedFacts').setAttribute('aria-pressed',saved)
 $('browseHint').textContent=fact?'Нажмите на факт, чтобы продолжить с него':'Нажмите на слово, чтобы продолжить с него'
 $('jump').hidden=!browseItems.length
 $('emptyFacts').hidden=!!browseItems.length
 viewport.setAttribute('aria-label',fact?'Список фактов':'Слова по частотности')
 position.setAttribute('aria-label','Быстрая прокрутка по номеру '+(fact?'факта':'слова'))
 updateBrowserState()
 rowHeight=parseFloat(getComputedStyle(document.documentElement).fontSize)*(fact?9.5:6.25)
 rows.style.height=browseItems.length*rowHeight+'px'
 position.max=Math.max(1,browseItems.length)
 position.disabled=browseItems.length<2
 scrubbing=false
 rows.replaceChildren()
 startRow=endRow=-1
 const id=activeId()
 const current=browseItems.findIndex(c=>cardId(c)===id)
 if(keepScroll){viewport.scrollTop=top;paintRows()}
 else seekRow(Math.max(0,current),true)
}
let scrubbing=false
position.oninput=()=>{
 scrubbing=true
 $('ordinal').textContent=position.value+' / '+browseItems.length
 seekRow(+position.value-1)
}
position.onchange=()=>{scrubbing=false}
position.onblur=position.onpointercancel=position.onchange
$('locate').onclick=locate
viewport.onscroll=()=>{
 if(!frame)frame=requestAnimationFrame(()=>{
  frame=0
  if(page==='browse')paintRows()
 })
}
window.addEventListener('resize',()=>{if(page==='browse')paintRows(true)})
rows.onclick=e=>{
 const b=e.target.closest('button[data-action]')
 if(!b)return
 const index=Number(b.closest('.studyRow').dataset.index)
 const item=browseItems[index],action=b.dataset.action
 const wasCurrent=activeId()
 if(inFacts()){
  if(action==='read'){factDetail(item);return}
  if(!editFact(item,action))return
 }else if(action==='open')focusWord(state,item.w,cards)
 else if(!setWordStatus(state,item.w,action))return
 save()
 if(action==='open'){show('study');return}
 updateBrowserState()
 for(const node of rows.children){
  const i=+node.dataset.index
  if(i===index||cardId(browseItems[i])===wasCurrent||cardId(browseItems[i])===activeId()){
   drawRow(node,i)
   if(e.detail===0&&i===index)node.querySelector('[data-action="'+action+'"]').focus({preventScroll:true})
  }
 }
}

async function start(){
 const load=name=>fetch(name+'.json').then(r=>r.json())
 ;[cards,lex,library,phrases,facts]=await Promise.all([load('cards'),load('lex'),load('books'),load('phrases').catch(()=>({})),load('facts')])
 factById=new Map(facts.items.map(f=>[f.id,f]))
 map=new Map(cards.map(c=>[c.w,c]))
 const included=new Set(lex.map(r=>r[0]))
 for(const c of cards)if(!included.has(c.w))lex.push([c.w,c.t,c.score])
 lex.sort((a,b)=>b[2]-a[2])
 try{state=JSON.parse(localStorage.getItem(db))}catch{}
 state??={deckVersion:3,queue:cards.map(c=>c.w),saved:[],day:today(),goal:10,count:0,due:0}
 state.review??=[]
 if(!validInterval(state.interval,cards.length-1))state.interval={...defaultInterval}
 if(state.deckVersion!==3){upgradeQueue(state,cards);save()}
 // Imports and local saves from the multi-step version can contain large
 // histories. Keep the current queues and the last snapshot for each deck.
 const oldHistory=state.history!=null||state.facts?.history!=null
 delete state.history
 if(state.facts)state.facts=checkProgress(state,cards,lex).facts
 if(oldHistory)save()
 render()
}
start().catch(()=>{$('study').innerHTML='<p>Не удалось загрузить карточки. Обновите страницу.</p>'})

let offlineMessage='Подготовка к работе без интернета…',offlineReady=false
function offlineStatus(text,ok=false){
 offlineMessage=text
 offlineReady=ok
 const label=$('offlineStatus')
 if(!label)return
 label.textContent=text
 label.classList.toggle('ready',ok)
}
async function setUpOffline(){
 if(!window.navigator?.serviceWorker){
  offlineStatus('Этот браузер не поддерживает работу без интернета')
  return
 }
 const failed=()=>offlineStatus('Офлайн-копия не готова. Обновите страницу при подключении к интернету.')
 try{
  const service=navigator.serviceWorker
  const reg=await service.register('./sw.js',{scope:'./',updateViaCache:'none'})
  const worker=reg.installing
  if(worker)worker.addEventListener('statechange',()=>{
   if(worker.state==='redundant'&&!reg.active)failed()
  })
  if(!worker&&!reg.active&&!reg.waiting){failed();return}
  await service.ready
  offlineStatus('Карточки и словарь доступны без интернета',true)
 }catch{failed()}
}
setUpOffline()
