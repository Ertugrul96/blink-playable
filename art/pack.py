"""Turns the Blender renders into one texture atlas, a few soft light textures and five room backdrops.

Every atlas frame is stored at PPU pixels per game unit, and its anchor is the Blender origin of the model.
"""
import colorsys, json, math, os, sys
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'out'); DST=sys.argv[1]
PPU=1.5; COS=math.cos(math.radians(12))
# name: (width in units, camera centre x, camera centre z)
S={'lamp':(300,0,.55),'eyeball':(120,0,0),'iris':(64,0,0),'plank':(960,0,-.08),'leg':(60,0,-.66),'post':(30,0,.7),'pane':(120,0,.62),'pane_red':(120,0,.62),
 'houseXS':(280,0,1.18),'houseS':(375,0,1.18),'houseL':(510,0,1.18),'ribbon':(104,0,1.62),'flag':(90,.28,.55),'boost':(160,0,-.2),'slow':(160,0,-.2),'bumper':(90,.05,.4),
 'arena':(740,0,0),'cat':(210,0,.86),'tail':(150,-.45,.5),'cateye':(36,0,0),'toys':(270,.2,.55),'window':(260,0,-.05),'window_night':(260,0,-.05),'owl':(190,0,-.04),
 'btn_red':(400,0,-.03),'btn_cream':(400,0,-.03),'star':(90,0,0),'cup':(170,0,.52),'portal_in':(90,0,0),'portal_out':(90,0,0),'sign':(250,0,0)}
for i in range(6): S[f'lid{i}']=(130,0,0)
for i in range(36): S[f'marble{i:02d}']=(80,0,0)
for k in ('sound','mute','map','close','next'): S['icon_'+k]=(96,0,0)
for k in ('open','done','locked'): S['tile_'+k]=(96,0,0)
for k in ('empty','good','miss'): S['pip_'+k]=(44,0,0)
FEATHER={'window':26,'window_night':0,'owl':16,'cat':22,'toys':22}

def feather(a,units):
    w,h=a.size; r=units*PPU; m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rectangle([r,r,w-r,h-r],fill=255); m=m.filter(ImageFilter.GaussianBlur(r*.42))
    n=np.asarray(a).copy(); n[...,3]=(n[...,3].astype(float)*np.asarray(m)/255).astype('uint8'); return Image.fromarray(n)
def hue(a,shift,sat=1,val=1):
    n=np.asarray(a.convert('RGBA')).copy(); h=np.asarray(Image.fromarray(n[...,:3]).convert('HSV')).astype(float)
    h[...,0]=(h[...,0]+shift*255)%256; h[...,1]=np.clip(h[...,1]*sat,0,255); h[...,2]=np.clip(h[...,2]*val,0,255)
    n[...,:3]=np.asarray(Image.fromarray(h.astype('uint8'),'HSV').convert('RGB')); return Image.fromarray(n)

items={}
for name,(w,cx,cz) in S.items():
    a=Image.open(f'{OUT}/{name}.png').convert('RGBA'); k=w*PPU/a.width; a=a.resize((round(a.width*k),round(a.height*k)),Image.LANCZOS)
    if FEATHER.get(name): a=feather(a,FEATHER[name])
    if name=='pane_red': a=hue(a,0,1.5,.92)
    items[name]=(a,.5-cx*100/w,.5+cz*COS*100/(a.height/PPU))
for i in range(36):
    a,x,y=items[f'marble{i:02d}']; items[f'blue{i:02d}']=(hue(a,.6,.95,.95),x,y)
def soft(w,h,f):
    yy,xx=np.mgrid[0:h,0:w]; v=np.clip(f((xx+.5)/w*2-1,(yy+.5)/h*2-1),0,1); n=np.full((h,w,4),255,'uint8'); n[...,3]=(v*255).astype('uint8'); return Image.fromarray(n)
items['glow']=(soft(192,192,lambda x,y:np.clip(1-np.hypot(x,y),0,1)**2),.5,.5)
items['shadow']=(soft(192,192,lambda x,y:np.clip(1-np.hypot(x,y),0,1)**1.3),.5,.5)
items['ring']=(soft(256,256,lambda x,y:np.exp(-((np.hypot(x,y)-.8)/.07)**2)),.5,.5)
items['beam']=(soft(256,512,lambda x,y:np.clip((.28+.36*(y+1))*1.0-np.abs(x)+.10,0,.24)/.24*np.clip(1-(y+1)/2,0,1)**.75*np.clip((y+1)*14,0,1)),.5,0)

def vortex(dark,mid,hot):
    # Log-spiral arms with a bit of turbulence, dark in the middle like a hole.
    n=300; yy,xx=np.mgrid[0:n,0:n]; x=(xx+.5)/n*2-1; y=(yy+.5)/n*2-1; r=np.hypot(x,y); a=np.arctan2(y,x); l=np.log(r+.06)
    arms=.5+.5*np.sin(3*a+7.5*l+.7*np.sin(5*a-4*l)); fine=.5+.5*np.sin(7*a+15*l+1.2*np.sin(2*a+6*l)); v=arms**1.7*.75+fine**3*.35; v*=np.clip(r*1.5,0,1)**.8; v=np.clip(v+np.clip(r-.72,0,1)*1.6,0,1.25)
    d,m,h=(np.array(c,float) for c in (dark,mid,hot)); t=v[...,None]; c=np.where(t<.55,d+(m-d)*(t/.55),m+(h-m)*np.clip((t-.55)/.6,0,1)); al=np.clip((1-r)/.05,0,1)
    return Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype('uint8')).resize((150,150),Image.LANCZOS)
items['vortex_in']=(vortex((22,6,58),(122,60,235),(236,214,255)),.5,.5)
items['vortex_out']=(vortex((66,18,8),(240,120,24),(255,242,190)),.5,.5)
W=2048; PAD=3; frames={}; x=y=PAD; row=0; place=[]
for name,(a,ax,ay) in sorted(items.items(),key=lambda i:-i[1][0].height):
    if x+a.width+PAD>W: x=PAD; y+=row+PAD; row=0
    place.append((a,x,y)); frames[name]=[x,y,a.width,a.height,round(ax,4),round(ay,4)]; x+=a.width+PAD; row=max(row,a.height)
H=y+row+PAD; print('atlas',W,H); assert H<=4096
sheet=Image.new('RGBA',(W,H),(0,0,0,0))
for a,x,y in place: sheet.paste(a,(x,y))
sheet.save(f'{DST}/atlas.webp',quality=84,alpha_quality=88,method=6)
json.dump({'ppu':PPU,'frames':frames},open(f'{DST}/atlas.json','w'),separators=(',',':'))
# Backdrops: one render, five wallpapers. Only the wall above the panelling changes colour.
room=Image.open(f'{OUT}/room.png').convert('RGB'); w,h=room.size
# Grade: deeper shadows, and light that falls off towards the ceiling, the sides and the front.
yy,xx=np.mgrid[0:h,0:w]; u=(xx/w-.5)*2304/620; v=(yy/h*1760-880)/1000
fall=np.clip(1.02-.30*np.clip(np.abs(u)-.15,0,1.6)**1.6-.30*np.clip(np.abs(v)-.25,0,1)**1.2,.42,1.05)
n=np.asarray(room).astype(float)/255; n=(n**1.32)*fall[...,None]
# The panelling sits right behind the rail, so it steps back in value and colour.
y0=int(h*(1310-140)/1760); g=n[y0:].mean(axis=2,keepdims=True); n[y0:]=(n[y0:]*.80+g*.20)*np.array([.70,.70,.82]); room=Image.fromarray((np.clip(n,0,1)*255).astype('uint8')); line=int(h*(1310-133)/1760)
for i,(s,sa,v) in enumerate(((.035,1.12,1),(.40,.75,.8),(.95,.95,.95),(.50,.8,.82),(.66,.62,.8))):
    r=room.copy(); r.paste(hue(room.crop((0,0,w,line)),s,sa,v).convert('RGB'),(0,0)); r.save(f'{DST}/room{i}.webp',quality=74,method=6)
for f in sorted(os.listdir(DST)): print(f,os.path.getsize(f'{DST}/{f}')//1024,'kB')
