# Galiant and Badger as children, and people without a name
s1=open('cast_tex_more.py').read(); exec(compile(s1[:s1.index("# TOVA: orange suit")],'more','exec')); exec(compile(s1[s1.index("def old(v)"):s1.index("FS=dict(")],'old','exec'))
def hoodie(k,c,c2,mark,sk,sh,shoe,seed):
    torso2(k,c,lambda t,Z,A,X,fr,da:(t.on(Z<1.0,sh),t.on(fr&(abs(Z-1.10)<.045)&(A<.075+(1.10-Z)*.5),c2),t.on(fr&(abs(A-.022)<.0035)&(Z>1.30)&(Z<1.44),(240,240,234)),mark(t,Z,A,X,fr)),seed,.22)
    arm2(k,c,lambda t,d,o:(t.on(abs(d-.16)<.012,(236,238,244)),t.on(d>.47,c2)),seed+1); leg2(k,sh,lambda t,Z,o,i_,f_:(t.on(Z<.555,sk),t.on(abs(Z-.560)<.007,tuple(v*.6 for v in sh)),t.on((abs(t.U-.47)<.075)&(abs(Z-.50)<.016),(236,208,172)),t.on((Z<.335),(240,240,234))),seed+2)
    bits(k,(236,238,244),c,c2,bt=shoe,cuff=(240,240,234)); flat('hood_'+k,32,16,c,seed+3,lambda t,x,y:t.on(y>13,c2),6,.2)
S1=(224,180,146); S2=(198,144,104)
def star(t,Z,A,X,fr): q=A*.62+abs(Z-1.24); t.on(fr&(abs(q-.034)<.005),LB); t.on(fr&(q<.014),LB)
def band(t,Z,A,X,fr): t.on((abs(A-.045)<.013)&(Z>1.0),WH)
hoodie('galiant_kid',(62,86,170),(46,62,126),star,S1,(64,68,84),(84,92,120),200); hoodie('badger_kid',(66,68,80),(48,50,60),band,S2,(88,76,62),(196,70,56),210)
hoodie('folkk',(226,176,90),(190,138,62),lambda t,Z,A,X,fr:t.on(fr&(abs(Z-1.24)<.016)&(A<.05),(250,240,220)),(214,166,130),(92,72,96),(96,130,150),220)
def cl(k,shirt,over,pant,line,seed,boot_=(64,54,50)):
    torso2(k,shirt,lambda t,Z,A,X,fr,da:t.on(Z<1.0,pant),seed,.16); arm2(k,over,lambda t,d,o:t.on(d>.48,line),seed+1); leg2(k,pant,lambda t,Z,o,i_,f_:t.on((o<.12)&(abs(Z-.70)<.004),DK),seed+2); bits(k,line,over,(96,92,90),bt=boot_,cuff=boot_)
    flat('jacket_'+k,160,80,over,seed+3,lambda t,x,y:(t.on(np.minimum(t.U,1-t.U)<.012,line),t.on(t.V<.05,line),t.on((abs(np.minimum(t.U,1-t.U)-.13)<.055)&(abs(t.V-.40)<.012),line)),7,.24)
cl('folkm',(178,170,156),(150,150,158),(86,84,92),(98,98,106),230); cl('folkw',(214,200,186),(158,152,160),(96,88,98),(106,100,110),240); cl('folko',(196,190,176),(146,148,142),(92,84,74),(100,98,90),250)
hair('hair_folkm',(74,54,42),3,.7,1.15); hair('hair_folkw',(96,68,48),4,.7,1.2); hair('hair_folko',(158,154,150),5,.75,1.1); hair('hair_folkk',(60,42,34),6,.7,1.2)
plain=lambda im,*a:im; FS=dict(galiant_kid=(S1,0,plain),badger_kid=(S2,0,lambda im,X,Z,A,g,cl,sh:fbk(im,X,Z,A,g,cl,sh)),folkm=((208,160,126),0,old(.2)),folkw=((222,178,148),1,old(.15)),folko=((206,162,132),0,old(.9)),folkk=((214,166,130),0,plain))
def fbk(im,X,Z,A,g,cl,sh): v=Z-79-.10*X; on=(abs(X)<15)&(abs(v)<4.8); im[on]=(232,204,170); im[on&(abs(X)<5.5)]=(244,222,194); return im
for k,(c,fm,ex) in FS.items(): save('skin_'+k,c,1+nz(32,32,[((8,8),.10),((1,1),.05)],8),6); bare('bare_'+k,c,fm,ex); Image.open(O+'bare_'+k+'.png').save(O+'face_'+k+'.png')
