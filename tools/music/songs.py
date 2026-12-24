# songs.py <name> [stem...] : a song of its own for the missions that did not have one (V1.37). Same instruments, tempo rule and five loops as comp.py (calm, fight, heavy, boss on top of heavy, last)
#   tide     Red Tide       a factory: four on the floor, and the machines play the tune
#   reef     Glass Reef     glass bells, and the only bright one
#   sky      Low Sky        everything in three: a storm on horseback
#   hall     The Long Hall  a clock, a door, and a riff that counts to three while the drums count to four
#   lantern  Lantern        people to save: strings that never stop running
#   call     Last Call      his beacon is the rhythm. Badger's half of the tune, and nobody asks first
#   dark     The Dark Sun   a heart, and something breathing
#   venge    Made of Two    for the first time both halves of the tune at once
#   road     The Bone Road  a caravan of bones
#   fleet    The Sun Eater  everybody
#   throat   The Throat     an organ as big as a sun
#   film     between missions: "brief" (orders) and "grief" (what is left)
import sys, numpy as np
which=sys.argv[1]; only=sys.argv[2:]
KEYS={'tide':-1,'reef':1,'sky':-2,'hall':-3,'lantern':-2,'call':-5,'dark':-6,'venge':3,'road':-4,'fleet':-1,'throat':-5,'film':2}
_s=open('comp.py').read(); _s=_s[:_s.index("if which=='galiant':")].replace("KEY={'throne':2,'shadow':-4,'badger':-2}.get(which,0)","KEY=KEYS[which]"); exec(_s)
OUT='out/'; import os; os.makedirs(OUT,exist_ok=True)
def done(stem,s,lv,lufs,kb=112):
    x,e,_=s.out(lv,lufs); save(OUT+which+'_'+stem+'.mp3',x,e,kb)
want=lambda st: not only or st in only
# ── more instruments ──
def buf(): return np.zeros((N,2),np.float32)
def glass(p,dur=1.1,h=3.0):
    t=t_(dur); f=hz(p,587.33); return fade(np.sin(2*np.pi*f*t+1.5*np.exp(-t*9)*np.sin(2*np.pi*f*h*t))*np.exp(-t*4.2)+.35*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*8)+.12*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*16),.001,.1)
def taiko(f0=62,dec=7.):
    t=t_(.9); return fade(np.tanh((np.sin(2*np.pi*np.cumsum(f0+70*np.exp(-t*30))/SR)*np.exp(-t*dec)+bp(R.standard_normal(len(t)),120,900)*np.exp(-t*38)*.7)*1.7),.0005,.1)
def tom(f0): 
    t=t_(.5); return fade(np.tanh((np.sin(2*np.pi*np.cumsum(f0+f0*.7*np.exp(-t*26))/SR)*np.exp(-t*9)+bp(R.standard_normal(len(t)),300,3000)*np.exp(-t*60)*.5)*1.5),.0004,.05)
TK=[taiko(),taiko(74,9),taiko(52,6)]; TM=[tom(f) for f in (92,118,150)]
def strs(b,s0,l,p,g,cut=3200,at_=.09,trem=0,out=None,seed=0):          # a section of strings. l in steps
    n=int((l*S16+.18)*SR); t=np.arange(n)/SR; o=np.zeros((n,2)); r=np.random.default_rng(abs(int(b*16+s0)*3+int(p)+seed))
    for i in range(8):
        vib=1+.0035*np.sin(2*np.pi*(5.2+r.random())*t+r.random()*6)*np.minimum(1,t*3); w=2*((np.cumsum(hz(p,293.66)*2**(r.uniform(-9,9)/1200)*vib)/SR+r.random())%1)-1; a=(r.uniform(-.9,.9)+1)*np.pi/4; o+=np.stack([w*np.cos(a),w*np.sin(a)],1)
    e=np.minimum(1,t/at_)*np.minimum(1,np.maximum(0,n/SR-t)/.16); 
    if trem: e=e*(.5+.5*np.abs(np.sin(np.pi*trem*t)))
    add(out,bp(o/2.8,190,cut)*e[:,None],at(b,s0),g)
def spicc(b,s0,p,g,out,cut=3600): 
    n=int(.17*SR); t=np.arange(n)/SR; w=saws(hz(p,293.66),n,5,9,abs(int(b*16+s0)+int(p))); add(out,bp(w,200,cut)*(np.minimum(1,t/.006)*np.exp(-t*17))[:,None],at(b,s0),g)
def organ(b,s0,l,ps,g,out,bright=1.,hard=False):
    n=int((l*S16+(.05 if hard else .35))*SR); t=np.arange(n)/SR; o=np.zeros((n,2)); r=np.random.default_rng(abs(int(b*16+s0)))
    for p in ps:
        f=hz(p,146.83)
        for k,a in ((.5,.75),(1,1),(1.5,.35),(2,.75),(3,.42*bright),(4,.5*bright),(6,.22*bright),(8,.28*bright)):
            for c,sg in ((0,-1),(1,1)): o[:,c]+=a*np.sin(2*np.pi*f*k*(1+sg*.0009)*t+r.random()*6)
    chiff=bp(r.standard_normal((n,2)),700,4500)*np.exp(-t*28)[:,None]*.8; e=np.minimum(1,t/.012)*np.minimum(1,np.maximum(0,n/SR-t)/(.04 if hard else .3)); add(out,np.tanh((o/len(ps)**.7+chiff)*.55)*e[:,None],at(b,s0),g)
def beep(b,s0,g,out,p=19,l=.09):
    t=t_(l+.02); add(out,fade(np.sin(2*np.pi*hz(p,293.66)*t)*.8+np.sin(2*np.pi*hz(p,293.66)*2*t)*.15,.004,.012),at(b,s0),g,.1)
def heart(b,s0,g): add(drum,TK[2],at(b,s0),g); add(drum,TK[2],at(b,s0+2.6),g*.62); kicks.append(at(b,s0))
def wind(seed,lo,hi,rate,g):
    r=np.random.default_rng(seed); E=int(BARS_*BAR*SR); x=r.standard_normal((N,2)); a=bp(x,lo,hi); t=np.arange(N)/SR; T=BARS_*BAR; e=.5+.5*np.sin(2*np.pi*rate*t/T*1+seed)*np.sin(2*np.pi*(rate+2)*t/T); a=a*(.25+e**2)[:,None]; m=int(.5*SR); a[E-m:]*=0; return (a*g).astype(np.float32)
def loopwind(seed,lo,hi,rate,g):                                    # comes out where it went in
    E=int(BARS_*BAR*SR); x=np.random.default_rng(seed).standard_normal((E,2)); F=np.fft.rfft(x,axis=0); f=np.fft.rfftfreq(E,1/SR); F*=(np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/np.log(hi/lo)*2)**2))[:,None]; a=np.fft.irfft(F,E,axis=0); a/=np.abs(a).max(); t=np.arange(E)/E; e=.5+.5*np.sin(2*np.pi*rate*t+seed)*np.sin(2*np.pi*(rate+2)*t+1); o=buf(); o[:E]=a*(.2+.8*e**2)[:,None]*g; return o
def drums(bars,pats,**k):
    for i,b in enumerate(range(0,bars,2)): beat(b,pats[i%len(pats)],k.get('kg',1),k.get('sg',1),k.get('hat',1),fill=i in k.get('fill',(3,7)))
def crashes(bs,g=.38):
    for i,b in enumerate(bs): crash(b,0,g,i%2)
def arps(s,ch,g,cut,pat=(0,2,1,2),every=1,up=True):
    for b in range(16):
        c=ch(b)
        for q in range(0,16,every): s.arpn(b,q,c[pat[(q//every)%len(pat)]%len(c)]+(12 if up and q%8>3 else 0),g,cut)
MIN=lambda r: (r,r+3,r+7); MAJ=lambda r: (r,r+4,r+7)
FLOOR=("X...X...X...X...X...X...X...X...","....X.......X.......X.......X..."); PUNK=("X..XX.X.X..XX.X.X..XX.X.X..XX.XX","....X.......X.......X.......X.X."); HALF=("X.....X...X.....X..X......X.X...","........X...o...........X..o.o..")

def tide():
    RT=[0,0,0,1,0,0,6,1]
    if want('calm'):
        s=Song()
        for b in range(16):
            for q in (0,4,8,12): s.BN.append((b,q,2,0,300,.7))
            for q in (2,6,10,14): add(cym,HH[q//2%6],at(b,q),.25,.5*(-1)**(q//4))
        for b in range(0,16,2): s.padc(b,2,(0,1,7) if b%8<6 else (-1,0,6),520,.15); machine(b,[(3,1.5),(6,.75),(11,1.19)],.3); machine(b+1,[(0,.5),(10,1.68)],.24)
        done('calm',s,dict(pad=-22,bass=-23,mach=-25,cym=-33),-19)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=RT[b%8]
            for q in range(16): s.BN.append((b,q,.8,r+(12 if q in (2,7,10,15) else 1 if q==5 and b%2 else 0),900+300*(q%4==2),1.))
            for q in range(0,16,2): add(cym,OH if q%4==2 else HH[q%6],at(b,q),.34 if q%4==2 else .2,.3)
            s.padc(b,1,(r,r+7,r+13),900,.1)
        drums(16,[FLOOR],hat=0,kg=1.05); 
        for b in range(0,16,2): machine(b,[(6,1.5),(14,1.19),(22,.75),(27,1.68)],.4)
        crashes((0,8)); done('fight',s,dict(drum=-15.3,cym=-27,bass=-18.5,mach=-23,pad=-29),-13.5)
    A=[(0,1,0,True),(1,1,0,True),(3,1,0,True),(5,1,1,False),(6,2,0,False),(9,1,0,True),(10,1,0,True),(12,1,3,False),(14,2,1,False)]; B=[(0,1,0,True),(1,1,0,True),(3,1,0,True),(5,1,1,False),(6,2,0,False),(8,3,6,False),(11,2,3,False),(13,3,1,False)]
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,B if b%4==3 else A); machine(b,[(6,1.5),(14,1.19)] if b%2 else [(4,.75),(12,.84)],.42)
        drums(16,[FLOOR,("X...X...X...X...X...X...X.X.XXXX",FLOOR[1])],hat=1,kg=1.05); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.4,cym=-26,mach=-22.5,gtr=-16.4,bass=-19.8),-11.8)
    if want('boss'):
        s=Song()
        for b in range(0,16,2): s.brassn(b,0,14,-12,.42); s.brassn(b+1,0,14,-11 if b%4==0 else -9,.42)
        for b in range(16):
            machine(b,[(q,[1.5,1.19,.84,1.68][q//4]) for q in (0,4,8,12)],.4)
            for q in range(0,16,2): s.arpn(b,q,[12,13][(q//4)%2],.2,2400)
        done('boss',s,dict(brass=-19.5,mach=-22,arp=-26),-18)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,[(q,1,[0,0,1,0,0,3,1,0][(b*2+q//8)%8],q%4!=0) for q in range(16)]); machine(b,[(2,1.5),(6,1.19),(10,1.68),(14,.75)],.36)
        arps(s,lambda b:(0,1,6) if b%4==3 else (0,3,7),.13,5200); drums(16,[("X.X.X.X.X.X.X.X.X.X.X.X.X.X.X.XX",FLOOR[1])],hat=2,kg=1.05); crashes(range(0,16,4)); done('last',s,dict(drum=-15.3,cym=-25.5,mach=-24,gtr=-16.6,bass=-20,arp=-28),-11.6)

def reef():
    CH_=[(0,3,7),(5,9,12),(-2,2,5),(0,3,7),(3,7,10),(5,9,12),(-4,0,3),(-2,2,5)]; ROOT=[0,5,-2,0,3,5,-4,-2]; ch=lambda b: CH_[b%8]
    TUNE=[[(0,3,12),(3,3,14),(6,2,15),(8,6,14),(14,2,10)],[(0,8,12),(8,4,9),(12,4,10)],[(0,3,10),(3,3,12),(6,2,14),(8,8,17)],[(0,12,15),(12,4,14)],[(0,3,15),(3,3,17),(6,2,19),(8,6,17),(14,2,15)],[(0,8,14),(8,8,12)],[(0,4,12),(4,4,15),(8,4,14),(12,4,12)],[(0,8,14),(8,8,10)]]
    def shine(g,every,oct=0,wide=.8): 
        o=buf()
        for b in range(16):
            c=ch(b); seq=[c[0],c[2],c[1]+12,c[2]+12,c[0]+12,c[1]+12,c[2],c[1]]
            for q in range(0,16,every): add(o,glass(seq[(q//every+b)%8]+oct-12,1.0,3.0 if q%4 else 2.0),at(b,q),g*(1 if q%4==0 else .7),wide*np.sin(b*5+q*2.1))
        return wet(delay(o,3,.5,.45),hall,.5)
    if want('calm'):
        s=Song()
        for b in range(16): s.padc(b,1,ch(b),1100,.14); s.BN.append((b,0,14,ROOT[b%8],260,.7))
        s.ex=dict(glass=shine(.5,4)); done('calm',s,dict(glass=-20,pad=-22,bass=-24),-18.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1700,.12)
            for q,l in ((0,3),(3,2),(6,2),(8,3),(11,2),(14,2)): s.BN.append((b,q,l,r+(7 if q in(6,14) else 0),850,1.))
        s.ex=dict(glass=shine(.5,2)); drums(16,[BRK[0],BRK[2]],kg=.95,sg=.9); crashes((0,8),.3); done('fight',s,dict(drum=-16,cym=-27,bass=-19.5,pad=-26,glass=-20.5),-13.5)
    if want('heavy'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,riffC(r) if b%4!=3 else [(0,4,r,False),(4,4,r,False),(8,2,r,False),(10,2,r+2,False),(12,4,r+3,False)])
        s.ex=dict(glass=shine(.5,1,12)); drums(16,[BRK[1],BRK[0],BRK[1],BRK[2]],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.8,cym=-26,gtr=-16.9,bass=-20.4,glass=-22.5),-11.9)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(16):
            for p in ch(b)[1:]: add(s.vox,choir(p+12,BAR+.15,900+b*3+p,1.1),at(b),.13)
            s.brassn(b,0,14,ROOT[b%8]-12,.3)
            for q in (0,6,12): add(o,glass(ch(b)[(q//6)%3]+12,1.6,3.5),at(b,q),.4,.4*(-1)**(q//6))
        s.ex=dict(glass=wet(o,hall,.6)); done('boss',s,dict(vox=-20,brass=-23,glass=-23),-18)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,gallop(ROOT[b%8])); s.padc(b,1,ch(b),3600,.13)
        for b0 in (0,8):
            for i,bar in enumerate(TUNE):
                for q,l,p in bar: s.leadn(b0+i,q,l,p,.28); s.leadn(b0+i,q,l,p-12 if not b0 else p-5 if (p-5)%12 in (0,2,3,5,7,9,10) else p-4,.15)
        s.ex=dict(glass=shine(.5,1,12)); drums(16,[DBL,BRK[1],DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.7,cym=-26,gtr=-17.2,bass=-20.4,pad=-27,lead=-19.8,glass=-24.5),-11.7)

def sky():
    T3=16/12.; ROOT=[0,0,-4,-2,0,3,5,-2]; ch=lambda b: TR[ROOT[b%8]] if ROOT[b%8]!=5 else (5,8,12)
    def tb(b,k,sn,h=1,g=1.,big=None):
        for i,c in enumerate(k):
            if c=='X': add(drum,K,at(b,i*T3),1.05*g); kicks.append(at(b,i*T3))
        for i,c in enumerate(sn):
            if c=='X': add(drum,SN[i%4],at(b,i*T3),.88*g)
            if c=='o': add(drum,GH[i%4],at(b,i*T3),.45*g)
        if h:
            for i in range(12): add(cym,RD if h==2 and i%3==0 else HH[i%6],at(b,i*T3),(.34 if i%3==0 else .18),.3)
        for i,c in enumerate(big or ''):
            if c in '012': add(drum,TK[int(c)],at(b,i*T3),.7*g,(-.4,.4,0)[int(c)])
    TUNE=[[(0,3,0),(3,2,7),(5,1,5),(6,6,7)],[(0,3,8),(3,3,7),(6,6,3)],[(0,3,8),(3,2,10),(5,1,8),(6,6,12)],[(0,3,10),(3,3,8),(6,6,10)],[(0,3,12),(3,2,15),(5,1,14),(6,6,12)],[(0,3,10),(3,3,7),(6,6,15)],[(0,2,14),(2,1,12),(3,3,8),(6,3,12),(9,3,14)],[(0,6,10),(6,6,14)]]
    if want('calm'):
        s=Song()
        for b in range(16):
            s.padc(b,1,ch(b),800,.15)
            for i in (0,4,6,10): s.cleann(b,i*T3,3,ch(b)[(i//2)%3]-12,.2,.4*(-1)**i)
            if b%2==0: tb(b,'','',0,.5,'2.....0..1..')
        s.ex=dict(wind=loopwind(5,300,1800,3,1)); done('calm',s,dict(pad=-21,clean=-24,wind=-24,drum=-26),-18.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1500,.12); tb(b,'X..X.XX..X..' if b%2==0 else 'X..X.XX.XX.X','...X.....X..' if b%4!=3 else '...X..o..XoX',1,1,'0.....1.....' if b%2 else '')
            for i in (0,2,3,5,6,8,9,11): s.BN.append((b,i*T3,T3*.9,r+(12 if i in(5,11) else 0),950,1.))
            for i in range(12): s.arpn(b,i*T3,ch(b)[(0,1,2)[i%3]]+(12 if i>5 else 0),.13,2400)
        s.ex=dict(wind=loopwind(5,400,2600,3,1)); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-28,bass=-19,pad=-27,arp=-28,wind=-28),-13.5)
    gal=lambda r:[(0,T3*2,r,False)]+[(i*T3,T3*.9,r,True) for i in (2,3,4,5)]+[(6*T3,T3*2,r,False)]+[(i*T3,T3*.9,r,True) for i in (8,9)]+[(10*T3,T3,r+3 if r==0 else r,False),(11*T3,T3,r,False)]
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,gal(ROOT[b%8])); tb(b,'X.XX.XX.XX.X','...X.....X..' if b%4!=3 else '...X..XoXXXX',2,1,'0..1..0..1..')
        crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.2,cym=-26.5,gtr=-16.6,bass=-20),-11.8)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(0,16,2): s.brassn(b,0,30,ROOT[b%8]-12,.42); s.brassn(b+1,8,7,[-5,-4,-2,2][b//4],.3)
        for b in range(16):
            tb(b,'','',0,1.,'2..0..1.0.1.')
            for i in range(12): strs(b,i*T3,T3*.8,ch(b)[(i//3)%3]+12,.15,4200,.01,0,o)
        s.ex=dict(str=wet(o,hall,.35)); done('boss',s,dict(brass=-20,drum=-20,str=-22),-18)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,gal(ROOT[b%8]) if b%2 else [(0,4,ROOT[b%8],False),(4,4,ROOT[b%8],False),(8,4,ROOT[b%8],False),(12,4,ROOT[b%8],False)]); s.padc(b,1,ch(b),3400,.13); tb(b,'XXXXXXXXXXXX' if b%4==3 else 'X.XX.XX.XX.X','...X.....X..' if b%8!=7 else 'X.XX.XXXXXXX',2,1,'0..1..0..1..')
        for b0 in (0,8):
            for i,bar in enumerate(TUNE):
                for q,l,p in bar: s.leadn(b0+i,q*T3,l*T3,p,.28); s.brassn(b0+i,q*T3,l*T3,p-12,.24)
                if b0:
                    for q,l,p in bar: s.leadn(b0+i,q*T3,l*T3,third(p,False),.16)
        crashes(range(0,16,4)); done('last',s,dict(drum=-15.3,cym=-26,gtr=-17,bass=-20.2,pad=-27,lead=-20,brass=-21.5),-11.7)

def hall_():
    SEQ=[0,0,3,0,0,1,0,0,6,0,3]           # one every three steps
    three=lambda b0: [((i*3),3 if SEQ[i] else 2,SEQ[i],SEQ[i]==0) for i in range(11) if i*3<32]
    def clock(g,b): 
        for q in range(0,16,4): add(cym,HH[0 if q%8 else 3],at(b,q),g*(1. if q%8==0 else .7),-.3 if q%8 else .3)
    def door(b,g): x=np.interp(np.arange(0,len(CL)-1,.42),np.arange(len(CL)),CL); add(mach,x,at(b),g,0); add(drum,TK[2],at(b),g)
    if want('calm'):
        s=Song()
        for b in range(16):
            clock(.5,b); s.BN.append((b,0,3,0,300,.8)); s.BN.append((b,6,2,0,300,.5)); s.BN.append((b,12,3,1 if b%4==3 else 0,300,.6))
        for b in range(0,16,4): s.padc(b,4,[(0,6,7),(0,3,6),(-1,0,6),(0,1,7)][b//4],420,.16); door(b+2,.6)
        done('calm',s,dict(pad=-23,bass=-22,cym=-29,mach=-24,drum=-26),-19)
    if want('fight'):
        s=Song()
        for b in range(0,16,2):
            for i in range(11):
                if i*3<32: s.BN.append((b,i*3,2.4,SEQ[i],1000,1.))
            for q in range(0,32,3): s.arpn(b,q,[0,7,6,12][(q//3)%4],.15,1900)
        for b in range(16): clock(.6,b)
        drums(16,[("X..X..X..X..X..X..X..X..X..X..X.","....X.......X..o....X.......X.o.")],hat=1); crashes((0,8),.3); done('fight',s,dict(drum=-15.6,cym=-26.5,bass=-18.6,arp=-28),-13.5)
    if want('heavy'):
        s=Song()
        for b in range(0,16,2):
            if b%8==6: s.riff(b,[(0,2,0,False),(3,2,0,False),(6,2,0,False),(16,2,6,False),(19,2,3,False),(22,2,1,False),(25,1,0,True),(26,1,0,True),(28,4,1,False)]); door(b,.7)
            else: s.riff(b,three(b))
        drums(16,[("X..X..X..X..X..X..X..X..X..X..X.","........X...............X......."),BRK[1]],hat=2); [door(b,.6) for b in (0,8)]; crashes((0,8)); done('heavy',s,dict(drum=-15.5,cym=-26,mach=-24,gtr=-16.2,bass=-19.6),-11.8)
    if want('boss'):
        s=Song()
        for b in range(0,16,4):
            door(b,.8); door(b+2,.5)
            for p in [(0,1,6),(0,3,6),(-1,0,6),(0,1,7)][b//4]: add(s.vox,choir(p,4*BAR,870+b*3+p,.9),at(b),.2)
        for b in range(16):
            for q in range(0,16,3): s.brassn(b,q,1.4,-12+(1 if q==9 else 0),.4)
        done('boss',s,dict(vox=-20,mach=-23,brass=-22,drum=-24),-18)
    if want('last'):
        s=Song()
        for b in range(0,16,2): s.riff(b,three(b)+[(q,1,0,True) for q in range(32) if q%3==1]); 
        for b in range(16):
            for q in range(16): s.arpn(b,q,[0,6,7,6][(q+b*16)%3]+12*((q//3)%2),.13,5000)
            if b%2==0: s.leadn(b,0,22,[12,15,18,13][b//2%4],.22); s.leadn(b+1,8,7,[13,12,15,12][b//2%4],.22)
        drums(16,[DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.5,cym=-26,gtr=-16.6,bass=-20,arp=-29,lead=-22),-11.7)

def lantern():
    ROOT=[0,-4,3,-2]*2+[5,-4,3,7]*2; ch=lambda b: TR[ROOT[b%16]]
    HOPE=[[(0,4,7),(4,4,8),(8,8,10)],[(0,6,8),(6,2,7),(8,8,3)],[(0,4,7),(4,4,10),(8,8,12)],[(0,6,14),(6,2,12),(8,8,10)],[(0,4,7),(4,4,8),(8,8,10)],[(0,6,12),(6,2,10),(8,8,8)],[(0,4,7),(4,4,10),(8,8,15)],[(0,12,14),(12,4,10)],[(0,6,12),(6,2,8),(8,8,12)],[(0,6,12),(6,2,15),(8,8,12)],[(0,4,15),(4,4,14),(8,8,10)],[(0,8,11),(8,8,14)],[(0,6,12),(6,2,8),(8,8,17)],[(0,6,15),(6,2,12),(8,8,15)],[(0,4,15),(4,4,14),(8,8,10)],[(0,16,11)]]
    def run(o,g,oct=0,every=1):
        for b in range(16):
            c=ch(b); seq=[c[0],c[1],c[2],c[1],c[0]+12,c[2],c[1],c[2]]
            for q in range(0,16,every): spicc(b,q,seq[(q//every)%8]+oct,g*(1.25 if q%4==0 else .85),o)
    if want('calm'):
        s=Song(); o=buf(); run(o,.3,0,2)
        for b in range(16): s.padc(b,1,ch(b),1000,.14); s.BN.append((b,0,14,ROOT[b],280,.7))
        for i in range(0,16,2):
            for q,l,p in HOPE[i][:2]: s.cleann(i,q,l*2,p,.4,.2)
        s.ex=dict(str=wet(o,hall,.4)); done('calm',s,dict(str=-23,pad=-22,bass=-24,clean=-22),-18)
    if want('fight'):
        s=Song(); o=buf(); run(o,.3)
        for b in range(16):
            s.padc(b,1,ch(b),1700,.12)
            for q in range(0,16,2): s.BN.append((b,q,1.7,ROOT[b],1000,1.))
        s.ex=dict(str=wet(o,hall,.25)); drums(16,[BRK[1],BRK[0]]); crashes((0,8),.32); done('fight',s,dict(drum=-15.6,cym=-27,bass=-19,pad=-27,str=-21),-13.4)
    if want('heavy'):
        s=Song(); o=buf(); run(o,.3,12)
        for b in range(16): s.riff(b,riffC(ROOT[b]))
        s.ex=dict(str=wet(o,hall,.25)); drums(16,[PUNK,BRK[1]],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.6,cym=-26,gtr=-16.8,bass=-20.2,str=-22.5),-11.9)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(16):
            for q in (0,4,8,12): s.brassn(b,q,2,[7,8][(q//4)%2],.3)              # an alarm
            strs(b,0,16,ch(b)[2]+12,.3,4600,.06,11,o); s.brassn(b,0,15,ROOT[b]-12,.32)
            if b%2==0:
                for q in (0,3,6): add(drum,TK[q//3],at(b,q),.6)
        s.ex=dict(str=wet(o,hall,.4)); done('boss',s,dict(brass=-20,str=-22,drum=-25),-18)
    if want('last'):
        s=Song(); o=buf(); run(o,.3,12)
        for b in range(16):
            s.riff(b,gallop(ROOT[b])); s.padc(b,1,ch(b),3600,.13)
            for q,l,p in HOPE[b]: s.leadn(b,q,l,p,.28); strs(b,q,l,p,.4,4200,.05,0,o); s.brassn(b,q,l,p-12,.18)
        s.ex=dict(str=wet(o,hall,.3)); drums(16,[DBL,BRK[1],DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.6,cym=-26,gtr=-17.1,bass=-20.4,pad=-27,lead=-20.5,str=-21.5,brass=-24),-11.7)

def call():
    ROOT=[0,-4,3,-2,0,-4,5,7]; ch=lambda b: TR[ROOT[b%8]]
    def sig(o,g,dense=1):                                             # his beacon: three short, and then it waits
        for b in range(0,16,1 if dense>1 else 2):
            for q in (0,2,4): beep(b,q,g,o)
            if dense>1 and b%2: beep(b,10,g*.7,o,19); beep(b,12,g*.7,o,18)
    if want('calm'):
        s=Song(); o=buf(); sig(o,.4)
        for b in range(0,16,2): s.padc(b,2,TR[ROOT[(b//2)%8]],560,.16); s.BN.append((b,0,28,ROOT[(b//2)%8],230,.7))
        for i in range(4):                                            # Badger's half, slow, and it does not finish
            for q,l,p in ANS[i][: (3 if i<3 else 1)]: w=(i*16+q)*2+128; s.cleann(w//16,w%16,l*2,p-12,.45,.35)
        s.ex=dict(sig=wet(delay(o,6,.55,.6),hall,.8)); done('calm',s,dict(pad=-21,bass=-25,clean=-20,sig=-28),-19)
    if want('fight'):
        s=Song(); o=buf(); sig(o,.4,2)
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1000,.12)
            for q,l in ((0,6),(6,2),(8,4),(12,2),(14,2)): s.BN.append((b,q,l,r+(7 if q==14 else 0),900,1.))
            for q in range(0,16,2): s.cleann(b,q,2,ch(b)[(0,2,1,2)[(q//2)%4]],.2,.4*(-1)**(q//2))
        s.ex=dict(sig=wet(delay(o,6,.5,.5),hall,.6)); drums(16,[HALF,("X.X...X.....X...X..X..X...X.X...","........X...o...........X..o.oo.")],sg=1.05); crashes((0,8),.32); done('fight',s,dict(drum=-15.6,cym=-27,bass=-19,pad=-27,clean=-22,sig=-28),-13.6)
    if want('heavy'):
        s=Song(); 
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,[(0,6,r,False),(6,2,r,False),(8,5,r,False),(13,1,r,True),(14,2,r+(1 if r==7 else 2 if r in(0,5,-2) else 0),False)]); s.padc(b,1,ch(b),2000,.12)
        for b0 in (4,12):
            for i,bar in enumerate(ANS):
                for q,l,p in bar: s.leadn(b0+i,q,l,p,.24,None,2600)
        s.lead=(s.lead+np.roll(s.lead,int(.011*SR),0)*.6).astype(np.float32); drums(16,[HALF],hat=2,sg=1.1); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.4,cym=-26,gtr=-16.4,bass=-20,pad=-27,lead=-22),-11.9)
    if want('boss'):
        s=Song(); o=buf(); sig(o,.4,2)
        for b in range(16):
            for p in ch(b): add(s.vox,choir(p,BAR+.2,930+b*3+p,.9),at(b),.12)
            s.brassn(b,0,15,ROOT[b%8]-12,.35)
        s.ex=dict(sig=wet(o,hall,.7)); done('boss',s,dict(vox=-20,brass=-22,sig=-25),-18)
    if want('last'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,riffC(r)); s.padc(b,1,ch(b),3400,.13)
            for q in range(16): s.arpn(b,q,ch(b)[[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,4600)
        for b0 in (0,8):
            for i,bar in enumerate(MEL):
                if i<4: continue
                for q,l,p in bar: s.leadn(b0+i,q,l,p,.28); s.brassn(b0+i,q,l,p-12,.22)
            for q in range(0,16,8): strs(b0,q,8,12,.0,3000,.1,0,s.lead)
        drums(16,[BRK[1],DBL,BRK[2],DBL],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.6,cym=-26,gtr=-17,bass=-20.4,pad=-26.5,arp=-30,lead=-21,brass=-22),-11.8)

def dark():
    if want('calm'):
        s=Song(); o=buf()
        for b in range(0,16,2): heart(b,0,.8); heart(b,16,.7)
        for b in range(0,16,4):
            s.padc(b,4,[(0,1,7),(0,6,7),(-1,0,6),(0,1,6)][b//4],330,.18); s.BN.append((b,0,60,[0,0,-1,0][b//4],170,.8)); add(o,np.stack([whisper(3*BAR,40+b),whisper(3*BAR,41+b)],1).astype(np.float32),at(b,8),.3)
        for i,b in enumerate((3,9,14)): add(s.bells,bell([12,6,13][i],3.4),at(b),.16,.5*(-1)**i)
        s.ex=dict(wh=wet(o,hall,1.),low=loopwind(9,45,160,2,1)); done('calm',s,dict(drum=-24,pad=-23,bass=-22,wh=-33,bells=-29,low=-25),-19.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            for q,k in ((0,2),(3,0),(6,1),(8,2),(11,0),(13,1),(14,0)) if b%2==0 else ((0,2),(3,0),(6,1),(8,0),(9,1),(10,0),(12,2),(14,1),(15,1)): add(drum,TK[k],at(b,q),.85,(-.45,.45,0)[k]); 
            kicks.append(at(b)); kicks.append(at(b,8)); s.BN.append((b,0,7,[0,0,1,0][b%4],420,1.)); s.BN.append((b,8,7,[0,0,1,-1][b%4],420,.9))
            for q in range(0,16,2): add(cym,HH[q//2%6],at(b,q),.2 if q%4 else .1,.6*(-1)**(q//2))
        for b in range(0,16,4): s.padc(b,4,[(0,1,7),(0,6,7),(-1,0,6),(0,1,6)][b//4],700,.14); machine(b+3,[(8,.5)],.3)
        done('fight',s,dict(drum=-15,cym=-31,bass=-18.6,pad=-25,mach=-27),-13.8)
    if want('heavy'):
        s=Song()
        for b in range(0,16,2): s.riff(b,[(0,7,0,False),(8,3,1,False),(12,4,0,False),(16,7,-2 if b%4==0 else 6,False),(24,2,0,True),(26,2,0,True),(28,4,1,False)])
        for b in range(16):
            for q,k in ((3,0),(6,1),(11,0),(14,1)): add(drum,TK[k],at(b,q),.6,(-.45,.45)[k])
        drums(16,[HALF],hat=2,sg=1.15,kg=1.1); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.2,cym=-26,gtr=-16,bass=-19.2),-11.9)
    if want('boss'):
        s=Song(); o=buf()
        for i,b in enumerate((0,4,8,12)):                              # it breathes in, and it calls
            n=int(3.2*BAR*SR); t=np.arange(n)/SR; f=hz(-12)*(1+.5*np.sin(np.pi*np.clip(t/(2.2*BAR),0,1))**2*[1,.8,1.2,.6][i]); w=sum(2*((np.cumsum(f*d)/SR+z)%1)-1 for d,z in((1,0),(1.007,.3),(.5,.6),(1.498,.8))); e=np.minimum(1,t/.5)*np.minimum(1,(n/SR-t)/.8); add(o,np.tanh(peak(bp(w,60,1500),420,8,1)*.7)*e,at(b),.5)
            for p in (MOT[i]-12,MOT[i]): add(s.vox,choir(p,4*BAR,960+i*7+p,.7),at(b),.2)
        s.ex=dict(call=wet(np.asarray(o,np.float32),hall,.8)); done('boss',s,dict(call=-18.5,vox=-21.5),-18)
    if want('last'):
        s=Song()
        for b in range(0,16,2): s.riff(b,riffA() if b%8!=6 else riffH())
        for b in range(16):
            for q in (0,3,6,8,11,14): add(drum,TK[(q//3)%3],at(b,q),.5)
        for i in range(5):
            l=3 if i<4 else 4
            for p in (MOT[i]-12,MOT[i],MOT[i]+12): add(s.vox,choir(p,l*BAR+.2,980+i*5+p,.9),at(3*i),.25)
            s.leadn(3*i,0,l*16-4,MOT[i]+12,.22)
        drums(16,[HALF,BRK[2]],hat=2,sg=1.1); crashes(range(0,16,4)); done('last',s,dict(drum=-15,cym=-26,gtr=-16.4,bass=-19.8,vox=-23,lead=-24),-11.7)

def venge():
    ROOT=CLIFT; ch=lambda b: TR[ROOT[b%8]]
    def both(s,b0,g1,g2,l1=True):                                      # he asks and Badger answers in the same bar: they were always one tune
        for i in range(8):
            for q,l,p in MEL[i]: s.leadn(b0+i,q,l,p,g1)
            for q,l,p in MEL[(i+4)%8]:
                k=p-12 if ch(i)[0]<3 else p-12; s.brassn(b0+i,q,l,min((x for x in range(k-3,k+4) if x%12 in [c%12 for c in ch(i)] or x==k),key=lambda x:abs(x-k)+(0 if x%12 in [c%12 for c in ch(i)] else 1.5)),g2)
    if want('calm'):
        s=Song()
        for b in range(16):
            s.padc(b,1,ch(b),1300,.14); s.BN.append((b,0,14,ROOT[b%8],340,.7))
            for q,l,p in MEL[b%8]: s.cleann(b,q,l,p,.5,-.4)
            for q,l,p in (MEL[(b+4)%8] if b>7 else []): s.cleann(b,q,l,p-12,.36,.45)
            for q in (0,8): add(drum,K,at(b,q),.4)
        done('calm',s,dict(clean=-18,pad=-23,bass=-24,drum=-28),-17.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1900,.12)
            for q in range(0,16,2): s.BN.append((b,q,1.6,r+(12 if q in(6,14) else 0),1200,1.))
        arps(s,ch,.14,3400); drums(16,[PUNK,BRK[1]]); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-27,bass=-18.8,pad=-27,arp=-27),-13.2)
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,gallop(ROOT[b%8]) if b%2 else riffC(ROOT[b%8])); s.padc(b,1,ch(b),3000,.12)
        drums(16,[PUNK,DBL],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.5,cym=-25.8,gtr=-16.4,bass=-20.2,pad=-27),-11.7)
    if want('boss'):
        s=Song()
        for b in range(16):
            for p in ch(b)[:2]: add(s.vox,choir(p,BAR+.15,990+b*3+p,1.),at(b),.14)
            for q,k in ((0,2),(6,0),(8,1),(12,0),(14,1)): add(drum,TK[k],at(b,q),.7)
            for q,l,p in MEL[(b+4)%8]: s.brassn(b,q,l,p-12,.36)
        done('boss',s,dict(vox=-21,drum=-22,brass=-19.5),-17.8)
    if want('last'):
        s=Song(); both(s,0,.29,.32); both(s,8,.31,.34)
        for b in range(16): s.riff(b,riffC(ROOT[b%8]) if b%4!=3 else gallop(ROOT[b%8])); s.padc(b,1,ch(b),4200,.13)
        for i,bar in enumerate(MEL):
            for q,l,p in bar: s.leadn(8+i,q,l,third(p,i==7),.17)
        arps(s,ch,.12,5200); drums(16,[DBL,PUNK,DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.5,cym=-25.8,gtr=-17,bass=-20.4,pad=-27,arp=-31,lead=-19,brass=-19.8),-11.5)

def road():
    ROOT=[0,0,1,0,0,-2,1,0]; ch=lambda b: {0:(0,4,7),1:(1,5,8),-2:(-2,1,5)}[ROOT[b%8]]      # D with an F sharp and an E flat: a hot road
    TUNE=[[(0,4,7),(4,2,8),(6,2,7),(8,4,5),(12,4,4)],[(0,6,5),(6,2,4),(8,8,1)],[(0,4,1),(4,4,4),(8,4,5),(12,4,8)],[(0,12,7),(12,4,8)],[(0,4,10),(4,2,8),(6,2,7),(8,8,8)],[(0,4,7),(4,2,5),(6,2,4),(8,8,5)],[(0,4,4),(4,4,1),(8,4,5),(12,4,4)],[(0,12,0),(12,4,4)]]
    def walk(b,g=1.):
        for q,k in ((0,2),(6,0),(8,2),(10,1),(14,0)): add(drum,TK[k],at(b,q),.8*g,(-.4,.4,0)[k])
        kicks.append(at(b)); kicks.append(at(b,8))
        for q in range(0,16,2): add(cym,HH[q//2%6],at(b,q),.26 if q%4==2 else .14,.35)
    chain=lambda b,g: machine(b,[(4,2.2),(5,2.4),(12,2.2),(13,2.5)],g)
    if want('calm'):
        s=Song()
        for b in range(16): walk(b,.6); chain(b,.16)
        for b in range(0,16,2): s.padc(b,2,(0,7,12),600,.15); s.BN.append((b,0,30,0,240,.8))
        for i in range(8):
            for q,l,p in TUNE[i]: s.cleann(8+i,q,l,p,.45,-.15); s.cleann(8+i,q,l,p-12,.2,.2)
        done('calm',s,dict(drum=-24,cym=-33,mach=-32,pad=-23,bass=-23,clean=-20),-18.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; walk(b); chain(b,.2)
            for q,l in ((0,2),(2,1),(3,1),(4,2),(6,2),(8,2),(10,1),(11,1),(12,2),(14,2)): s.BN.append((b,q,l*.9,r+(4 if q==6 and r==0 else 1 if q==14 and r==0 else 0),950,1.))
            for q in (0,3,6,10,12): s.arpn(b,q,ch(b)[(q//3)%3]+12,.15,2100)
        drums(16,[BRK[0]],kg=.7,sg=.8,hat=0); crashes((0,8),.3); done('fight',s,dict(drum=-15.2,cym=-28.5,bass=-18.6,mach=-29,arp=-28),-13.5)
    gl=lambda r:[(0,2,r,False),(2,1,r,True),(3,1,r,True),(4,2,r+(4 if r==0 else 0),False),(6,1,r,True),(7,1,r,True),(8,2,r+(5 if r==0 else 0),False),(10,1,r,True),(11,1,r,True),(12,2,r+(4 if r==0 else 0),False),(14,2,r+(1 if r==0 else 0),False)]
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,gl(ROOT[b%8])); chain(b,.2); [add(drum,TK[k],at(b,q),.55) for q,k in ((6,0),(10,1),(14,0))]
        drums(16,[BRK[1],BRK[0]],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.3,cym=-26,mach=-28,gtr=-16.4,bass=-19.8),-11.8)
    if want('boss'):
        s=Song()
        for i in range(8):
            for q,l,p in TUNE[i]: s.brassn(2*i+q//8,(q%8)*2,l*2,p-12,.4)
        for b in range(16):
            for q in (0,8): add(drum,TK[2],at(b,q),.8)
            add(s.vox,choir(0,BAR+.1,1010+b,.7),at(b),.12); add(s.vox,choir(-12,BAR+.1,1040+b,.7),at(b),.12)
        done('boss',s,dict(brass=-19,drum=-23,vox=-24),-17.8)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,[(q,1,ROOT[b%8]+(1 if q in(6,14) else 4 if q in(8,9) and ROOT[b%8]==0 else 0),q%4!=0) for q in range(16)]); chain(b,.2); s.padc(b,1,ch(b),3000,.12)
        for b0 in (0,8):
            for i,bar in enumerate(TUNE):
                for q,l,p in bar: s.leadn(b0+i,q,l,p+12,.28); s.brassn(b0+i,q,l,p,.24)
        drums(16,[DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.4,cym=-26,mach=-29,gtr=-16.9,bass=-20.2,pad=-28,lead=-20.5,brass=-21.5),-11.7)

def fleet():
    ROOT=[0,-4,3,-2,5,-4,3,7]; ch=lambda b: TR[ROOT[b%8]]
    ANTH=[[(0,6,0),(6,2,2),(8,8,3)],[(0,6,3),(6,2,5),(8,8,3)],[(0,6,7),(6,2,5),(8,8,3)],[(0,8,2),(8,8,-2)],[(0,6,5),(6,2,7),(8,8,8)],[(0,6,8),(6,2,7),(8,8,3)],[(0,6,7),(6,2,8),(8,8,10)],[(0,8,11),(8,8,7)]]
    def war(b,g=1.):
        for q,k in ((0,2),(3,0),(4,1),(8,2),(10,0),(11,0),(12,1),(14,0)): add(drum,TK[k],at(b,q),.85*g,(-.45,.45,0)[k])
        kicks.append(at(b)); kicks.append(at(b,8))
    def anth(s,o,b0,g,oct=0,st=.35):
        for i,bar in enumerate(ANTH):
            for q,l,p in bar: s.brassn(b0+i,q,l,p+oct,g); s.brassn(b0+i,q,l,third(p,i==7)+oct,g*.6); strs(b0+i,q,l,p+12+oct,st,4200,.06,0,o)
    if want('calm'):
        s=Song(); o=buf()
        for b in range(16):
            for p in ch(b): strs(b,0,16,p,.3,1600,.4,0,o)
            s.BN.append((b,0,14,ROOT[b%8],260,.7)); 
            for q in (0,3,4): add(drum,GH[q%4],at(b,8+q),.35); 
        for i in range(8):
            for q,l,p in ANTH[i][:1]: s.brassn(8+i,q,l+6,p-12,.18)
        s.ex=dict(str=wet(o,hall,.5)); done('calm',s,dict(str=-20,bass=-24,drum=-30,brass=-26),-18)
    if want('fight'):
        s=Song(); o=buf()
        for b in range(16):
            r=ROOT[b%8]; war(b); 
            for q in range(16): spicc(b,q,ch(b)[(0,0,1,0,2,0,1,0)[q%8]]+(12 if q%8==4 else 0),.32*(1.3 if q%4==0 else .8),o,3000)
            for q in (0,4,6,8,12,14): s.BN.append((b,q,2,r,800,1.))
        s.ex=dict(str=wet(o,hall,.25)); crashes((0,8)); drums(16,[BRK[0]],kg=.6,sg=.8,hat=1); done('fight',s,dict(drum=-15,cym=-28,bass=-19.4,str=-19.5),-13.3)
    if want('heavy'):
        s=Song(); o=buf()
        for b in range(16): s.riff(b,riffC(ROOT[b%8])); war(b,.7); [spicc(b,q,ch(b)[(0,2,1,2)[q%4]]+12,.3,o,4200) for q in range(16)]
        s.ex=dict(str=wet(o,hall,.25)); drums(16,[BRK[1],DBL],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.2,cym=-26,gtr=-16.6,bass=-20.2,str=-22.5),-11.8)
    if want('boss'):
        s=Song(); o=buf(); anth(s,o,0,.34,-12,.0001); anth(s,o,8,.36,-12,.0001)
        for b in range(16): [add(s.vox,choir(p,BAR+.15,1060+b*3+p,1.),at(b),.12) for p in ch(b)]
        done('boss',s,dict(brass=-19,vox=-22),-17.6)
    if want('last'):
        s=Song(); o=buf(); anth(s,o,0,.30,0,.4)
        for i,bar in enumerate(MEL):                                   # and then Galiant is in front
            for q,l,p in bar: s.leadn(8+i,q,l,p,.28)
        RR=ROOT[:8]+CLIFT
        for b in range(16): s.riff(b,riffC(RR[b])); s.padc(b,1,TR[RR[b]],3600,.13); war(b,.6); [add(s.vox,choir(p,BAR+.1,1100+b*3+p,.9),at(b),.1) for p in TR[RR[b]][:2]]
        s.ex=dict(str=wet(o,hall,.3)); drums(16,[DBL,BRK[1],DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.2,cym=-26,gtr=-17,bass=-20.4,pad=-27,brass=-20,str=-22,lead=-20.5,vox=-26),-11.6)

def throat():
    PRG=[(0,3,7),(0,3,6),(-1,2,6),(-4,0,3),(1,5,8),(0,3,7),(-2,1,5),(-1,2,7)]; ROOT=[0,0,-1,-4,1,0,-2,-1]; ch=lambda b: PRG[b%8]; ACC=(0,3,6,8,11,14)
    if want('calm'):
        s=Song(); o=buf()
        for b in range(0,16,2): organ(b,0,31,[p for p in PRG[(b//2)%8]],.4,o,.35); organ(b,0,31,[ROOT[(b//2)%8]-12],.4,o,.2); heart(b,0,.6); heart(b,16,.5)
        s.ex=dict(org=wet(o,hall,.9),low=loopwind(4,60,220,3,1)); done('calm',s,dict(org=-20,drum=-25,low=-27),-18.5)
    if want('fight'):
        s=Song(); o=buf()
        for b in range(16):
            for q in ACC: organ(b,q,1.6,ch(b),.4,o,.8,True)
            for q in ACC: s.BN.append((b,q,2,ROOT[b%8],800,1.))
        s.ex=dict(org=wet(o,hall,.5)); drums(16,[("X..X..X.X..X..X.X..X..X.X..X..XX","....X.......X.o.....X.......X..o")]); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-27,bass=-19.4,org=-20),-13.4)
    if want('heavy'):
        s=Song(); o=buf()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,[(0,3,r,False),(3,3,r,False),(6,2,r,False),(8,1,r,True),(9,1,r,True),(10,1,r,True),(11,3,r,False),(14,2,r+(1 if b%4!=3 else 3),False)]); organ(b,0,15,ch(b),.4,o,1.)
        s.ex=dict(org=wet(o,hall,.5)); drums(16,[BRK[1],("X..X..X.X.XX..X.X..X..X.X.XXX.XX","....X..o....X..o....X..o....X.XX")],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.4,cym=-26,gtr=-16.6,bass=-20,org=-20.5),-11.8)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(16):
            c=ch(b); run=[c[0]+12,c[1]+12,c[2]+12,c[1]+12,c[0]+24,c[2]+12,c[1]+12,c[2]+12]
            for q in range(16): organ(b,q,.9,[run[q%8]],.35,o,1.2,True)
            for p in c: add(s.vox,choir(p,BAR+.15,1200+b*3+p,1.),at(b),.12)
        s.ex=dict(org=wet(o,hall,.6)); done('boss',s,dict(org=-20,vox=-21),-17.8)
    if want('last'):
        s=Song(); o=buf()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,gallop(r)); c=ch(b); organ(b,0,8,[c[0],c[1],c[2],c[0]+12],.4,o,1.1); organ(b,8,7,[c[0],c[2],c[1]+12],.4,o,1.1); s.leadn(b,0,8,c[2]+12,.24); s.leadn(b,8,8,[c[1]+12,c[0]+12,c[2]+12,c[0]+13][b%4],.24)
        arps(s,ch,.12,5200); s.ex=dict(org=wet(o,hall,.5)); drums(16,[DBL,BRK[2],DBL,BRK[1]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.4,cym=-26,gtr=-16.9,bass=-20.2,org=-19.5,lead=-22,arp=-31),-11.6)

def film():
    if want('brief'):                                                  # orders: a pulse, a clock, and a chord that does not say what it thinks
        s=Song(); o=buf(); CB_=[(0,3,7),(0,3,8),(-2,3,7),(-4,0,7)]
        for b in range(0,16,2):
            for p in CB_[(b//2)%4]: strs(b,0,32,p-12,.3,900,.8,0,o)
            strs(b,0,32,CB_[(b//2)%4][1],.18,1400,1.2,0,o)
        for b in range(16):
            for q in range(0,16,4): s.BN.append((b,q,1.4,[0,0,-2,-4][(b//2)%4],260,.6 if q%8 else .9))
            if b%2: add(cym,HH[1],at(b,8),.25,.4); add(cym,HH[2],at(b,12),.16,-.4)
        for b,p in ((3,7),(7,8),(11,7),(15,3)): add(s.bells,bell(p),at(b,8),.14,.3)
        s.ex=dict(str=wet(o,hall,.6)); done('brief',s,dict(str=-20,bass=-22,cym=-36,bells=-30),-20)
    if want('grief'):                                                  # Badger's half of the tune at a third of its speed. The other string only holds one note
        s=Song(); o=buf()
        for i in range(4):
            for q,l,p in ANS[i]: w=(i*16+q)*3; s.cleann(w//16,w%16,l*3,p-12,.5,.25)
        for b in range(0,16,3): r=[-4,0,-2,3,-4,0][b//3]; [strs(b,0,min(48,(16-b)*16),p,.22,1000,1.4,0,o) for p in TR[r]]; s.BN.append((b,0,44 if b<15 else 14,r,200,.6))
        s.cleann(13,0,20,0,.3,-.4); s.ex=dict(str=wet(o,hall,.7)); done('grief',s,dict(clean=-18,str=-22,bass=-26),-19.5)
dict(tide=tide,reef=reef,sky=sky,hall=hall_,lantern=lantern,call=call,dark=dark,venge=venge,road=road,fleet=fleet,throat=throat,film=film)[which]()
