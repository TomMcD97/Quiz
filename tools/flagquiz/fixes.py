# 1 Jan 2027: flags redrawn after the main build. Germany, Austria and Costa Rica without the government badge, Syria (2025) and
# Kyrgyzstan (Dec 2023) brought up to date, Spain's red corrected, and the pale line down the right-hand edge trimmed off the rest.
# Needs emb/ (render.py's pictures) and plain/ (the same without worldflags' `emblem` option) beside it. Run after build.py.
import sys,json,math,re,os
sys.path.insert(0,'/home/claude/quiz/tools/flagquiz'); import pool
import numpy as np
from PIL import Image,ImageDraw
D='/home/claude/flagfix/'; FQ='/home/claude/quiz/fq/'; OUT=D+'out/'; os.makedirs(OUT,exist_ok=True)
src=open('/home/claude/quiz/tools/flagquiz/build.py').read(); ns={}; exec('import json,math,hashlib,colorsys\nimport numpy as np\nfrom PIL import Image\n'+src[src.index('def main_colours'):src.index("data = {'names'")],ns)
def trim(im): # the drawing tool leaves a pale half-pixel down the right-hand side
    a=np.asarray(im.convert('RGBA')).astype(int); 
    return im.crop((0,0,im.width-1,im.height)) if np.abs(a[:,-1]-a[:,-4]).mean()>3 or a[:,-1,3].min()<250 else im
S=8
def star(d,cx,cy,r,col): d.polygon([(S*(cx+(r if k%2==0 else r*.382)*math.sin(math.pi*k/5)),S*(cy-(r if k%2==0 else r*.382)*math.cos(math.pi*k/5))) for k in range(10)],fill=col)
def done(im,w,h): return im.resize((w,h),Image.LANCZOS).convert('RGBA')
def costa():
    a=np.asarray(Image.open(D+'emb/CR.png').convert('RGB')); w,h=400,240; im=Image.new('RGB',(w,h),'white'); d=ImageDraw.Draw(im); blue=tuple(int(x) for x in a[15,350]); red=tuple(int(x) for x in a[120,350]); d.rectangle((0,0,w,39),fill=blue); d.rectangle((0,200,w,240),fill=blue); d.rectangle((0,80,w,159),fill=red); return im.convert('RGBA')
def syria():
    w,h=360,240; im=Image.new('RGB',(w*S,h*S),'white'); d=ImageDraw.Draw(im); d.rectangle((0,0,w*S,80*S-1),fill=(0,122,61)); d.rectangle((0,160*S,w*S,h*S),fill=(0,0,0)); [star(d,x,122,27,(206,17,38)) for x in (90,180,270)]; return done(im,w,h)
def kyrgyz():
    a=np.asarray(Image.open(D+'emb/KG.png').convert('RGB')); red=tuple(int(x) for x in a[10,10]); gold=(255,217,0); w,h=400,240; im=Image.new('RGB',(w*S,h*S),red); d=ImageDraw.Draw(im); cx,cy,R=w/2*S,h/2*S,72*S
    for k in range(40): # forty straight rays, standing just clear of the disc
        t=2*math.pi*k/40; p=lambda r,da: (cx+r*math.sin(t+da),cy-r*math.cos(t+da)); d.polygon([p(R,0),p(R*.80,.058),p(R*.685,0),p(R*.80,-.058)],fill=gold)
    c=lambda r,col: d.ellipse((cx-r,cy-r,cx+r,cy+r),fill=col); c(R*.655,gold); c(R*.50,red)
    m=Image.new('L',im.size,0); ImageDraw.Draw(m).ellipse((cx-R*.52,cy-R*.52,cx+R*.52,cy+R*.52),fill=255); b=Image.new('L',im.size,0); bd=ImageDraw.Draw(b) # the top of a yurt: two sets of four beams that cross
    for sgn in (1,-1):
        for k in range(4):
            o=(k-1.5)*R*.155; pts=[]
            for j in range(-30,31): u=j/30*R*.56; v=o*(1-.55*(u/(R*.56))**2)+0; ang=sgn*math.pi/4; pts.append((cx+u*math.cos(ang)-v*math.sin(ang),cy+u*math.sin(ang)+v*math.cos(ang)))
            bd.line(pts,fill=255,width=int(R*.062),joint='curve')
    b=Image.fromarray(np.minimum(np.asarray(b),np.asarray(m))); im.paste(gold,(0,0),b); return done(im,w,h)
def spain():
    im=trim(Image.open(D+'emb/ES.png')).convert('RGB'); a=np.asarray(im).astype(float).copy(); old=a[10,20].copy(); new=np.array([173,21,25.0]); print('Spanish red was',old); 
    for y in list(range(0,62))+list(range(178,240)):
        t=np.clip(1-np.abs(a[y]-old).sum(-1)/(np.abs(np.array([254,206,0.0])-old).sum()),0,1)[:,None]; a[y]=a[y]+t*(new-old)
    return Image.fromarray(np.clip(a,0,255).astype('uint8')).convert('RGBA')
NEW={'DE':lambda:trim(Image.open(D+'plain/DE.png').convert('RGBA')),'AT':lambda:trim(Image.open(D+'plain/AT.png').convert('RGBA')),'CR':costa,'SY':syria,'KG':kyrgyz,'ES':spain}
J=json.load(open(FQ+'fq.json')); rep=[]
real={c:(NEW[c]() if c in NEW else trim(Image.open(D+'emb/'+c+'.png').convert('RGBA'))) for c in J['flag']}
def fakes(c,im):
    a=np.asarray(im).astype(np.float32); cols=ns['main_colours'](a); remap,hw,diff=ns['remap'],ns['hue_wrong'],ns['diff']; cand=[('mirror',im.transpose(Image.FLIP_LEFT_RIGHT)),('flip',im.transpose(Image.FLIP_TOP_BOTTOM))]
    if len(cols)>=2: sw=list(cols); sw[0],sw[1]=cols[1],cols[0]; cand.append(('swap01',remap(im,cols,sw)))
    if len(cols)>=3:
        sw=list(cols); sw[1],sw[2]=cols[2],cols[1]; cand.append(('swap12',remap(im,cols,sw))); sw=list(cols); sw[0],sw[2]=cols[2],cols[0]; cand.append(('swap02',remap(im,cols,sw)))
    sat=sorted(range(len(cols)),key=lambda i:-(max(cols[i])-min(cols[i])))
    for j,i in enumerate(sat[:2]): nc=list(cols); nc[i]=hw(cols[i],[x for k,x in enumerate(cols) if k!=i]); cand.append((f'hue{j}',remap(im,cols,nc)))
    geo=[x for x in cand if x[0] in('mirror','flip') and diff(x[1],im)>12]; colr=[x for x in cand if x[0] not in('mirror','flip') and diff(x[1],im)>8]; got=[]
    for n,f in geo[:1]+colr:
        if all(diff(f,g)>8 for _,g in got): got.append((n,f))
        if len(got)==3: break
    for n,f in geo[1:]:
        if len(got)<3 and all(diff(f,g)>8 for _,g in got): got.append((n,f))
    return got
for c,im in real.items(): im.save(OUT+J['flag'][c]+'.webp','WEBP',quality=90,method=6)
for c,hs in J['fake'].items():
    got=fakes(c,real[c]); note=[]
    for h,(n,f) in zip(hs,got):
        old=Image.open(FQ+h+'.webp').convert('RGB'); m=f.convert('RGB'); k=min(old.width,m.width); d=np.abs(np.asarray(old.crop((0,0,k,240))).astype(int)-np.asarray(m.crop((0,0,k,240))).astype(int)).mean(); note.append((n,round(float(d),1)))
        if c in NEW or d<8: f.save(OUT+h+'.webp','WEBP',quality=90,method=6)
        else: rep.append((c,h,n,round(float(d),1))) # not the same doctored flag as before (one was changed by hand): keep it, just trim it
    if c in NEW or len(got)!=3: print(c,note)
for c,h,n,d in rep: trim(Image.open(FQ+h+'.webp').convert('RGBA')).save(OUT+h+'.webp','WEBP',quality=92,method=6)
print('kept as they were:',rep); print('files',len(os.listdir(OUT)),'of',len([f for f in os.listdir(FQ) if f.endswith('.webp')]),'| not rebuilt:',sorted(set(f for f in os.listdir(FQ) if f.endswith('.webp'))-set(os.listdir(OUT))))
bad=[h for h in os.listdir(OUT) if (lambda a:np.abs(a[:,-1]-a[:,-4]).mean()>25)(np.asarray(Image.open(OUT+h).convert('RGBA')).astype(int))]; print('pale edge left on:',len(bad),[ [c for c,h2 in J['flag'].items() if h2+'.webp'==b] for b in bad][:12])
W=330; cs=['DE','AT','ES','CR','SY','KG']; o=Image.new('RGB',(4*W,len(cs)*240),(24,22,22))
for r,c in enumerate(cs):
    for k,h in enumerate([J['flag'][c]]+J['fake'].get(c,[])): m=Image.open(OUT+h+'.webp').convert('RGBA'); m.thumbnail((300,210)); o.paste(m,(k*W+15,r*240+15),m)
o.save(D+'new.png')
