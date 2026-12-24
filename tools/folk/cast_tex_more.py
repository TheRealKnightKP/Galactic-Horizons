# clothes, hair and skin of everybody else. Same tools as cast_tex.py
s0=open('cast_tex.py').read(); s0=s0.replace("skin,fem,extra)\")","skin,fem,extra)\").replace('c=(150,86,62)','c=None').replace(\"k=(cl(mask)*k)[...,None];\",\"c=c or tuple(np.array(skin)*(.70,.53,.50)); k=(cl(mask)*k)[...,None];\").replace('(248,214,182)','tuple(np.clip(np.array(skin)*1.16,0,250))')")
exec(compile(s0,'cast_tex','exec'))
CR=(224,214,194); BK=(44,46,56); GO=(222,180,92)
def grid(t,z0,dz): Z=z0+t.V*dz; a=(t.U-.5)*2*np.pi; sx=np.sign(np.sin(a))*abs(np.sin(a))**.8; return Z,a,abs(sx*.165),sx*.165,np.cos(a)>0,abs(np.abs(a)-np.pi/2)
def torso2(k,main,f,seed=3,fold=.20): t=T(256,192,main,seed,fold); Z,a,A,X,fr,da=grid(t,.83,.64); f(t,Z,A,X,fr,da); t.dark(G(Z-1.02,.02),.22); t.dark(np.clip((.93-Z)/.10,0,1),.22); t.dark(G(da,.25)*(Z<1.40),.12); t.save('torso_'+k)
def arm2(k,main,f,seed=5): t=T(112,144,main,seed); d=.53-t.V*.575; f(t,d,abs(t.U-.5)); t.dark(G(d-.28,.03),.16); t.dark(np.clip((.03-d)/.07,0,1),.22); t.save('arm_'+k)
def leg2(k,main,f,seed=7): t=T(112,160,main,seed,.24); Z=.26+t.V*.62; u=t.U; f(t,Z,abs(u-.75),np.minimum(abs(u-.25),1-abs(u-.25)),abs(u-.5)); t.dark(G(np.minimum(abs(u-.25),1-abs(u-.25)),.12),.18); t.dark(np.clip((Z-.80)/.08,0,1),.2); t.save('leg_'+k)
def bits(k,line,sec,plate=(74,79,94),gl=BK,bt=BK,cuff=None):            # everything hard, in this one's colours
    def pad(t,x,y): rim(t,x,y,line,.9); t.on(abs(x-24)<3,line); t.on(abs(abs(x-24)-7)<1,DK); t.dark(np.clip((12-y)/12,0,1),.25)
    def gear(t,x,y): rim(t,x%32,y%32,tuple(min(255,v*1.5) for v in sec),.5); t.on((abs(y%32-22)<1.2)&(x%32>7)&(x%32<25),line); t.on((abs(y%32-10)<4)&(abs(x%32-16)<8),DK)
    def belt(t,x,y): t.on((y<1.2)|(y>t.h-1.2),(84,88,100)); t.on((x%16<2),DK); t.on(abs(x-64)<7,MT); t.on(abs(x-64)<4.5,DK); t.on(abs(x-64)<2,line)
    def glove(t,x,y): t.on(y>27,sec); t.on(abs(y-27)<1,line)
    def boot(t,x,y): t.on(abs(y-40)<1.2,line); t.on(y>41,cuff or sec); [t.on(abs(y-h)<1.6,DK) for h in(10,20,30)]
    def rig(t,x,y):
        c=abs(x-48); t.on(y<14,DK); rim(t,x,y,MT); d=c*.62+abs(y-27); t.on((d<13)&(c<17),sec); t.on(abs(d-13)<1.3,line); t.on(d<5,line); t.on((c>26)&(c<42)&(abs(y-31)<4),line); t.on((c>27)&(c<41)&(abs(y-31)<3),DK); [t.on((abs(c-(28+i*6))<1.6)&(abs(y-18)<2),(OR if i==0 else MT)) for i in range(3)]
    flat('pad_'+k,48,48,plate,22,pad,6,.06); flat('gear_'+k,32,32,tuple(int(v*.8) for v in plate),23,gear,6,.06); flat('belt_'+k,128,14,DK,24,belt,6,.05); flat('glove_'+k,32,32,gl,25,glove,6,.12); flat('boot_'+k,48,48,bt,26,boot,6,.10); flat('rig_'+k,96,48,plate,21,rig,6,.06); flat('collar_'+k,64,16,sec,30,lambda t,x,y:t.on((y>12)|(abs(y-3)<.9),line),6)
def pocket(t,A,Z,x,z,w,h,c): e=np.maximum(abs(A-x)/w,abs(Z-z)/h); t.on((e<1)&(e>.80),c,.8); t.on((abs(A-x)<w)&(abs(Z-z-h*.55)<.003),c)
# TOVA: orange suit, worn as trousers with the sleeves tied round her waist. She was hot, she says
TO=(206,112,50); TT=(66,70,84)
def f(t,Z,A,X,fr,da): t.on(Z<1.045,TO); q=A*.62+abs(Z-1.315); t.on(fr&(abs(q-.038)<.0055),CR); t.on(fr&(q<.016),CR); t.on(fr&(Z>1.446)&(A<.05),(236,190,160)); t.on((abs(Z-1.200)<.013),CR); t.on(abs(Z-1.170)<.004,TO)
torso2('tova',TT,f,31); arm2('tova',TT,lambda t,d,o:t.on(abs(d-.145)<.007,CR),32); leg2('tova',TO,lambda t,Z,o,i_,f_:(t.on(o<.055,CR),t.on(abs(o-.068)<.012,DK),t.on((f_<.12)&(abs(Z-.505)<.075),(150,78,38)),t.on(i_<.10,(170,90,42))),33); bits('tova',CR,TO,(120,70,44)); flat('tied_tova',32,32,TO,34,lambda t,x,y:t.on(abs(y-5)<2,CR),6,.25)
# RIN: spotless. Black and teal, one line from the shoulder to the hip
TL=(52,170,160); TK=(54,58,68)
def f(t,Z,A,X,fr,da): s=X*np.where(fr,1,-1)-(Z-1.20)*.42; t.on(abs(s)<.022,TL); t.on(abs(abs(s)-.028)<.0028,(190,240,232)); t.on(da<.30,(38,41,50)); t.on(fr&(abs(X+.006)<.003),DK); t.on(Z>1.418,TL); t.on(abs(Z-1.418)<.004,(190,240,232))
torso2('rin',TK,f,35,.15); arm2('rin',TK,lambda t,d,o:(t.on(o<.05,TL),t.on(abs(o-.064)<.012,(190,240,232)),t.on(d>.47,TL)),36); leg2('rin',TK,lambda t,Z,o,i_,f_:(t.on(o<.045,TL),t.on(abs(o-.058)<.011,(190,240,232)),t.on(i_<.12,(38,41,50))),37); bits('rin',(190,240,232),TL,(62,68,80))
def card(t,x,y): t.on((x>2)&(x<14)&(y>2)&(y<20),(188,44,56)); t.on(abs(x-8)*1.2+abs(y-11)<5,(236,234,226)); t.on(abs(x-8)*1.2+abs(y-11)<2.4,(188,44,56))
flat('card',16,22,(236,234,226),38,card,4,.0)
# MILO: red suit under a jacket that is not his
RD=(176,56,54)
def f(t,Z,A,X,fr,da): t.on(fr&(A<.0045),DK); t.on(fr&(abs(A-.010)<.0024),CR); t.on(abs(Z-1.20)<.006,CR); t.on(da<.30,(120,40,42))
torso2('milo',RD,f,39); arm2('milo',GR,lambda t,d,o:(t.on(o<.085,WH),t.on(abs(o-.098)<.014,DK),t.on(d<.05,BL),t.on(d>.40,(84,90,106)),t.on(abs(d-.40)<.004,DK),t.on((abs(o-.24)<.08)&(abs(d-.12)<.022),WH),t.on((abs(o-.24)<.060)&(abs(d-.12)<.015),BL)),40); leg2('milo',RD,lambda t,Z,o,i_,f_:(t.on(o<.05,CR),t.on(abs(o-.062)<.011,DK),t.on(i_<.11,(120,40,42)),t.on((f_<.12)&(abs(Z-.505)<.075),(92,34,38))),41); bits('milo',CR,RD,(96,52,56))
def jac(t,x,y):
    u=t.U; e=np.minimum(u,1-u); t.on(abs(e-.115)<.020,WH); t.on(abs(abs(e-.115)-.0235)<.004,DK); t.on(abs(abs(u-.5)-.085)<.022,WH); t.on(abs(abs(abs(u-.5)-.085)-.0255)<.004,DK); t.on(t.V<.10,BL); t.on((t.V<.10)&((x%5)<1),DK); t.on(e<.014,MT); t.on(t.V>.95,BL); q=abs(u-.5)*3.0+abs(t.V-.70); t.on((abs(q-.15)<.02)|(q<.05),(140,186,250)); t.on((e>.17)&(e<.24)&(abs(t.V-.36-(e-.2)*2)<.02),DK)
flat('jacket_milo',192,96,GR,42,jac,7,.22); flat('goggle',32,16,DK,43,lambda t,x,y:(t.on((abs(abs(x-16)-8)<6)&(abs(y-8)<5),(240,170,70)),t.on((abs(abs(x-16)-10)<2)&(abs(y-10)<1.5),(255,232,180))),4,0); flat('strap',16,16,(70,58,50),44,None,6,.1)
# OSK: violet, neat, and he keeps count on his sleeve
VI=(112,86,176); VL=(206,186,250); VD=(66,64,86)
def f(t,Z,A,X,fr,da): t.on(da<.44,VI); t.on(abs(da-.45)<.022,VL); [t.on(abs(Z-h)<.0055,VL) for h in(1.205,1.185)]; t.on(Z>1.395,VI); t.on(abs(Z-1.395)<.0045,VL); t.on(fr&(A<.0045)&(Z<1.46),DK)
def g_(t,d,o): t.on(o<.10,VI); t.on(abs(o-.11)<.014,VL); t.on(d>.485,VI); t.on((o<.075)&(abs(d-.40)<.040),(40,40,54)); u=t.U-.5; [t.on((abs(u-(-.050+i*.022))<.0048)&(abs(d-.40)<.024),(240,240,240)) for i in range(4)]; t.on((abs(u+.017-(d-.40)*1.5)<.0075)&(abs(d-.40)<.030),(240,240,240)); t.on((abs(u-.052)<.0048)&(abs(d-.40)<.024),OR)
torso2('osk',VD,f,45); arm2('osk',VD,g_,46); leg2('osk',VD,lambda t,Z,o,i_,f_:(t.on(o<.09,VI),t.on(abs(o-.10)<.013,VL),t.on((f_<.12)&(abs(Z-.505)<.075),(44,42,58))),47); bits('osk',VL,VI,(78,76,98)); flat('frame',8,8,(34,34,40),48,None,4,0); flat('frame_gold',8,8,(214,174,96),48,None,4,0)
# INSTRUCTOR and COMMAND: long coats. His is old, hers has never seen a wrinkle
def coat(k,c,d,ln,seed,dbl):
    def f(t,x,y):
        u=t.U; v=t.V; e=np.minimum(u,1-u); t.on(e<.016,ln); t.on(v<.022,ln); t.on(abs(abs(u-.5))<.0035,d); wz=.615; t.on(abs(v-wz)<.026,d); t.on(abs(abs(v-wz)-.028)<.004,ln,.7); t.on((abs(v-wz)<.034)&(e<.045),ln)
        la=(e<.075+.05*(v-.86)*6)&(v>.80); t.on(la,d); t.on(abs(e-(.075+.05*(v-.86)*6))*(1+0*v)<.004,ln*1 if 0 else ln) if 0 else 0
        for h in(.68,.74,.80,.86): t.on((abs(e-(.055 if dbl else .036))<.0085)&(abs(v-h)<.010),ln)
        t.on((e>.13)&(e<.235)&(abs(v-.47-(e-.18)*.4)<.016),d); t.on((e>.14)&(e<.22)&(abs(v-.845)<.012),ln); t.on((e>.14)&(e<.17)&(abs(v-.845)<.012),(200,60,60)); t.on((e>.19)&(e<.22)&(abs(v-.845)<.012),(90,150,230)); t.dark(G(v-.56,.04),.25); t.dark(np.clip((.12-v)/.12,0,1),.15)
    flat('coat_'+k,224,176,c,seed,f,7,.16 if k!='command' else .08)
    torso2(k,d,lambda t,Z,A,X,fr,da:(t.on(fr&(A<.055)&(Z>1.30),(222,220,214)),t.on(fr&(A<.010+.004*(Z<1.40))&(Z>1.25)&(Z<1.452),d if k=='instructor' else (178,52,48))),seed+1); arm2(k,c,lambda t,p_,o:(t.on(p_>.44,d),[t.on(abs(p_-h)<.005,ln) for h in((.44,.460,.480) if k=='command' else (.44,.465))]),seed+2); leg2(k,d,lambda t,Z,o,i_,f_:t.on(o<.022,ln),seed+3); bits(k,ln,c,d,gl=(214,212,206) if k=='command' else (52,46,44),bt=(36,34,38),cuff=(36,34,38))
    flat('cap_'+k,64,32,c,seed+4,lambda t,x,y:(t.on(y<11,d),t.on(abs(y-11)<1,ln),t.on((abs(x-32)*.9+abs(y-14)<6),ln),t.on((abs(x-32)*.9+abs(y-14)<3),(60,100,190))),6,.06); flat('visor_'+k,16,16,(26,26,32),seed+5,lambda t,x,y:t.on(y<2.5,ln),5,0); flat('epau_'+k,24,24,d,seed+6,lambda t,x,y:(rim(t,x,y,ln,1),t.on(abs(x-12)<2,ln)),5,0)
coat('instructor',(50,62,96),(34,40,62),GO,50,1); coat('command',(206,208,216),(64,68,82),(196,70,62),60,0)
# MARIGOLD: a yellow jacket, a big jumper, and soup
MG=(220,160,46)
def f(t,Z,A,X,fr,da): [t.on(abs(Z-h)<.0035,(196,180,150)) for h in np.arange(1.04,1.46,.022)]; t.on(Z<1.02,(98,78,62))
torso2('marigold',(222,206,176),f,70,.12); arm2('marigold',MG,lambda t,d,o:(t.on(d>.215,(222,206,176)),t.on(abs(d-.215)<.006,(140,92,30)),t.on((o<.09)&(abs(d-.09)<.022),(240,236,226)),t.on((o<.045)&(abs(d-.09)<.012),(222,110,40))),71); leg2('marigold',(98,78,62),lambda t,Z,o,i_,f_:(t.on((o<.13)&(abs(Z-.66)<.055),(82,64,52)),t.on((o<.13)&(abs(Z-.70)<.004),DK),t.on((f_<.13)&(abs(Z-.50)<.05),(120,96,74))),72); bits('marigold',(240,214,150),(120,84,50),(110,86,62),bt=(82,58,44),cuff=(120,84,50))
flat('jacket_marigold',192,96,MG,73,lambda t,x,y:(t.on(np.minimum(t.U,1-t.U)<.014,(140,92,30)),t.on(t.V<.07,(140,92,30)),t.on((abs(np.minimum(t.U,1-t.U)-.13)<.055)&(abs(t.V-.28)<.13),(190,132,34)),t.on((abs(np.minimum(t.U,1-t.U)-.13)<.055)&(abs(t.V-.40)<.012),(140,92,30)),t.on((abs(t.U-.5)*2.2+abs(t.V-.62)*.9<.17),(240,236,226)),t.on((abs(t.U-.5)*2.2+abs(t.V-.62)*.9<.11),(222,110,40)),t.on(abs(t.V-.80)<.012,(140,92,30))),7,.2)
flat('scarf',32,16,(206,84,60),74,lambda t,x,y:t.on((x%8<2.4)&(y%8<2.4),(244,226,190)),6,.12); flat('bowl',24,16,(92,140,170),75,lambda t,x,y:t.on(abs(y-12)<1.2,(236,232,220)),6,.05); flat('soup',16,16,(226,140,52),76,lambda t,x,y:[t.on((x-a)**2+(y-b)**2<3.2,c) for a,b,c in((5,5,(120,170,80)),(10,10,(244,200,120)),(11,4,(200,70,50)),(4,11,(244,200,120)))],5,.1)
# KID: a hoodie two sizes up, shorts, a plaster on one knee, and a wooden Comet
MN=(126,206,170)
def f(t,Z,A,X,fr,da): t.on(Z<1.0,(70,78,104)); t.on(fr&(abs(Z-1.10)<.045)&(A<.075+(1.10-Z)*.5),(104,182,148)); t.on(fr&(abs(A-.022)<.0035)&(Z>1.30)&(Z<1.44),(240,240,234)); t.on(fr&(abs(A*.8+abs(Z-1.24)-.036)<.006),(250,246,230)); t.on(fr&(A*.8+abs(Z-1.24)<.014),(250,246,230))
torso2('kid',MN,f,80,.22); arm2('kid',MN,lambda t,d,o:(t.on(abs(d-.16)<.012,(250,246,230)),t.on(d>.47,(104,182,148))),81); KS=(206,156,118)
leg2('kid',(70,78,104),lambda t,Z,o,i_,f_:(t.on(Z<.555,KS),t.on(abs(Z-.560)<.007,(46,52,72)),t.on((abs(t.U-.47)<.075)&(abs(Z-.50)<.016),(236,208,172)),t.on((Z<.335),(240,240,234)),t.on(abs(Z-.322)<.005,(220,90,70))),82); bits('kid',(250,246,230),MN,(90,150,130),bt=(214,84,66),cuff=(240,240,234)); flat('hood_kid',32,16,MN,83,lambda t,x,y:t.on(y>13,(104,182,148)),6,.2); flat('toy',32,16,(188,138,84),84,lambda t,x,y:(t.on(abs(y-8)<2,(70,96,190)),t.on((x>12)&(x<16),(230,226,214))),6,.2)
# GRAN: a long dress, a shawl, a lamp
def f(t,Z,A,X,fr,da): t.on(fr&(A<.0035),(70,58,92)); [t.on(fr&(A<.007)&(abs(Z-h)<.006),(222,206,160)) for h in np.arange(1.08,1.44,.055)]
torso2('gran',(104,88,132),f,90,.22); arm2('gran',(104,88,132),lambda t,d,o:t.on(d>.49,(222,214,200)),91); leg2('gran',(84,72,100),lambda *a:0,92); bits('gran',(222,206,160),(104,88,132),bt=(74,54,48),cuff=(74,54,48)); flat('dress_gran',96,96,(104,88,132),93,lambda t,x,y:(t.on(abs(y-9)<2,(168,146,196)),t.on(abs(y-14)<1,(222,206,160)),t.dark((np.sin(x*.52)>.55),.20)),7,.3)
flat('shawl',64,48,(196,172,220),94,lambda t,x,y:(t.on(((x+y)%8<1.4)|((x-y)%8<1.4),(166,140,196)),t.on(y<5,(236,226,240)),t.on((y<4)&(x%3<1),(140,118,170))),6,.12); flat('lampglow',16,16,(255,216,130),95,lambda t,x,y:t.on((abs(x-8)<3),(255,246,210)),4,0); flat('iron',16,16,(74,66,62),96,None,6,.2)
# DOCK: overalls, ear protectors, a beard and the biggest spanner there is
OV=(206,104,44); SH=(86,92,108)
def f(t,Z,A,X,fr,da): t.on(Z<1.24+.0*A,OV); t.on((abs(A-.088)<.022),OV); t.on(fr&(Z<1.345)&(A<.100),OV); t.on((abs(Z-1.115)<.020),(228,224,170)); t.on(abs(abs(Z-1.115)-.023)<.003,(110,60,34)); t.on(fr&(abs(A-.088)<.012)&(abs(Z-1.330)<.010),MT); pocket(t,A,Z,.0,1.255,.050,.040,(120,62,30)); t.on(fr&((X-.05)**2+(Z-1.19)**2<.0006),(90,58,40),.7)
torso2('dock',SH,f,100); arm2('dock',SH,lambda t,d,o:(t.on(abs(d-.10)<.004,DK)),101); leg2('dock',OV,lambda t,Z,o,i_,f_:(t.on(abs(Z-.40)<.028,(228,224,170)),t.on(abs(abs(Z-.40)-.031)<.004,(110,60,34)),t.on((f_<.14)&(abs(Z-.52)<.07),(150,78,38)),t.on((o<.12)&(abs(Z-.70)<.005),(110,60,34)),t.on((f_-.06)**2*.2+(Z-.63)**2<.0006,(90,58,40),.7)),102); bits('dock',(228,224,170),(110,60,34),(96,92,90),gl=(150,118,76),bt=(70,54,46),cuff=(96,74,60)); flat('steel',16,16,(158,164,176),103,lambda t,x,y:t.on(y<2,(210,214,224)),6,.15); flat('muff',16,16,(214,60,48),104,lambda t,x,y:t.on((x-8)**2+(y-8)**2<14,DK),5,0); flat('bandana',32,16,(60,92,150),105,lambda t,x,y:t.on((x%8<2)&(y%6<2),(226,226,220)),6,.15)
for k,c,s,lo,hi in(('tova',(178,78,40),2,.66,1.2),('rin',(44,46,58),3,.8,1.3),('milo',(112,74,46),4,.7,1.15),('osk',(38,32,34),5,.8,1.1),('instructor',(142,142,148),6,.75,1.1),('command',(186,188,198),7,.8,1.1),('marigold',(74,50,42),8,.7,1.2),('kid',(96,66,44),9,.7,1.2),('gran',(212,208,212),10,.82,1.06),('dock',(104,64,44),11,.7,1.15)): hair('hair_'+k,c,s,lo,hi)
def old(v):                                 # v: how many years the face has seen
    def f(im,X,Z,A,g,cl,sh):
        sh(g(A-19-(56-Z)*.55,1.5)*(Z<60)*(Z>32),.55*v); [sh((abs(Z-h-2*np.cos(X/16))<.9)*(A<34),.42*v) for h in(141,148,155)]; [sh((abs(Z-(97+(A-60)*q))<.8)*(A>58)*(A<69),.5*v) for q in(-.6,0,.6)]; sh(((A-37)**2/15**2+(Z-85)**2/4**2<1)*(((A-37)**2/13**2+(Z-87)**2/4**2)>1),.6*v); sh(g(A-26,2)*(Z<34)*(Z>18),.32*v); sh(g(A-46,9)*g(Z-54,11),.22*v); return im
    return f
def ftova(im,X,Z,A,g,cl,sh):
    r=np.random.RandomState(5); 
    for _ in range(34): x,z=r.uniform(-52,52),r.normal(76,5.5); sh((X-x)**2+(Z-z-abs(x)*.05)**2<1.7,.55,(168,96,62))
    sh(g(A-40,13)*g(Z-68,9),.22,(226,112,92)); return im
def frin(im,X,Z,A,g,cl,sh): im[(X-30)**2+(Z-73)**2<2.2]=(70,40,36); return im
def fdock(im,X,Z,A,g,cl,sh): im=old(.55)(im,X,Z,A,g,cl,sh); sh((((X-44)/11)**2+((Z-72-(X-44)*.4)/3.5)**2<1),.55,(60,46,42)); sh((((X+20)/8)**2+((Z-146)/3)**2<1),.5,(60,46,42)); sh(g(A-40,13)*g(Z-68,9),.25,(206,92,70)); return im
def fkid(im,X,Z,A,g,cl,sh): sh(g(A-42,12)*g(Z-70,8),.38,(226,104,84)); return im
def blush(im,X,Z,A,g,cl,sh): sh(g(A-42,13)*g(Z-68,9),.22,(214,100,80)); return old(.38)(im,X,Z,A,g,cl,sh)
FS=dict(tova=((236,190,160),1,ftova),rin=((234,196,166),1,frin),milo=((206,156,118),0,fkid),osk=((124,86,62),0,lambda im,*a:im),instructor=((206,158,126),0,old(.8)),command=((220,182,156),1,old(.55)),marigold=((190,136,100),1,blush),kid=(KS,0,fkid),gran=((218,180,154),1,old(1.)),dock=((204,152,122),0,fdock))
for k,(c,fm,ex) in FS.items(): save('skin_'+k,c,1+nz(32,32,[((8,8),.10),((1,1),.05)],8),6); bare('bare_'+k,c,fm,ex); Image.open(O+'bare_'+k+'.png').save(O+'face_'+k+'.png')
