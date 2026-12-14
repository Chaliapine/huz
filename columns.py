"""Find indented starts in the two-column text of the 1996 and 2017 editions."""
from collections import Counter
import json,re

def indented(files,cache,k,start,end):
    dest=cache/(k+'-columns.json')
    if not dest.exists():
        import fitz
        doc=fitz.open(files/(k+'.pdf'))
        items=[]
        for p in range(start,end+1):
            if k=='ba' and p in (83,84,543,544):continue
            if k=='sm' and p>125: break
            page=doc[p-1]
            mid=page.rect.width/2
            lines=[(l['bbox'][0],l['bbox'][1],''.join(s['text'] for s in l['spans']).strip())
                   for b in page.get_text('dict',flags=0)['blocks'] for l in b['lines']]
            gap=16 if k=='ba' else 11
            # Find both peaks (column edge, first-line indent).
            col=[]
            for side in [0,1]:
                sample=[(x,y,t) for x,y,t in lines if mid*side<=x<mid*(side+0.46) and t]
                counts=Counter(round(x) for x,y,t in sample)
                def score(x):
                    a,b=(sum(counts[x+d+i] for i in range(-2,3)) for d in (0,gap))
                    return a+b+min(a,b)
                if counts: col.append(max(counts,key=score)+gap)
            entry=None
            for x,y,t in lines:
                if any(abs(x-i)<=4 for i in col):
                    if entry:items.append((p,entry))
                    entry=t
                elif entry and len(entry)<250:
                    entry=entry+'\n'+t
            if entry:items.append((p,entry))
        dest.write_text(json.dumps(items,ensure_ascii=False))
    for p,s in json.loads(dest.read_text()):
        line=re.sub(r'(?<=\w)[\xad-] *\n(?=\w)','',s).replace('\n',' ')
        yield p,line
