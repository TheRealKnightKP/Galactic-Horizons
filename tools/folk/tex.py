# small textures, painted pixel by pixel. No filtering on them later
import numpy as np; from PIL import Image; O='/home/claude/folk/t/'; import os; os.makedirs(O,exist_ok=True)
def nz(h,w,s,seed):
    r=np.random.RandomState(seed); a=np.zeros((h,w))
    for k,g in s: u=np.tile((r.rand(max(2,h//k[0]),max(2,w//k[1]))*255).astype('uint8'),(3,3)); q=Image.fromarray(u).resize((w*3,h*3),Image.BICUBIC); a+=np.asarray(q)[h:2*h,w:2*w]/255.*g
    return a-a.mean()
def save(n,c,m,q=9):
    a=np.clip(np.array(c)[None,None]*m[...,None],0,255); a=(np.round(a/q)*q).clip(0,255); Image.fromarray(a.astype('uint8')).save(O+n+'.png')
def cloth(n,c,seed,h=56,w=48,fold=.34,ends=.22):
    m=1+nz(h,w,[((11,3),fold),((4,6),fold*.7),((1,1),.09)],seed); v=np.linspace(0,1,h)[:,None]; m=m*(1-ends*np.exp(-v*9)-ends*np.exp(-(1-v)*11)); save(n,c,m)
SK=dict(m=(214,164,126),f=(224,176,142))
def face(n,skin,fem):
    W,H=200,128; m=1+nz(H,W,[((12,12),.07),((3,3),.035)],5); im=np.array(skin)[None,None]*m[...,None]; TH=(np.arange(W)+.5)/W*360-180; Z=(H-np.arange(H)-.5)/H*.245
    T,ZZ=np.meshgrid(TH,Z); A=abs(T)
    def sh(mask,k,c=(150,84,60)): 
        k=(np.clip(mask,0,1)*k)[...,None]; im[:]=im*(1-k)+np.array(c)[None,None]*k
    g=lambda x,s:np.exp(-(x/s)**2)
    sh(1-np.clip((ZZ-.0)/.026,0,1),.55); sh(np.clip((A-52)/40,0,1),.26); sh(g(A-24,13)*g(ZZ-.128,.010),.42); sh(g(A-13,5)*g(ZZ-.115,.02),.28)       # under the jaw, sides, sockets, beside the nose
    sh(g(A,9)*g(ZZ-.0705,.0035),.45); sh(g(A-7,3)*g(ZZ-.0735,.0025),.6,(96,48,38)); sh(g(A,14)*g(ZZ-.041,.003),.25); sh(g(A-34,14)*g(ZZ-.075,.016),.10,(214,96,76))
    lip=(196,112,98) if fem else (168,104,82); mw=17 if fem else 19
    sh((A<mw)*g(ZZ-.0525,.0035+.0),.75,lip); sh((A<mw+1)*(abs(ZZ-.0552+.0000026*A*A)<.0011),.9,(92,44,38)); sh((A<8)*g(ZZ-.0475,.002),.35,(236,176,150))
    # eyes. a: from the nose outwards, 0..1
    x=(A-12)/(29 if fem else 27); ex=np.clip(x,0,1); inn=(x>0)&(x<1); up=.1165+(.0150 if fem else .0108)*np.sin(np.pi*ex**.85)**.7+.0022*ex; lo=.1140-(.0098 if fem else .0072)*np.sin(np.pi*ex**1.1)**.8+.0012*ex; e=inn&(ZZ<up)&(ZZ>lo)
    im[e]=(226,224,222); im[e&(ZZ>up-.0032)]=(158,154,164); r=np.hypot((A-25.6)/(9.2 if fem else 8.4),(ZZ-.1168)/(.0142 if fem else .0110)); ir=e&(r<1); im[ir]=(74,56,46); im[ir&(ZZ<.1145)]=(122,92,70); im[e&(r<.5)]=(20,16,20); im[ir&(r>.82)]=(34,26,28)
    hl=e&(abs(T-(-22.5))<1.9)&(abs(ZZ-.1222)<.0024)|e&(abs(T-28.5)<1.9)&(abs(ZZ-.1222)<.0024); im[hl]=(250,250,250)
    ls=(x>-.05)&(x<(1.10 if fem else 1.04))&(ZZ>=up-.0004)&(ZZ<up+(.0036 if fem else .0026)); im[ls]=(30,20,22); im[(x>.30)&(x<.98)&(ZZ<=lo)&(ZZ>lo-.0014)]=(122,74,62); sh(inn*(abs(ZZ-up-.0068)<.0011),.5,(120,66,52))
    bx=(A-9.5)/31; by=(.1435 if fem else .1390)+(.0050 if fem else .0045)*np.clip(bx,0,1)**.8-.007*np.clip(bx-.65,0,1); bt=(.0019 if fem else .0032)*(1-.55*np.clip(bx,0,1)); im[(bx>0)&(bx<1)&(abs(ZZ-by)<bt)]=(58,40,34)
    Image.fromarray((np.round(im/6)*6).clip(0,255).astype('uint8')).save(O+n+'.png')
face('face_m',SK['m'],0); face('face_f',SK['f'],1)
for k in 'mf': save('skin_'+k,SK[k],1+nz(32,32,[((8,8),.10),((1,1),.05)],8),6)
cloth('shirt',(176,176,186),3); cloth('pants',(92,98,116),6,fold=.42); cloth('sole',(196,194,190),7,24,24,.1); cloth('shoe',(66,68,78),9,32,32,.2)
def hair(n,c,s): m=1+nz(48,48,[((20,2),.5),((10,3),.35),((3,1),.2)],s); m*=np.linspace(1.12,.72,48)[:,None]; save(n,c,m,5)
hair('hair_m',(66,54,48),2); hair('hair_f',(80,60,50),4)
