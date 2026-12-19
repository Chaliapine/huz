import random,math
from PIL import Image,ImageDraw
img=Image.new('RGB',(640,640),'#2866ed')
draw=ImageDraw.Draw(img)
for x,y in [(320,140),(210,180),(430,180),(140,270),(500,270),(140,380),(500,380),(320,510)]:
 draw.line((320,390,x,y),'white',27)
 r=39 if y!=510 else 13
 draw.ellipse((x-r,y-r,x+r,y+r),'white')
img.resize((192,192),Image.Resampling.LANCZOS).save('dist/icon.png')
img.resize((512,512),Image.Resampling.LANCZOS).save('dist/icon-512.png')
random.seed(43)
u=random.uniform
f=open("dist/ural.svg","w")
def add(t):print(t,file=f)
add('''<svg viewBox="0 0 1000 310" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#dfefff"/><stop offset="1" stop-color="#ffefe0"/></linearGradient>
<linearGradient id="river" x2=".2" y2="1"><stop stop-color="#ecfaff"/><stop offset="1" stop-color="#7acaf9"/></linearGradient>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".48" numOctaves="3" stitchTiles="stitch"/></filter>
</defs>
<path fill="url(#sky)" d="M0 0H1000V310H0Z"/>
<circle cx="693" cy="125" r="64" fill="#ffda88"/>
<path fill="#fff" opacity=".8" d="M-20 67q40-25 85-10 35-40 81 0 60-7 90 14H-20M800 49q40-10 66-8 43-34 74-8 47-8 90 17zM578 116q45-13 68-4 21-4 40 4Z"/>
<g fill="none" stroke="#375783" stroke-width="3.3" stroke-linecap="round"><path d="M270 65q11-2 17 7 6-14 19-16M326 33q12 0 19 10 5-12 20-13M374 69q9-1 14 5 4-9 12-10"/></g>''')
def path(color,d):add(f'<path fill="{color}" d="{d}"/>')
def ridge(points,color,rough=1,forest=0):
 pts=[]
 for (x,y),(xx,yy) in zip(points,points[1:]):
  for i in range(x,xx,3):
   h=y+(yy-y)*(i-x)/(xx-x)+rough*(math.sin(i/13)*2+math.sin(i/7)+u(-1.6,1.6))
   pts.append((i,h))
   if forest and random.random()<.7:pine(i,h+5,u(.3,1)*forest,color)
 path(color,'M'+' '.join('%d %d'%p for p in pts)+'L1010 320H-10Z')
def pine(x,y,h,c):
 d=f'M{int(x)} {int(y-h)}'
 for side in [1,-1]:
  pts=[]
  for k in range(1,7):
   w=h*(.042+k*.025)*side
   b=y-h+k*h*.16
   pts.extend([(x+w,b),(x+w*.43,b-.04*h)])
  if side<0:pts.reverse()
  d+=' '+' '.join('%d %d'%p for p in pts)
 path(c,d+'Z')
ridge([(-10,80),(134,112),(241,87),(301,104),(355,91),(462,135),(526,118),(590,136),(667,101),(705,108),(780,90),(875,109),(1010,44)],'#c4def7',1)
ridge([(-10,97),(93,126),(188,105),(321,146),(380,140),(470,165),(630,140),(713,152),(840,98),(901,105),(1010,80)],'#98c4ee',1.2)
ridge([(-10,80),(90,110),(164,138),(270,147),(358,174),(541,189),(650,166),(732,157),(831,125),(940,136),(1010,107)],'#649bda',.8,11)
ridge([(-10,106),(105,151),(207,155),(364,200),(531,201),(718,177),(818,158),(903,157),(1010,113)],'#447fc1',.5,23)
path('#98c499','M0 163Q167 193 390 199Q765 209 1000 145V320H0Z')
path('#c5d98d','M0 189Q370 215 525 202T1000 175V320H0Z')
path('#75b599','M0 210Q270 237 560 219T1000 203V320H0Z')
path('#459b8e','M0 220Q168 214 347 254Q700 281 1000 189V320H0Z')
path('url(#river)','M473 198Q684 202 505 213C280 226 820 225 589 273Q502 291 523 315H259Q325 273 527 259C763 240 203 227 476 210Q643 199 473 198Z')
for _ in range(54):
 y=u(283,310);x=u(395,510)
 path('#dff4ff',f'M{x:.0f} {y:.0f}l{u(4,39):.0f} -1 -12 2z')
for side in [0,1]:
 for k in range(58):
  x=u(0,320)
  pine(1000-x if side else x,225+x*.09+u(-20,10),u(22,112)*(1-x/410),random.choice(['#246e81','#347e86','#257375']))
path('#247b78','M0 205Q142 218 388 313H0ZM1000 183Q916 242 755 256Q693 259 582 314H1000Z')
path('#75ac75','M590 310Q782 263 823 273Q923 285 1000 213V310Z')
for side in [0,1]:
 for k in range(26):
  x=u(-10,203)
  pine(1000-x if side else x,323+u(-13,15),u(70,235)*(1-x/310),random.choice(['#164e69','#195879','#1e667a']))
for x,y,h in [(37,265,231),(99,280,167),(148,297,138),(211,301,88),(968,276,243),(909,289,185),(841,282,110),(789,282,84),(757,290,58)]:
 pine(x,y,h,'#123f60')
path('#103954','M0 239Q169 259 331 315H0ZM1010 227Q921 240 719 311H1010Z')
for side in [0,1]:
 for _ in range(120):
  x=u(0,264);y=u(258+x*.19,316)
  if side:x=1000-x
  color=random.choice(['#36788b','#308279','#ffcc64','#ffebac','#579c91'])
  path(color,'M%d %dl%d -%d 3 6Z'%(x,y,u(-6,6),u(2,10)))
add('<rect y="20" width="1000" height="290" filter="url(#grain)" opacity=".115" style="mix-blend-mode:multiply"/></svg>')
