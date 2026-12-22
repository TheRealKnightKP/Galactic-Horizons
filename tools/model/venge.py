# The Vengeance in 3D, from Franco's drawing. Points are pixels on the drawing at 1440x1080, plus a height
import sys, shiplib as S; from shiplib import *; from PIL import ImageDraw
im=Image.open('/home/claude/galactic-horizons/assets/Galactic_Horizons_Vengeance.png').convert('RGBA'); d=ImageDraw.Draw(im); K=640/1440
d.polygon([(912*K,515*K),(912*K,565*K),(985*K,565*K),(1000*K,588*K),(1022*K,592*K),(1070*K,560*K),(1070*K,520*K),(1022*K,488*K),(1000*K,492*K),(985*K,515*K)],fill=(70,68,75,255))     # the turret is a part of its own
S.use(im,lambda r,g,b:(r>185)&(g<75)&(b<75))
q=lambda x,y,h=0.:(x/1440,y/1080,h); Q=lambda *p:[q(*t) for t in p]
def both(m): return m.add(m.mirrored())
# front wing: a long blade that swings on the shoulder
FL=lambda u,v:.02+.20*max(0,.36-v)
fw=Mesh(); out=Q((48,342,.006),(966,62,.008),(895,228,.03),(905,310,.05),(785,372,.05),(605,455,.02),(645,408,.02),(500,404,.008),(683,308,.012))
ins=Q((420,268,.055),(560,224,.075),(748,176,.075),(766,222,.075),(574,272,.075),(745,325,.06),(796,241,.06),(822,279,.135),(903,301,.055))
bay=Q((572,232,.03),(745,190,.03),(757,218,.03),(580,262,.03)); k=len(out); n=k+len(ins)
fw.solid(out,ins+bay,[(0,k),(k,k+1),(k,k+4),(k+1,k+2),(k+2,k+3),(k+3,k+4),(k+4,k+1),(n,n+1),(n+1,n+2),(n+2,n+3),(n+3,n),(k+5,k+6),(k+6,k+7),(k+5,k+7),(k+7,k+8)],y0=.0,rim=.012,low=.7,pl=.014,lift=FL)
# rear wing
rw=Mesh(); out=Q((895,228,.03),(1122,64,.012),(1388,45,.006),(1272,195,.01),(1360,238,.01),(1300,330,.03),(1060,425,.04),(930,372,.045),(800,372,.03),(840,300,.03)); k=len(out)
rw.solid(out,Q((1115,170,.06),(1010,300,.075)),[(k,k+1),(1,k),(k,3),(0,k+1),(k+1,7)],y0=-.035,rim=.012,low=.7,pl=.012,lift=FL)
# engines: long faceted pods
en=Mesh(); out=Q((918,348,.06),(922,308,.06),(962,292,.07),(1175,178,.06),(1412,255,.09),(1383,362,.09),(1065,420,.06)); ins=Q((1160,325,.27),(1368,327,.20),(1000,322,.15),(1168,252,.20)); k=len(out)
en.solid(out,ins,[(k,k+1),(2,k),(0,k),(3,k+3),(k+3,k),(6,k),(k+2,k),(k+1,5),(k+1,4)],y0=.03,rim=.07,low=.8)
# neck: the long red spine with its blue cheeks
ne=Mesh(); out=Q((84,540,.075),(84,520,.075),(94,502,.075),(142,475,.06),(385,477,.05),(432,465,.05),(520,490,.05),(556,475,.05),(615,490,.05),(690,540,.08)); full=out+[(u,1-v,h) for u,v,h in out[1:9][::-1]]
ins=Q((140,540,.13),(198,540,.12),(272,540,.17),(432,540,.215),(556,540,.21),(150,488,.10),(150,592,.10)); k=len(full)
ne.solid(full,ins,[(k+0,k+1),(k+1,k+2),(k+2,k+3),(k+3,k+4),(k+4,9),(k+1,k+5),(k+1,k+6),(5,k+3),(13,k+3),(7,k+4),(11,k+4)],y0=.015,rim=.05,low=.7)
# body: grey shoulders, the black arrow with the cockpit, the red chevron
bo=Mesh(); out=Q((640,540,.12),(612,495,.08),(520,450,.02),(605,455,.035),(785,369,.05),(933,370,.06),(1155,463,.05),(1102,540,.06)); full=out+[(u,1-v,h) for u,v,h in out[1:7][::-1]]
ins=Q((640,520,.17),(640,560,.17),(700,540,.225),(835,468,.18),(835,612,.18),(878,390,.09),(878,690,.09),(735,540,.27),(825,540,.31),(855,540,.32),(1055,540,.24),(960,412,.13),(960,668,.13)); k=len(full)
bo.solid(full,ins,[(k+2,k+7),(k+7,k+8),(k+8,k+9),(k+9,k+10),(k+10,7),(5,k+8),(9,k+8),(k+9,k+11),(k+9,k+12),(k+10,k+11),(k+10,k+12),(k+5,k+3),(k+6,k+4),(k+3,k+7),(k+4,k+7)],y0=.0,rim=.05,low=.6)
# the drive
dr=Mesh(); dr.solid(Q((1098,540,.03),(1158,468,.03),(1270,495,.03),(1376,540,.005),(1270,585,.03),(1158,612,.03)),Q((1190,540,.15),(1290,540,.13)),[(0,6),(6,7),(7,3),(1,6),(5,6),(2,7),(4,7)],y0=.03,rim=.02,low=1.)
hull=both(rw).add(ne)
put('Rear',hull,mat(.5,.4)); put('Body',bo,mat(.55,.4)); put('Engines',both(en),mat(.6,.38)); put('Drive',dr,mat(.2,.15))
piv=np.array(P(840/1440,300/1080,0)); put('WingTop',fw,mat(.5,.38),piv); put('WingBottom',fw.mirrored(),mat(.5,.38),piv*[1,1,-1])
rt=Mesh(); rt.solid(Q((690,335,.03),(860,250,.03),(960,250,.03),(960,350,.03),(800,380,.03)),y0=-.03,rim=.01,pl=0,lift=FL); rt.uv=[[1060/1440,1-140/1080]]*len(rt.uv); put('Root',both(rt),mat(.5,.4))
# machinery under the body's tail
pi=Mesh()
for pts in (Q((955,405,.17),(1000,425,.15),(1010,450,.17)),Q((1040,430,.13),(1075,480,.15),(1090,500,.12)),Q((1020,470,.17),(1070,470,.14),(1125,485,.09))): pi.add(tube(pts,.026))
put('Pipes',both(pi),flat((.45,.19,.04),metal=.9,rough=.35))
X=lambda x,y,h=0.: P(x/1440,y/1080,h)
# muzzle, tail nozzles, turret, struts
MX=(84/1440-.5)*L; GY=.04*Y; G=(MX,GY,0)
add('Muzzle',[ring(.155,.03,.02,.10,20),ring(.15,.018,.10,.05,20)],flat((.22,.014,.012),metal=.7,rough=.42),G)
for nm,s_ in(('Top',1),('Bottom',-1)):
    x,y,z=X(1392,306,.09); o=(x,y,z*s_); a=-.10*s_; tl=lambda m:move(m,ry=a)
    add('Noz'+nm,[tl(ring(.165,.03,.0,.10,10)),tl(ring(.135,.025,.06,.05,10))],DARK(),o); add('Core'+nm,[tl(cyl(.135,-.03,.0,20))],GLOW((.35,.65,1.)),o)
    add('Fan'+nm,[tl(m) for m in around(box(.03,.10,.03,y=.07,rz=.6),9)],STEEL(),o)
TU=X(1022,540,.27); add('Turret_dark',[move(cr.cylinder(.125,.06,sections=22),rx=np.pi/2,y=.01),move(cr.cylinder(.085,.10,sections=22),rx=np.pi/2,y=.05)],flat((.035,.04,.055),metal=.25,rough=.6),TU); add('Turret_steel',[box(.30,.032,.032,x=-.17,y=.075,z=s_*.027) for s_ in(1,-1)]+[box(.10,.06,.09,x=-.03,y=.075)],flat((.10,.11,.14),metal=.5,rough=.5),TU); add('Turret_glow',[cyl(.03,-.325,-.315,10,y=.075),move(cr.cylinder(.03,.12,sections=12),rx=np.pi/2,y=.05)],GLOW((1.,.12,.08)),TU)
# a strut is one unit long: the renderer stretches it between its two ends, so it follows the wing
add('Strut',[cyl(.022,0,1.,10)],flat((.10,.10,.12),metal=.9,rough=.4)); 
add('Joints',[move(cr.icosphere(2,.045),*X(245,470 if s_>0 else 610,.05)) for s_ in(1,-1)]+[move(cr.icosphere(2,.04),*X(1138,452 if s_>0 else 628,.07)) for s_ in(1,-1)],STEEL())
sc.export('Venge.glb'); print(sc.extents.round(2))
