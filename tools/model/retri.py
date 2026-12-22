# The Retribution in 3D. Five pictures of the same size, one per kind of part, so every part has its own skin, also where another one covers it
import shiplib as S; from shiplib import *
sheet=Image.open('/home/claude/galactic-horizons/assets/Retribution_Parts.png').convert('RGBA'); full=Image.open('/home/claude/galactic-horizons/assets/Retribution.png').convert('RGBA')
cell=lambda x,y:sheet.crop((x*640,y*480,x*640+640,y*480+480)); gold=lambda r,g,b:((r>200)&(g>140)&(b<140))
def skin(x,y): S.use(cell(x,y),gold)
M=lambda **k:S.mat(**k)
q=lambda x,y,h=0.:(x/1440,y/1080,h); Q=lambda *p:[q(*t) for t in p]          # pixels at 1440x1080
def both(m): return m.add(m.mirrored())
X=lambda x,y,h=0.: P(x/1440,y/1080,h)
def pair(name,m,mt,piv):
    p=np.array(piv); put(name+'Top',m,mt,p); put(name+'Bottom',m.mirrored(),mt,p*[1,1,-1])
def fix(names,parts,material,at,rel=None):          # small metal parts in pairs, on the pivot of the part they belong to
    p=np.array(at); add(names+'Top',parts,material,tuple(p)); ms=[]
    for m in parts: m=m.copy(); m.apply_transform(np.diag([1,1,-1,1])); m.invert() if np.linalg.det(np.diag([1,1,-1]))<0 and m.volume<0 else None; ms.append(m)
    add(names+'Bottom',ms,material,tuple(p*[1,1,-1]))
rel=lambda piv:(lambda x,y,h:np.array(X(x,y,h))-np.array(piv))
# ── the bare frame ──
skin(0,0); w=1440/500; ps=lambda *p:[(x/500,y/375,h) for x,y,h in p]
rail=Mesh(); rail.solid(ps((31,159,.01),(58,145,.02),(155,134.5,.03),(220,138,.03),(227,161,.03)),ps((120,150,.075),(200,150,.075)),[(0,5),(5,6),(6,3)],y0=-.02,rim=.03,pl=.012)
arm=Mesh(); arm.solid(ps((184,130,.02),(235,94,.03),(275,87,.03),(328,98,.03),(334,121,.03),(300,137,.03),(235,149,.03)),ps((240,115,.09),(300,112,.09)),[(0,7),(7,8),(8,4)],y0=-.03,rim=.03,pl=.012)
bl=Mesh(); o=ps((305,187.5,.05),(305,117,.05),(367,122,.05),(430,154,.04),(452,187.5,.04)); o=o+[(u,1-v,h) for u,v,h in o[1:4][::-1]]; bl.solid(o,ps((330,187.5,.12),(400,187.5,.12)),[(0,8),(8,9),(9,4)],y0=.0,rim=.05,pl=.014)
put('Frame',both(rail).add(both(arm)).add(bl),M(metal=.6,rough=.45))
dr=Mesh(); dr.solid(ps((392,187.5,.03),(421,161,.03),(466,172,.03),(497,187.5,.005),(466,203,.03),(421,214,.03)),ps((425,187.5,.13),(468,187.5,.11)),[(0,6),(6,7),(7,3),(1,6),(5,6),(2,7),(4,7)],y0=.03,rim=.02,low=1.); put('Drive',dr,M(metal=.2,rough=.15))
add('Braces',[move(cyl(.035,-.28,.28,10),*X(192/500*1440,(139 if s_>0 else 236)/375*1080,.02),ry=.80*s_) for s_ in(1,-1)],STEEL())
pi=Mesh()
for pts in (ps((312,136,.09),(338,146,.115),(365,146,.115),(396,160,.08)),ps((330,160,.12),(355,166,.13),(378,158,.11),(402,170,.08))): pi.add(tube(pts,.024))
put('Pipes',both(pi),flat((.45,.19,.04),metal=.9,rough=.35))
# ── wing ── swings on the shoulder, tips up
skin(1,0); FL=lambda u,v:-.02+.22*max(0,.30-v)
wg=Mesh(); out=ps((161,100,.02),(235,50,.014),(328,23.5,.012),(472,3,.006),(419,57.5,.012),(442,75,.01),(355,93.5,.016),(255,118,.02),(196,131,.03)); ins=ps((205,103,.06),(255,78,.085),(330,62,.075),(400,42,.05), (249,73,.05),(320,51,.05),(325,63,.05),(255,87,.05)); k=len(out)
wg.solid(out,ins[:1]+ps((254,68,.075),(324,45,.07),(335,62,.075),(262,94,.08),(405,38,.05))+ins[4:],[(0,k),(k,k+1),(k+1,k+2),(k+2,k+3),(k+3,k+4),(k+4,k),(k+3,k+5),(k+5,3),(k+6,k+7),(k+7,k+8),(k+8,k+9),(k+9,k+6)],y0=.0,rim=.014,low=.7,pl=.014,lift=FL)
pw=X(560,330,0.); pair('Wing',wg,M(metal=.5,rough=.38),pw)
# ── engine ──
skin(2,0); en=Mesh(); out=ps((331,118,.06),(356,87.5,.06),(438,90.5,.07),(470,103,.08),(462,150,.08),(407,159,.06),(348,153,.06)); ins=ps((403,118,.26),(464,126,.17),(372,121,.20)); k=len(out)
en.solid(out,ins,[(0,k+2),(k+2,k),(k,k+1),(1,k),(2,k),(6,k),(5,k),(k+1,3),(k+1,4)],y0=.03,rim=.07,low=.8)
pe=X(372/500*1440,121/375*1080,0.); pair('Eng',en,M(metal=.6,rough=.38),pe); r=rel(pe); c=r(464/500*1440,126.5/375*1080,.08); a=-.10
fix('EngD',[move(ring(.185,.035,.0,.13,10),*c,ry=a),move(ring(.15,.03,.075,.05,10),*c,ry=a)],DARK(),pe); fix('EngG',[move(cyl(.152,-.04,.0,20),*c,ry=a)],GLOW((.35,.65,1.)),pe); fix('EngS',[move(m,*c,ry=a) for m in around(box(.03,.11,.03,y=.08,rz=.6),9)],STEEL(),pe)
# ── thruster ──
skin(0,1); th=Mesh(); out=ps((156,80,.05),(186,59.5,.05),(235,75,.06),(238,112,.06),(227,125,.05),(167,117,.05)); ins=ps((197,87.5,.24),(228,96,.18)); k=len(out)
th.solid(out,ins,[(1,k),(5,k),(k,k+1),(k+1,2),(k+1,3),(k+1,4)],y0=.05,rim=.07,low=.75); pt=X(200/500*1440,92/375*1080,0.); pair('Thr',th,M(metal=.6,rough=.38),pt); r=rel(pt); c=r(236/500*1440,97/375*1080,.10); a=-.42
fix('ThrD',[move(ring(.135,.03,.0,.10,10),*c,ry=a),move(ring(.115,.02,.05,.04,10),*c,ry=a)],DARK(),pt); fix('ThrG',[move(cyl(.112,-.03,.0,18),*c,ry=a)],GLOW((.35,.65,1.)),pt); fix('ThrS',[move(m,*c,ry=a) for m in around(box(.025,.08,.025,y=.06,rz=.6),7)],STEEL(),pt)
# ── jaw ──
skin(1,1); ja=Mesh(); jo=lambda *p:ps(*[(x,y,h) for x,y,h in p]); out=jo((20,153,.05),(49,118,.05),(87,112,.06),(118,106,.06),(178,117,.05),(216,141,.05),(205,161,.06),(46,161,.07)); ins=jo((67,148,.18),(100,123,.21),(160,146,.17),(152,160,.14)); k=len(out)
ja.solid(out,ins,[(1,k),(7,k),(2,k),(k,k+1),(3,k+1),(k+1,k+2),(k+2,k+3),(k+2,5),(k+2,4),(k,k+3)],y0=.0,rim=.06,low=.75); pj=X(600,420,0.); pair('Jaw',ja,M(metal=.55,rough=.4),pj)
# ── the core: barrel, dome, tail ──
skin(2,1); ba=Mesh(); xo=lambda *p:ps(*p)
bo=[(34,187.5,.10),(34,160,.05),(205,159,.05),(205,187.5,.10)]; bo=xo(*bo[:3])+xo((205,216,.05),(34,215,.05)); ba.solid(bo,xo((45,170,.15),(205,170,.15),(45,205,.15),(205,205,.15))[:0]+xo((38,172,.16),(204,172,.16),(38,203,.16),(204,203,.16)),[(5,6),(7,8),(5,7),(6,8)],y0=.03,rim=.05,low=.9)
co=Mesh(); out=xo((205,187.5,.16),(205,153,.10),(244,117.5,.06),(310,110.5,.06),(355,137,.05),(380,166,.05),(393,170,.05),(405,187.5,.05)); out=out+[(u,1-v,h) for u,v,h in out[1:7][::-1]]; k=len(out)
ins=xo((222,187.5,.25),(262,187.5,.33),(303,144,.21),(303,231,.21),(308,187.5,.37),(347,187.5,.28),(330,152,.17),(330,223,.17),(236,152,.16),(236,223,.16),(385,187.5,.13))
co.solid(out,ins,[(0,k),(k,k+1),(k+1,k+4),(k+4,k+5),(k+2,k+4),(k+3,k+4),(k+2,k+6),(k+3,k+7),(k+6,k+5),(k+7,k+5),(k+8,k),(k+9,k),(k+8,k+2),(k+9,k+3),(1,k+8),(13,k+9),(k+5,k+10),(k+10,7),(k+2,3),(k+3,11),(k+6,5),(k+7,9)],y0=.02,rim=.06,low=.6)
put('Core',ba.add(co),M(metal=.55,rough=.4))
MX=(16/1440-.5)*L; G=(MX,.045*Y,0)
add('Muzzle',[ring(.265,.07,.10,.22,10)]+around(box(.10,.03,.09,x=.11,y=.262),5),flat((.20,.012,.01),metal=.7,rough=.45),G); add('MuzD',[ring(.235,.05,-.02,.06,10),cyl(.20,.18,.24,18)],DARK(),G)
sc.export('Retri.glb'); print(sc.extents.round(2))
