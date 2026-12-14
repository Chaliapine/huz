"""Write the audit workbook from verify_books.py results. Requires XlsxWriter."""
import json,sys,collections
from pathlib import Path
from urllib.parse import quote
import xlsxwriter
cache=Path(sys.argv[1])
db=json.load(open('dist/books.json'))
refs,books=db['refs'],db['books']
cards={c['w']:c['t'] for c in json.load(open('dist/cards.json'))}
lex={w:t for w,t,n in json.load(open('dist/lex.json'))}
allwords={**cards,**{w:t for w,t in lex.items() if w not in cards}}
raw=json.loads((cache/'raw.json').read_text())
work=xlsxwriter.Workbook(sys.argv[2],{'strings_to_formulas':False,'strings_to_urls':False})
def fmt(**kw):
    return work.add_format(dict(font_name='Calibri',font_size=11,valign='vcenter',**kw))
header=fmt(bg_color='#183556',font_color='white',bold=True,text_wrap=True)
cells=[fmt(font_color='#1B3350',bg_color=c,text_wrap=True) for c in ['#F1F6FC','#FFFFFF']]
url=fmt(font_color='#1355B6',underline=True)
def sheet(name,names,widths,n):
    t=work.add_worksheet(name)
    t.freeze_panes(1,1)
    t.hide_gridlines(2)
    t.set_row(0,31)
    for i,w in enumerate(widths): t.set_column(i,i,w)
    t.write_row(0,0,names,header)
    if n: t.autofilter(0,0,n,len(names)-1)
    return t
def row(t,i,values,height=34):
    t.set_row(i,height)
    t.write_row(i,0,values,cells[i%2])
def link(t,i,j,b,p=1):
    target=quote(b['url'],safe='/%:')+'#page='+str(p)
    assert t.write_url(i,j,target,url,'Открыть PDF')==0
labels={'pair':'Совпадение в статье','related':'Другая форма и перевод','word':'Только заголовок','entry':'Начало статьи по разметке','text':'Упоминание в тексте','grammar':'Грамматика','lemma':'Другая форма','none':'Не найдено'}
def status(rs):return rs[0][3] if rs else 'none'
overview=sheet('Обзор',['Результат сверки','Карточки','Вся база','Что найдено в книге'],[36,14,14,70],0)
data=[
('pair','Совпало слово и хотя бы один вариант перевода в статье. В обратном словаре искали по русскому заголовку.'),
('related','Перевод найден для другой формы. Словарная форма указана отдельно.'),
('word','Найден заголовок. Перевод по этому совпадению не подтверждён.'),
('entry','Слово в начале статьи определено по отступам и алфавиту. Перевод требует проверки.'),
('text','Форма встретилась в тексте. Контекст и значение могут отличаться.'),
('grammar','Аффикс найден в грамматическом приложении.'),
('none','Совпадение не найдено. Ошибки распознавания могут скрыть нужную статью.')]
for i,(kind,desc) in enumerate(data,1):
    row(overview,i,[labels[kind],*[sum(status(refs[w])==kind for w in sub) for sub in (cards,allwords)],desc],44)
row(overview,8,['Всего',len(cards),len(allwords),'Статус определён по первой ссылке. Остальные перечислены на листе «Все ссылки».'],43)
for i,(name,desc) in enumerate([
('Границы проверки','Сверка автоматическая, с выборочной проверкой сканов. Совпадение слов не гарантирует совпадения смысла. Описания, примеры и частота по книгам не проверялись.'),
('Варианты перевода','Лист «База» отражает перевод на сайте. «Исходный словарь» отдельно учитывает все записи lex.json, в том числе исходные значения, сокращённые для карточек.'),
('Переход к странице','В ссылке указан номер страницы PDF. Если просмотрщик игнорирует переход, введите номер из столбца «Стр. PDF». Номер в книге может отличаться.'),
('Охват','В листе «Издания» перечислены загруженные файлы. У академического словаря доступны I, II и часть IV тома. III том в библиотеке пуст, V–X не вошли в сверку.'),
('Исходные данные','Викисловарь через Kaikki.org и bashkort.db. Печатный источник bashkort.db неизвестен. Ссылки на книги позволяют независимо проверить отдельные слова.')],10):
    overview.set_row(i,47)
    overview.write(i,0,name,header)
    overview.merge_range(i,1,i,3,desc,cells[i%2])
fields=['Слово','Перевод','Карточка','Результат','Совпавшие варианты','В книге','Издание','Год','Том','Печатная стр.','Стр. PDF','Ссылка']
widths=[23,45,13,30,32,22,36,9,8,13,10,17]
def table(title,sub,index,multi=False):
    n=sum(map(len,index.values())) if multi else len(sub)
    table=sheet(title,fields,widths,n)
    i=0
    for w,t in sub.items():
        for r in (index[w] if multi else index[w][:1] or [None]):
            i+=1
            base=[w,t,'Да' if w in cards else 'Нет']
            h=max(35,min(220,16*(len(t)//37+1)))
            if r:
                k,page,pdf,kind,g,f=r[:6]
                b=books[k]
                row(table,i,base+[labels[kind],', '.join(g),f or w,b['name'],b['year'],b['vol'] or '—',page,pdf],h)
                link(table,i,11,b,pdf)
            else: row(table,i,base+[labels['none']],h)
    assert i==n
table('База',allwords,refs)
table('Все ссылки',allwords,refs,True)
table('Исходный словарь',lex,raw)
s=sheet('Издания',['Файл','Название','Год','Том','Охват','Редакция или авторы','Страниц PDF','Библиотека','SHA-256'],[15,42,10,9,27,42,14,17,68],len(books))
for i,(k,b) in enumerate(books.items(),1):
    row(s,i,[k+'.pdf',b['name'],b['year'],b['vol'] or '—',b['letters'],b['editor'],b['pages'],'',b['sha256']],47)
    link(s,i,7,b)
work.close()
