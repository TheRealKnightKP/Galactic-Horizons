# Clothes, hair and skin of Galiant and Badger. Same cut of suit, the colours come from their ships
import numpy as np; from PIL import Image; s_=open('tex.py').read(); exec(compile(s_[:s_.index("def hair(")].replace("face('face_m',SK['m'],0); face('face_f',SK['f'],1)","").split("for k in 'mf'")[0],'tex','exec'))
a_=s_.index("    lip=(200,112,100)"); b_=s_.index("    Image.fromarray((np.round(im/6)*6)",a_); exec(compile((s_[s_.index("def face("):a_]+"    im=extra(im,X,Z,A,g,cl,sh)\n"+s_[b_:s_.index("face('face_m'")]).replace("def face(n,skin,fem)","def bare(n,skin,fem,extra)"),'bare','exec'))
GR=(60,64,76); DK=(38,40,50); BL=(56,76,164); LB=(140,186,250); WH=(228,230,236); TE=(206,206,204); MT=(132,138,152); OR=(222,120,52)
class T:
    def __init__(s,w,h,c,seed,fold=.20): s.w,s.h=w,h; s.U,s.V=np.meshgrid((np.arange(w)+.5)/w,(h-np.arange(h)-.5)/h); s.m=1+nz(h,w,[((max(1,h//5),max(1,w//14)),fold),((max(1,h//12),max(1,w//8)),fold*.6),((2,2),.05)],seed); s.im=np.zeros((h,w,3))+np.array(c); s.k=np.ones((h,w))
    def on(s,mask,c,k=1.): q=(np.clip(mask*1.,0,1)*k)[...,None]; s.im=s.im*(1-q)+np.array(c)*q
    def dark(s,mask,k): s.k*=1-np.clip(mask*1.,0,1)*k
    def line(s,d,c,w=1.): s.on(abs(d)<w,c)          # d in pixels
    def save(s,n,q=7): a=s.im*(s.m*s.k)[...,None]; Image.fromarray((np.round(a/q)*q).clip(0,255).astype('uint8')).save(O+n+'.png')
G=lambda x,s:np.exp(-(x/s)**2)
def torso(k):
    gal=k=='galiant'; t=T(256,192,BL if gal else GR,3 if gal else 9); Z=.83+t.V*.64; a=(t.U-.5)*2*np.pi; sx=np.sign(np.sin(a))*abs(np.sin(a))**.8; fr=np.cos(a)>0; X=sx*.165; A=abs(X); da=abs(np.abs(a)-np.pi/2); px=.0033
    side=da<.42-.10*np.cos((Z-1.12)*9); t.on(side,GR if gal else BL); e=abs(da-(.42-.10*np.cos((Z-1.12)*9))); t.on(e<.022,LB if gal else DK)
    if gal:
        y=1.372+.30*A; yk=Z>y; t.on(yk,GR); t.on(abs(Z-y)<.0045,LB)
        t.on(fr&(A<.0050)&(Z<1.46),DK); t.on(fr&(abs(A-.0085)<.0022),LB,.75)
        for i in range(3): c=1.180-i*.030; t.on(fr&(A>.018)&(A<.060)&(abs(Z-(c+(A-.018)*.45))<.0045),LB)
        t.on(~fr&(abs(A*1.0+abs(Z-1.09)*.62-.050)<.006),LB); t.on(~fr&(A+abs(Z-1.09)*.62<.022),LB,.8)
    else:
        c=.040+.055*np.clip((Z-1.05)/.4,0,1); up=Z>1.0; t.on((abs(A-c)<.0135)&up,WH); t.on((abs(abs(A-c)-.0150)<.0024)&up,DK)      # the two streaks, front and back
        v=(1.462-Z)*.52+.002; o=fr&(A<.060-v*1.0)&(Z>1.35); t.on(o,TE); t.on(fr&(abs(A-(.060-v))<.0042)&(Z>1.35),DK); t.on(fr&(Z<1.352)&(A<.0045),DK)
        t.on(fr&(abs(A-.030*np.clip((Z-1.372)/.08,0,1))<.0022)&(Z>1.378),MT); t.on(fr&(A<.0075)&(Z>1.362)&(Z<1.384),(170,176,188))
    t.dark(G(Z-1.02,.02),.30); t.dark(np.clip((.93-Z)/.10,0,1),.22); t.dark(G(da,.25)*(Z<1.40),.12); t.dark(G(Z-1.215,.018)*fr*(A<.12),.30); t.save('torso_'+k)
def arm(k):                                 # u: .5 is the outside. v: from the shoulder (1) to the cuff (0)
    gal=k=='galiant'; t=T(112,144,BL if gal else GR,5 if gal else 12); d=.53-t.V*.575; o=abs(t.U-.5); 
    if gal:
        t.on(o<.115,GR); t.on(abs(o-.125)<.016,LB); t.on((d>.235)&(d<.325)&(o>.06),GR); t.on(abs(abs(d-.28)-.047)<.004,LB); 
        for i in range(3): t.on((o<.09)&(abs(d-(.12+i*.020)-o*.10)<.0042),LB)
        t.on(d>.485,GR); t.on(abs(d-.485)<.005,LB)
        t.on((o<.075)&(abs(d-.075)<.021),WH); t.on((o<.055)&(abs(d-.075)<.015),BL); t.on((o<.02)&(abs(d-.075)<.008),WH)
    else:
        t.on(o<.085,WH); t.on(abs(o-.098)<.014,DK); t.on((o<.13)&(d<.06),BL); t.on(abs(d-.062)<.004,DK); t.on(d>.225,(78,83,98)); t.on(abs(d-.225)<.004,DK)
        t.on((abs(o-.24)<.08)&(abs(d-.11)<.022),WH); t.on((abs(o-.24)<.060)&(abs(d-.11)<.015),BL)
    t.dark(G(d-.28,.03),.16); t.dark(np.clip((.03-d)/.07,0,1),.25); t.save('arm_'+k)
def leg(k):                                 # u: .5 front, .75 outside, .25 inside
    gal=k=='galiant'; t=T(112,160,BL if gal else GR,7 if gal else 14,.24); Z=.26+t.V*.62; u=t.U; o=abs(u-.75); i_=np.minimum(abs(u-.25),1-abs(u-.25)); f=abs(u-.5)
    if gal: t.on(o<.085,GR); t.on(abs(o-.095)<.014,LB); t.on(i_<.11,GR); t.on((f<.12)&(abs(Z-.505)<.075),GR)
    else: t.on(o<.12,BL); t.on(o<.040,WH); t.on(abs(o-.055)<.013,DK); t.on(i_<.12,DK,.6); t.on((f<.12)&(abs(Z-.505)<.075),DK)
    t.on(abs(Z-.70-.05*(u-.5))<.006,DK,.8); t.dark(G(i_,.12),.18); t.dark(G(Z-.505,.02)*(abs(u-.5)>.3),.35); t.dark(np.clip((Z-.80)/.08,0,1),.2); t.save('leg_'+k)
def flat(n,w,h,c,seed,f,q=7,fold=.10): t=T(w,h,c,seed,fold); f(t,t.U*w,t.V*h) if f else 0; t.save(n,q)
def rim(t,x,y,c,k=.75): b=np.minimum(np.minimum(x,t.w-x),np.minimum(y,t.h-y)); t.on(b<1.1,c,k)
for k,A1,A2 in(('galiant',LB,BL),('badger',WH,BL)):
    gal=k=='galiant'; torso(k); arm(k); leg(k)
    def rig(t,x,y):                         # the plate on the chest, with the diamond off the ship
        c=abs(x-48); t.on(y<14,DK); rim(t,x,y,MT); t.on(abs(c-17+(y-24)*.25)<1.2,A1); d=c*.62+abs(y-27)
        t.on((d<13)&(c<17),A2); t.on(abs(d-13)<1.3,A1); t.on(d<5,A1); t.on((c>26)&(c<42)&(abs(y-31)<4),A1 if gal else OR); t.on((c>27)&(c<41)&(abs(y-31)<3),A2 if gal else DK); t.on((c>29)&(c<39)&(abs(y-31)<.8),A1); 
        for i in range(3): t.on((abs(c-(28+i*6))<1.6)&(abs(y-18)<2),(OR if i==0 else MT))
        t.dark(np.clip((8-y)/8,0,1),.3)
    flat('rig_'+k,96,48,(74,79,94) if gal else (52,56,68),21,rig,6,.06)
    def pad(t,x,y): rim(t,x,y,A1 if gal else DK,.9); t.on(abs(x-24-(y-24)*0)<(3 if gal else 6),A1); t.on(abs(abs(x-24)-(7 if gal else 9))<1,DK); t.dark(np.clip((12-y)/12,0,1),.25)
    flat('pad_'+k,48,48,(74,79,94) if gal else BL,22,pad,6,.06)
    def gear(t,x,y): rim(t,x%32,y%32,(96,102,118),.6); t.on((abs(y%32-22)<1.2)&(x%32>7)&(x%32<25),A1); t.on((abs(y%32-10)<4)&(abs(x%32-16)<8),DK)
    flat('gear_'+k,32,32,(58,62,74),23,gear,6,.06)
    def belt(t,x,y): t.on((y<1.2)|(y>t.h-1.2),(84,88,100)); t.on((x%16<2),DK); t.on(abs(x-64)<7,MT); t.on(abs(x-64)<4.5,DK); t.on(abs(x-64)<2,A1)
    flat('belt_'+k,128,14,DK,24,belt,6,.05)
    def glove(t,x,y): t.on(y>27,A2 if gal else GR); t.on(abs(y-27)<1,A1); t.on((y<18)&(y>14),(66,70,84))
    flat('glove_'+k,32,32,(46,48,58) if gal else (40,40,46),25,glove,6,.12)
    def boot(t,x,y): t.on(abs(y-40)<1.2,A1); t.on(y>41,(76,81,96) if gal else BL); [t.on(abs(y-h)<1.6,DK) for h in(10,20,30)]; [t.on((abs(y-h)<1.6)&(abs(x-24)<3),MT) for h in(10,20,30)]
    flat('boot_'+k,48,48,(54,57,68) if gal else (46,46,54),26,boot,6,.10)
flat('soleb',24,24,(34,35,42),27,lambda t,x,y:t.on(x%6<2,(70,72,82)),6); flat('wrap',24,24,(222,216,202),28,lambda t,x,y:t.dark(abs((y+x*.25)%6-1)<1,.28),6)
def scr(t,x,y): t.on((x>2)&(x<30)&(y>2)&(y<22),(18,40,74)); [t.on((abs(y-h)<.9)&(x>5)&(x<5+w),(120,220,255)) for h,w in((18,14),(14,20),(10,9))]; t.on((abs(x-24)+abs(y-9)<4),(255,190,90)); rim(t,x,y,MT)
flat('screen',32,24,DK,29,scr,5,.0)
flat('collar_galiant',64,16,GR,30,lambda t,x,y:t.on((y>12)|(abs(y-3)<.9),LB),6); flat('collar_badger',64,16,BL,31,lambda t,x,y:t.on(y>11.5,WH),6)
def hair(n,c,s,lo=.70,hi=1.14): m=1+nz(48,48,[((20,2),.42),((10,3),.30),((3,1),.16)],s); m*=np.linspace(hi,lo,48)[:,None]; save(n,c,m,5)
hair('hair_galiant',(52,55,72),2); hair('hair_badger',(46,42,46),6); hair('streak',(222,222,226),7,.80,1.06)
sk=dict(galiant=(222,176,142),badger=(196,142,102))
for k in sk: save('skin_'+k,sk[k],1+nz(32,32,[((8,8),.10),((1,1),.05)],8),6)
def fg(im,X,Z,A,g,cl,sh): sh(((A-37)**2/14**2+(Z-86)**2/5**2<1)*.8,.17,(120,84,112)); return im                                             # tired under the eyes: he is up all night in the simulator
def fb(im,X,Z,A,g,cl,sh):
    u=X; v=Z-79-.10*X; on=(abs(u)<17)&(abs(v)<5.2); im[on]=(226,196,160); im[on&(abs(u)<6)]=(240,216,186); im[on&(abs(abs(u)-6)<.8)]=(204,170,134); im[on&(abs(v)>4.2)]=(200,166,130)      # a plaster over the nose
    sc=(X>47)&(X<66)&(abs(Z-66-(X-56)*.9)<1.3); im[sc]=(228,170,140); sh((A>18)*(A<58)*g(Z-70,14),.10,(190,80,60)); return im                       # a scar on his left cheek
bare('bare_galiant',sk['galiant'],0,fg); bare('bare_badger',sk['badger'],0,fb)
for k in sk: Image.open(O+'bare_'+k+'.png').save(O+'face_'+k+'.png')
