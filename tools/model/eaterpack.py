# cuts and packs the pictures of the Sun Eater (tools/model/eater.html, eaterbake.mjs)
import numpy as np, os; from PIL import Image, ImageFilter, ImageChops
os.chdir('/home/claude/eat'); A='/home/claude/galactic-horizons/assets/'
def line(a,r): al=a.split()[3]; d=al.filter(ImageFilter.MaxFilter(r)); o=Image.new('RGBA',a.size,(8,5,6,0)); o.putalpha(d); o.alpha_composite(a); return o
def glow(f,size):
    g=np.asarray(Image.open(f).convert('RGBA').resize(size,Image.LANCZOS)).astype(np.float32); m=g[...,:3].max(-1)*(g[...,3]/255); o=np.zeros_like(g); k=np.maximum(m,1)[...,None]; o[...,:3]=np.clip(g[...,:3]*255/k,0,255); o[...,3]=np.where(m>14,m,0); return Image.fromarray(o.astype(np.uint8))
def lit(b,g,blur):                                  # the light burned in, with a little halo
    B=np.asarray(b).astype(np.float32); a=np.asarray(g).astype(np.float32); h=np.asarray(g.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32); s=a[...,:3]*(a[...,3:]/255)+h[...,:3]*(h[...,3:]/255)*.7; B[...,:3]=np.clip(B[...,:3]+s*(B[...,3:]/255),0,255); return Image.fromarray(B.astype(np.uint8))
def wide(im):                                        # ships are 4 to 3
    w,h=im.size; W=max(w,round(h*4/3)); H=round(W*.75); o=Image.new('RGBA',(W,H),(0,0,0,0)); o.paste(im,((W-w)//2,(H-h)//2)); return o
def out(im,f,q=84): im.save(A+f,quality=q,method=6); print(f,im.size,os.path.getsize(A+f)//1024,'KB')
out(line(Image.open('e.png').convert('RGBA'),7).resize((1500,1500),Image.LANCZOS),'Eater3D.webp',82); out(glow('eg.png',(600,600)),'Eater3D_glow.webp',80)
for f,n,s in (('p','Anchor3D',(420,420)),('c','Core3D',(640,640)),('t','Tanker3D',(960,480))): b=line(Image.open(f+'.png').convert('RGBA'),5).resize(s,Image.LANCZOS); g=glow(f+'g.png',s); out(wide(lit(b,g,8)),n+'.webp',86); 
b=line(Image.open('p.png').convert('RGBA'),5).resize((420,420),Image.LANCZOS); out(wide(b),'AnchorDead3D.webp',84)
