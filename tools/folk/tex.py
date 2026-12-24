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
def face(n,skin,fem):                      # painted straight from the front, in mm: x from the middle, z from the chin
    W,H=256,208; m=1+nz(H,W,[((14,14),.05),((3,3),.025)],5); im=np.array(skin)[None,None]*m[...,None]; X,Z=np.meshgrid((np.arange(W)+.5)/W*280-140,(H-np.arange(H)-.5)/H*224); A=abs(X); g=lambda x,s:np.exp(-(x/s)**2); cl=lambda v:np.clip(v,0,1)
    def sh(mask,k,c=(150,86,62)): k=(cl(mask)*k)[...,None]; im[:]=im*(1-k)+np.array(c)[None,None]*k
    sh(cl((9-Z)/7)*cl((66-A)/16),.40); sh(cl((A-62)/34)*cl((120-Z)/60),.20)                                             # under the jaw, the side of the face
    sh(cl((Z-(20+.62*A))/-10)*cl((A-24)/14)*cl((104-A)/30),.24)                                                              # below the cheekbone
    sh(g(A-19,6)*g(Z-112,9),.34); sh(g(A-36,17)*g(Z-117,3.6),.22); sh(g(A-9,3)*g(Z-84,16),.16)                       # the eye sockets, beside the nose
    sh((A<10)*g(Z-55.5,2.6),.50); sh(g(A-6,2.2)*g(Z-57,1.4),.65,(88,46,38)); sh(g(A-10.5,2)*g(Z-62,3.5),.28); sh(g(A,4)*g(Z-64,3),.35,(248,214,182)); sh(g(A,3)*g(Z-90,16),.20,(248,214,182))
    lip=(200,112,100) if fem else (176,108,86); mw=14 if fem else 17
    sh(g(A,12)*g(Z-26,2.2),.24); sh((A<mw)*(Z<=36.5)*(Z>36.5-(5.2 if fem else 4)*np.sqrt(cl(1-(A/mw)**2))),.62,lip); sh((A<mw)*(Z>36.5)*(Z<36.5+(3.6 if fem else 2.4)*cl(1-(A/mw)**1.6)),.72,tuple(v*.86 for v in lip)); im[(A<mw+1)&(abs(Z-36.6+.006*A)<.62)]=(96,46,40)
    # the eye. e: 0 at the nose, 1 outside
    x0,x1=(20,55) if fem else (21.5,54.5); e=(A-x0)/(x1-x0); c=cl(e); on=(e>0)&(e<1); zc=99.5 if not fem else 100.
    up=zc+3.2*c+(13.5 if fem else 9.8)*np.sin(np.pi*c**.80)**.62; lo=zc+2.6*c-(10.5 if fem else 8.2)*np.sin(np.pi*c**1.15)**.70; E=on&(Z<up)&(Z>lo); cx=37 if fem else 37.5
    im[E]=(232,230,230); im[E&(Z>up-3.4)]=(168,164,178); r=np.hypot((A-cx)/(9.4 if fem else 8.4),(Z-101.5)/(13. if fem else 10.8)); I=E&(r<1); im[I]=(66,50,44); im[I&(Z<98)]=(116,88,70); im[I&(Z<94)]=(146,112,88); im[I&(r>.80)]=(30,24,28); im[E&(np.hypot((A-cx)/4.2,(Z-101.5)/5.6)<1)]=(14,12,16)
    im[I&(abs(X-(np.where(X<0,-cx,cx)-3.4))<2.3)&(abs(Z-106.5)<2.6)]=(255,255,255)
    im[(e>-.05)&(e<(1.10 if fem else 1.05))&(Z>=up-.6)&(Z<up+(3.6 if fem else 2.8)*cl(.45+c))]=(28,20,22); im[(e>.93)&(e<(1.16 if fem else 1.08))&(Z>zc+1)&(Z<zc+(9 if fem else 6))&(Z<up+4)]=(28,20,22); im[(e>.38)&(e<.97)&(Z<=lo+.2)&(Z>lo-1.4)]=(112,66,56); sh(((e>.08)&(e<.95))*(abs(Z-up-5.6)<.7),.45,(124,68,54))
    b=(A-(19 if fem else 17))/(38 if fem else 42); q=cl(b); bz=(124.5 if fem else 119.5)+(7 if fem else 9)*q**.8-(9 if fem else 6)*cl(q-.62); im[(b>0)&(b<1)&(abs(Z-bz)<(1.5 if fem else 2.9)*(1-.62*q)+.2)]=(48,34,30)
    Image.fromarray((np.round(im/6)*6).clip(0,255).astype('uint8')).save(O+n+'.png')
face('face_m',SK['m'],0); face('face_f',SK['f'],1)
for k in 'mf': save('skin_'+k,SK[k],1+nz(32,32,[((8,8),.10),((1,1),.05)],8),6)
cloth('shirt',(176,176,186),3); cloth('pants',(92,98,116),6,fold=.42); cloth('sole',(196,194,190),7,24,24,.1); cloth('shoe',(66,68,78),9,32,32,.2)
def hair(n,c,s): m=1+nz(48,48,[((20,2),.5),((10,3),.35),((3,1),.2)],s); m*=np.linspace(1.12,.72,48)[:,None]; save(n,c,m,5)
hair('hair_m',(66,54,48),2); hair('hair_f',(80,60,50),4)
