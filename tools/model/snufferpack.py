import numpy as np, os; from PIL import Image, ImageFilter
os.chdir('/home/claude/snf'); A='/home/claude/galactic-horizons/assets/'
def line(a,r):                                  # a dark line round everything, like the other ships
    al=a.split()[3]; d=al.filter(ImageFilter.MaxFilter(r)); o=Image.new('RGBA',a.size,(8,5,6,0)); o.putalpha(d); o.alpha_composite(a); return o
def glow(f,size):                               # light only: how bright it is becomes how solid it is
    g=np.asarray(Image.open(f).convert('RGBA').resize(size,Image.LANCZOS)).astype(np.float32); m=g[...,:3].max(-1)*(g[...,3]/255); o=np.zeros_like(g); k=np.maximum(m,1)[...,None]; o[...,:3]=np.clip(g[...,:3]*255/k,0,255); o[...,3]=np.where(m>14,m,0); return Image.fromarray(o.astype(np.uint8))
n=900; W=Image.new('RGBA',(n*5,n)); G=Image.new('RGBA',(n*5//2,n//2))
for i in range(5): W.paste(line(Image.open(f'h{i}.png').convert('RGBA'),7).resize((n,n),Image.LANCZOS),(n*i,0)); G.paste(glow(f'g{i}.png',(n//2,n//2)),(n//2*i,0))
W.save(A+'Snuffer3D.webp',quality=84,method=6); G.save(A+'Snuffer3D_glow.webp',quality=80,method=6)
P=Image.new('RGBA',(400*2+200,400)); P.paste(line(Image.open('v.png').convert('RGBA'),7).resize((400,400),Image.LANCZOS),(0,0)); P.paste(line(Image.open('f.png').convert('RGBA'),7).resize((400,300),Image.LANCZOS),(400,50)); P.paste(glow('vg.png',(200,200)),(800,0)); P.save(A+'SnufferTail3D.webp',quality=84,method=6)
line(Image.open('l.png').convert('RGBA'),7).resize((512,512),Image.LANCZOS).save(A+'Lamp3D.webp',quality=86,method=6)
# the dead sun: a black crust with cracks. cold = what is left, hot = when the light comes back
from scipy.spatial import cKDTree; from scipy.ndimage import gaussian_filter as gf, zoom
N=1024; r=np.random.default_rng(4); y,x=np.mgrid[0:N,0:N]; u=(x-N/2)/(N*.44); v=(y-N/2)/(N*.44); R=np.hypot(u,v); z=np.sqrt(np.clip(1-R*R,0,1)); P3=np.stack([u,v,z],-1)
def nz(s,sc): q=r.standard_normal((N//sc+3,N//sc+3)); return zoom(q,sc,order=3)[:N,:N]*s
wob=np.stack([gf(nz(1,32),4),gf(nz(1,32),4),gf(nz(1,32),4)],-1)*.055
def cell(n,k):
    c=r.standard_normal((n,3)); c/=np.linalg.norm(c,axis=1)[:,None]; d,i=cKDTree(c).query((P3+wob*k).reshape(-1,3),k=2); return (d[:,1]-d[:,0]).reshape(N,N),i[:,0].reshape(N,N)
a,ia=cell(110,1); b,ib=cell(900,.7); crack=np.clip(1-a/.030,0,1)**1.4+.45*np.clip(1-b/.012,0,1)**1.5; patch=np.clip(gf(nz(1,128),20)*1.5+.35,0,1); shade=r.random(110)[ia]*.35+r.random(900)[ib]*.18+gf(nz(.06,16),2)
lim=z**.55; mask=np.clip((1-R)*N*.44/1.5,0,1); base=(18+34*shade)*(.35+.65*lim); hot=crack*patch
def save(f,glowk,warm,corona):
    g=hot*glowk; wide=gf(g,7)*1.6; rgb=np.stack([base*1.15+255*g+190*wide+warm*230,base*.95+105*g**1.3+60*wide+warm*150,base*.95+25*g**1.8+14*wide+warm*70],-1); rim=np.clip((R-.86)/.14,0,1)**2*(.25+warm); rgb[...,0]+=150*rim; rgb[...,1]+=48*rim; rgb[...,2]+=14*rim
    o=np.zeros((N,N,4),np.float32); o[...,:3]=np.clip(rgb,0,255); o[...,3]=mask*255; Image.fromarray(o.astype(np.uint8)).save(A+f,quality=82,method=6)
save('DeadSun.webp',.75,0,0)
gr=gf(nz(1,16),2.2); gr/=gr.std(); big=gf(nz(1,64),9); big/=big.std(); q=np.clip(.62+.13*gr+.16*big-.55*np.clip(-big-1.1,0,1)+.35*crack,0,1.15)*(.62+.38*lim)
ramp=np.array([[70,14,4],[196,60,8],[255,140,24],[255,206,92],[255,246,214]],np.float32); t=np.clip(q,0,1)*4; k=np.minimum(t.astype(int),3); w=(t-k)[...,None]; rgb=ramp[k]*(1-w)+ramp[k+1]*w; o=np.zeros((N,N,4),np.float32); o[...,:3]=np.clip(rgb,0,255); o[...,3]=mask*255; Image.fromarray(o.astype(np.uint8)).save(A+'LiveSun.webp',quality=84,method=6)
for f in ['Snuffer3D','Snuffer3D_glow','SnufferTail3D','Lamp3D','DeadSun','LiveSun']: print(f,os.path.getsize(A+f+'.webp')//1024,'KB')
S=Image.new('RGB',(2400,1500),(10,10,16)); w=Image.open(A+'Snuffer3D.webp'); g=Image.open(A+'Snuffer3D_glow.webp')
for i,k in enumerate([0,2,4]): t=w.crop((n*k,0,n*k+n,n)).resize((700,700)); S.paste(t,(i*720,0),t); q=g.crop((n//2*k,0,n//2*k+n//2,n//2)).resize((700,700)); (S.paste(q,(i*720,0),q) if i else None)
for i,f in enumerate(['DeadSun','LiveSun','Lamp3D']): t=Image.open(A+f+'.webp').resize((700,700)); S.paste(t,(i*720,740),t)
S.save('see.png')
