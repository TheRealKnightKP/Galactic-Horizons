from rooms import *
import rooms
def base(): 
    mat('wall',(.085,.105,.15),.42,.7); mat('wall2',(.12,.14,.19),.38,.75); mat('wall3',(.055,.07,.105),.5,.6); mat('dark',(.018,.022,.03),.5,.4); mat('steel',(.42,.45,.5),.3,1.,bump=.05); mat('floor',(.05,.06,.08),.24,.55,scale=2.2,var=.22,bump=.25); mat('yellow',(.55,.33,.03),.5,.1); mat('red',(.35,.03,.02),.5,.1); mat('black',(.006,.007,.01),.6,.1); mat('white',(.6,.62,.65),.5,.1)
    glowm('blue',(.25,.62,1.),7); glowm('bluelo',(.2,.5,1.),2.2); glowm('warm',(1.,.62,.26),9); glowm('warmlo',(1.,.6,.25),2.5); glowm('cool',(.75,.87,1.),8); glowm('redl',(1.,.08,.04),9); glowm('green',(.2,1.,.4),6)
def floor(m,x=14,y0=-9,y1=14,z=0,tile=1.2,line=.012): 
    box(0,(y0+y1)/2,z-.12,x*2,y1-y0,.2,M['black'],0); nx=int(x*2/tile); ny=int((y1-y0)/tile)
    for i in range(nx):
        for j in range(ny): box(-x+(i+.5)*tile,y0+(j+.5)*tile,z-.02+random.random()*.002,tile-line,tile-line,.04,m,.004,(random.uniform(-.0005,.0005),random.uniform(-.0005,.0005),0))
def pipes(x0,x1,y,zs,ms):
    for i,z in enumerate(zs):
        r=.03+.03*random.random(); cyl((x0+x1)/2,y,z,r,x1-x0,random.choice(ms),(0,math.pi/2,0),14)
        for k in range(int((x1-x0)/1.4)): cyl(x0+.7+k*1.4,y,z,r*1.5,.07,M['dark'],(0,math.pi/2,0),14)

def bay():       # the test hangar: 23 m wide, 13 deep. The ships (ships3.py) are 12.5 m long and stand in it
    reset(11); base(); world((.01,.016,.03),.6); floor(M['floor'],x=18,y1=18,tile=1.5); yw=13.
    hx=8.4; hz=(.55,6.3); H=(-hx,hx,*hz); wall(-20,20,0,11,yw,[M['wall'],M['wall2'],M['wall3']],cell=1.8,dep=.14,holes=[H],lamp=(M['bluelo'],.12),seed=3); frame(*H,yw-.5,M['wall2'],.5,.7,cham=1.5)
    box(0,yw-.42,6.86,12.6,.06,.07,M['blue'],0); box(0,yw-.62,.26,17,.05,.06,M['bluelo'],0)
    for k in(-1,1):
        for z in(1.4,2.8,4.2): box(k*(hx+.25),yw-.56,z,.07,.05,.7,M['blue'],0)
        box(k*8.95,yw-.6,6.75,.22,.1,.16,M['redl'],0)
    # ribs, beams under the roof, catwalks, hoses
    for y in(11.2,7.6,4.):
        for k in(-1,1):
            x=k*(9.9 if y>10 else 8.9 if y>6 else 7.9); box(x,y,4.5,.65,.6,9,M['wall3'],.06); box(x-k*.34,y-.08,4.2,.06,.14,7.6,M['steel'],.01); box(x-k*.36,y-.31,3.8,.04,.04,5.8,M['bluelo'],0)
            for i in range(4): box(x-k*.36,y-.32,.4+i*.13,.04,.02,.08,M['yellow'],0)
        box(0,y,7.2,22,.35,.45,M['wall3'],.04); [box(-9+i*1.5,y,6.75,.10,.12,.75,M['wall2'],.01,(0,.6*(1 if i%2 else -1),0)) for i in range(13)]; box(0,y,6.4,22,.22,.16,M['wall2'],.02)
        for x in(-5,0,5): box(x,y-.24,6.36,2.6,.10,.08,M['cool'],0)
    for k in(-1,1):
        for y in(9.4,5.8):
            box(k*10.4,y,3.05,2.8,3.4,.10,M['dark'],.01); [tube([(k*9.05,y-1.6+i*.4,3.1),(k*9.05,y-1.6+i*.4,4.1)],.018,M['steel'],smooth=False) for i in range(9)]; [tube([(k*9.05,y-1.7,z),(k*9.05,y+1.7,z)],.025,M['steel'],smooth=False) for z in(3.6,4.1)]
        tube([(k*7.4,12.2,6.),(k*7.1,11.6,4.2),(k*7.5,11.,2.),(k*7.,10.4,.12),(k*6.,9.8,.06)],.06,M['black']); tube([(k*7.7,12.2,5.8),(k*7.5,11.4,3.8),(k*7.9,11.,1.5),(k*7.6,10.2,.08),(k*6.9,9.6,.05)],.045,M['yellow'])
    pipes(-12,12,11.8,(7.5,7.8,8.1),[M['steel'],M['wall2'],M['yellow']]); mat('crateb',(.05,.12,.24),.5,.3); mat('crateo',(.42,.16,.03),.5,.2)
    for x,y,z,w,h,d,m,r in((-6.4,9.6,0,1.1,.85,.9,'crateb',.15),(-6.6,9.7,.85,.8,.6,.7,'crateo',-.1),(-7.4,7.6,0,.9,.7,.8,'crateo',.3),(6.5,10.3,0,1.2,.9,.9,'crateb',-.2),(7.6,8.6,0,.8,.65,.7,'wall2',.2),(7.4,8.65,.65,.6,.4,.5,'crateo',.5),(-5.2,10.9,0,.9,.7,.7,'wall2',.1)): crate(x,y,z,w,h,d,M[m],M['dark'],r)
    for x,y in((-4.3,11.2),(-4.0,11.5),(5.2,11.4)): cyl(x,y,.45,.24,.9,M['red'] if x<-4.1 else M['wall2'],bev=.02); cyl(x,y,.45,.25,.04,M['steel']); cyl(x,y,.75,.25,.04,M['steel'])
    box(3.9,11.6,.5,.9,.5,1.,M['wall2'],.03); box(3.9,11.32,.82,.6,.02,.3,M['bluelo'],0)
    for i in range(-12,13): box(i*.72,-.9,.003,.42,.09,.004,M['yellow'],0)
    for k in(-1,1): [box(k*(3.1+0*i),1.2+i*1.1,.003,.09,.7,.004,M['yellow'],0) for i in range(10)]
    for x,y in((-5,2.5),(0,2.5),(5,2.5),(-5,8),(0,8),(5,8)): spot((x,y,9.5),(x*.95,y+.3,0),560,(.78,.88,1.),62,.7,.25)
    area((0,12.2,3.6),(0,0,1),14,900,(.28,.55,1.),5); area((-7,-4,6),(0,3,1),4,260,(.5,.62,.9)); area((8,-3,2.6),(3,4,1),2,110,(1.,.6,.3)); area((0,-6,5),(0,1,1.5),5,110,(.35,.5,.85))
def crates():   # what they sit on in the hangar
    reset(6); base(); mat('cb',(.05,.11,.21),.42,.35); mat('co',(.36,.14,.03),.5,.2); world((.03,.05,.09),1.)
    for x,m,h in((-.5,'cb',.40),(.54,'co',.40)):
        z=Z(90); top=Z(80.2); box(x,.1,top/2-.02,.72,.8,top,M[m],.025); box(x,-.30,top/2-.02,.52,.03,top*.55,M['wall3'],.01); [box(x+k*.33,-.29,top/2-.02,.05,.05,top*.98,M['steel'],.01) for k in(-1,1)]; box(x,-.32,top*.62,.16,.02,.05,M['black'],.01); box(x+.18,-.315,top*.3,.1,.005,.06,M['yellow'],0)
    spot((0,-.4,4),(0,.1,0),260,(.8,.9,1.),50); area((-2,-3,1.6),(0,0,.2),1.6,46,(.4,.6,1.)); area((2.2,1.,1.),(0,0,.2),.7,26,(1.,.7,.45))
def mess():
    reset(21); base(); mat('wood',(.20,.10,.045),.42,.0,scale=9); mat('cream',(.32,.29,.24),.6,.1); mat('tile',(.10,.10,.105),.35,.2); world((.012,.012,.016),.5)
    floor(M['tile'],x=10,y1=7,tile=.6,line=.014); H=(-1.0,5.2,1.35,3.05); wall(-9,9,0,5.4,5.,[M['cream'],M['wall2'],M['wall3']],cell=1.25,dep=.04,vent=.14,holes=[H],lamp=(M['warmlo'],.1),seed=8); frame(*H,4.72,M['wall3'],.16,.34)
    for i in(1,2,3): box(-1.0+6.2*i/4,4.85,2.2,.09,.14,1.7,M['wall3'],.02)
    box(2.1,4.62,1.18,6.6,.34,.07,M['steel'],.015)
    # the counter and the hatch of the kitchen, and the board above it
    box(-4.35,4.2,.52,3.2,.8,1.04,M['wall2'],.03); box(-4.35,4.1,1.07,3.3,1.0,.06,M['steel'],.02); box(-4.2,4.88,2.55,2.75,.06,1.65,M['wood'],.02); box(-4.2,4.83,2.55,2.55,.03,1.45,M['black'],.01)
    for x in(-5.2,-4.7): cyl(x,4.0,1.25,.16,.32,M['steel'],bev=.02); cyl(x,4.0,1.43,.17,.03,M['steel']); 
    for i in range(5): cyl(-3.9+i*.13,4.05,1.13+.0,.055,.08,M['white'])
    for i in range(6): cyl(-3.05,4.05,1.12+i*.018,.13,.012,M['white'])
    box(-6.7,4.3,1.0,1.1,.9,2.,M['red'],.05); box(-6.7,3.83,1.25,.8,.02,1.1,M['warmlo'],0); 
    for i in range(3):
        for j in range(4): box(-7.0+i*.27+.03,3.8,.86+j*.26,.13,.03,.18,M[random.choice(['red','yellow','white','wall2'])],.01)
    pipes(-9,9,4.6,(4.35,4.6,4.8),[M['steel'],M['wood'],M['wall2']]); pipes(-9,9,2.2,(5.2,),[M['steel']])
    # tables nobody sits at
    for x,y in((-3.5,2.6),(3.4,2.9),(5.6,1.6),(-5.8,1.4)):
        box(x,y,.74,1.9,.8,.05,M['wood'],.015); box(x,y,.70,1.8,.7,.03,M['steel'],.01); cyl(x,y,.36,.05,.72,M['steel']); cyl(x,y,.02,.3,.04,M['steel'])
        for k in(-1,1): 
            for q in(-.55,.55): cyl(x+q,y+k*.75,.45,.17,.05,M['red'],bev=.01); cyl(x+q,y+k*.75,.22,.025,.44,M['steel']); cyl(x+q,y+k*.75,.01,.14,.02,M['steel'])
        cyl(x+.3,y,.80,.04,.09,M['white']) if x>0 else None
    for x,y in((-3.5,2.6),(0,.2),(3.4,2.9),(5.6,1.6)):
        tube([(x,y,5.4),(x,y,3.25)],.012,M['black'],smooth=False); cyl(x,y,3.16,.30,.2,M['dark'],r2=.07); cyl(x,y,3.06,.09,.05,M['warm']); spot((x,y,3.05),(x,y,0),560 if (x,y)!=(0,.2) else 800,(1.,.66,.34),105,.8,.09)
    # posters
    box(6.3,4.9,2.4,.9,.02,1.2,M['cream'],0); box(6.3,4.88,2.55,.6,.02,.5,M['red'],0); area((2.1,4.6,2.2),(1,0,1),5.4,70,(.35,.55,1.),1.4); area((-3,-5,4),(0,2,1),3,130,(1.,.7,.45)); area((-4.2,3.4,3.4),(-4.2,5,2.4),2.4,60,(1.,.7,.4),.2); area((5,-4,3),(1,2,1),3,30,(.4,.55,.9))
def mess_front():   # the counter they eat at: 74 cm high, and closed towards you
    reset(22); base(); mat('wood',(.20,.10,.045),.36,.0,scale=9); mat('wood2',(.11,.06,.032),.5,.0,scale=7); world((.03,.025,.02),.5); w=X(124); box(0,-.75,.735,w,.85,.05,M['wood'],.02); box(0,-1.19,.705,w,.03,.07,M['steel'],.01); box(0,-1.02,.35,w-.16,.06,.70,M['wood2'],.01); n=9
    for i in range(n): box((i-(n-1)/2)*(w-.2)/n,-1.06,.38,(w-.2)/n-.05,.03,.52,M['wood'],.012)
    box(0,-1.07,.05,w-.14,.05,.10,M['black'],.01); tube([(-w/2+.1,-1.22,.20),(w/2-.1,-1.22,.20)],.022,M['steel'],smooth=False); [box((i-3)*.72,-1.14,.20,.03,.18,.03,M['steel'],.004) for i in range(7)]
    spot((0,-.6,3.),(0,-.7,0),300,(1.,.66,.34),100,.8,.09); area((3,-3,2),(0,-.7,.4),2,60,(.4,.55,1.)); area((-2,-4,1.6),(0,-1,.4),2.4,40,(1.,.66,.36))

def brief():
    reset(31); base(); world((.006,.012,.024),.6); floor(M['floor'],x=11,y1=9,tile=1.5)
    n=11
    for i in range(n):
        a=math.radians(-74+148*i/(n-1)); r=6.6; x,y=math.sin(a)*r,math.cos(a)*r-.6; o=box(x,y,2.6,1.72,.18,5.4,M[('wall','wall3')[i%2]],.03,(0,0,-a)); f=lambda dx,dy,z,w,d,h,m,b=.01: box(x+math.cos(a)*dx-math.sin(a)*dy,y-math.sin(a)*dx-math.cos(a)*dy,z,w,d,h,m,b,(0,0,-a))
        f(0,.12,1.0,1.5,.06,1.0,M['wall2']); f(0,.12,4.1,1.5,.06,1.2,M['wall3']); f(.8,.12,2.5,.05,.05,4.6,M['bluelo'],0)
        if i%2==0 and i!=5: 
            f(0,.13,2.55,1.3,.05,1.35,M['black'],.02); m=glowm('scr%d'%i,(.10,.34,.7),1.1); f(0,.16,2.55,1.18,.01,1.22,m,0)
            for q in range(7): f(-.35+.1*random.random(),.17,3.0-q*.15,.3+.4*random.random(),.004,.035,M['bluelo'],0)
        elif i!=5:
            for q in range(4): f(0,.14,2.0+q*.33,1.3,.05,.2,M['wall2'],.02); f(.45,.17,2.0+q*.33,.12,.01,.03,M['bluelo' if q%2 else 'warmlo'],0)
    # the shield of the Wardens
    s=[(-.62,3.95),(.62,3.95),(.62,2.95),(0,2.25),(-.62,2.95)]; poly([(x*1.13,(z-3.1)*1.13+3.1) for x,z in s],5.72,.05,M['bluelo'],0); poly(s,5.60,.14,mat('shield',(.03,.10,.26),.3,.8),.03); poly([(0,3.75),(.26,3.3),(0,2.5),(-.26,3.3)],5.52,.08,M['steel'],.02)
    # the table
    cyl(0,2.2,.42,1.05,.84,M['wall3'],n=48,bev=.03); cyl(0,2.2,.88,1.75,.14,M['wall2'],n=64,bev=.03); cyl(0,2.2,.957,1.6,.02,M['black'],n=64)
    for r in(1.66,1.2,.55): tube([(math.cos(i/32*math.tau)*r,2.2+math.sin(i/32*math.tau)*r,.97) for i in range(32)],.014,M['blue'],True)
    for i in range(12): a=i/12*math.tau; box(math.cos(a)*1.72,2.2+math.sin(a)*1.72,.97,.1,.05,.03,M['warmlo' if i%4==0 else 'bluelo'],0,(0,0,a+math.pi/2))
    for r,z in((2.6,5.0),(1.7,5.2)): tube([(math.cos(i/32*math.tau)*r,2.2+math.sin(i/32*math.tau)*r,z) for i in range(32)],.05,M['wall2'],True); tube([(math.cos(i/32*math.tau)*r,2.2+math.sin(i/32*math.tau)*r,z-.05) for i in range(32)],.014,M['bluelo'],True)
    point((0,2.2,1.6),110,(.3,.7,1.),.5); area((0,2.2,5.),(0,2.2,0),2.4,120,(.45,.72,1.)); area((-5,-3,4),(0,2,1),2.5,40,(.4,.55,.9)); area((4.6,1,3.4),(0,2,1),1,55,(1,.62,.32))

def lockers():
    reset(41); base(); mat('lk',(.055,.07,.095),.40,.6); mat('lk2',(.085,.125,.19),.36,.6); world((.01,.012,.016),.5); floor(M['floor'],x=8,y1=4,tile=.75); wall(-8,8,0,5,2.75,[M['wall3'],M['wall']],cell=1.4,vent=.12,seed=4); mat('leather',(.09,.05,.03),.5,0); mat('wood',(.17,.09,.045),.45,0)
    w=.74
    for i in range(6):
        x=(-2.5+i)*w; live=i>3; m=M['lk2' if live else 'lk']; box(x,2.35,1.62,w-.02,.6,2.9,m,.02); box(x,2.03,1.62,w-.10,.04,2.72,m,.015)
        for z in range(6): box(x,2.0,2.42-z*.05,w*.5,.02,.018,M['black'],.003,(.4,0,0))
        box(x,2.0,2.78,w*.72,.02,.19,M['black'],.006); box(x+w*.33,1.985,1.66,.035,.05,.22,M['steel'],.01); box(x,2.0,.55,w*.6,.012,.03,M['black'],0)
    box(0,2.3,.09,w*6+.1,.7,.18,M['dark'],.02); box(0,2.3,3.12,w*6+.1,.7,.1,M['dark'],.02)
    # what they left
    box(-.4,.95,.44,4.3,.36,.06,M['wood'],.015); [box(x,.95,.21,.06,.3,.42,M['steel'],.01) for x in(-2.3,-.4,1.5)]
    for i in range(4):
        for k in(-.09,.09): x=(-2.5+i)*w+k; box(x,1.72,.10,.11,.28,.09,M['black'],.03); cyl(x,1.80,.24,.055,.24,M['black'],bev=.01)
    cyl(-2.0,.95,.53,.05,.12,M['steel']); 
    for i in range(5): box(.55+i*.035,.93+.02*random.random(),.476+i*.002,.07,.10,.002,M['white'],0,(0,0,random.uniform(-.9,.9)))
    box(4.2,2.2,.9,1.3,.8,1.8,M['wall2'],.03); box(4.2,1.78,1.2,1.1,.03,.9,M['black'],.02); box(-4.3,2.3,1.3,1.1,.7,2.6,M['wall3'],.03); [box(-4.3,1.93,.7+q*.5,.9,.03,.4,M['lk'],.02) for q in range(4)]
    pipes(-8,8,2.2,(3.6,3.85),[M['steel'],M['wall2']]); 
    for x in(-2.2,2.2): box(x,1.,4.0,1.7,.2,.07,M['dark'],.01); box(x,1.,3.955,1.6,.09,.02,M['cool'],0); area((x,1.,3.9),(x,1.2,0),1.6,150,(.72,.84,1.),.15); area((x,-.5,3.9),(x*.8,2.2,1.2),1.6,60,(.72,.84,1.),.3)
    spot((1.5,-.4,4.2),(1.5,2.2,1.4),110,(.85,.92,1.),34,.9); area((-4,-4,2.6),(0,2,1.4),2,16,(.4,.5,.75)); area((5,-2,1.4),(1,2,1),1,14,(1,.55,.3))

def sim():
    reset(51); base(); world((.004,.008,.016),.6); floor(M['floor'],x=9,y1=7,tile=1.); wall(-9,9,0,5.6,5.2,[M['wall3'],M['wall']],cell=1.1,vent=.2,lamp=(M['bluelo'],.15),seed=12)
    # the board: X(-2..72), Z(12..52) at y=0 -> further back
    bx0,bx1,bz0,bz1=.15,4.55,2.15,4.55; box((bx0+bx1)/2,4.7,(bz0+bz1)/2,bx1-bx0+.3,.35,bz1-bz0+.3,M['wall2'],.05); box((bx0+bx1)/2,4.51,(bz0+bz1)/2,bx1-bx0,.02,bz1-bz0,glowm('board',(.035,.16,.36),1.),0)
    for i in range(5):
        x=-5.6+i*1.35; y=3.9; cyl(x,y,.12,.62,.24,M['wall3'],n=32,bev=.03); 
        o=cyl(x,y,.95,.55,1.5,M['wall2' if i%2 else 'wall'],n=32,r2=.42,bev=.05); cyl(x,y-.03,1.75,.42,.1,M['dark'],n=32,bev=.03); box(x,y-.46,1.05,.44,.12,.8,M['black'],.06,(-.1,0,0)); box(x,y-.56,.35,.3,.03,.04,M['bluelo' if i!=2 else 'warmlo'],0)
    tube([(-6,3.6,.1),(-3,2.9,.05),(-1,1.2,.04),(-.9,.3,.05)],.03,M['black']); tube([(-6,3.4,.1),(-2.6,2.5,.05),(-1.3,1.,.04),(-1.2,.3,.05)],.02,M['yellow'])
    pipes(-9,9,4.6,(5.1,5.3),[M['steel'],M['wall2']]); box(5.4,3.4,.55,1.2,.8,1.1,M['wall2'],.04); box(5.4,3.1,1.35,.8,.05,.5,M['black'],.02,(-.25,0,0)); box(5.4,3.06,1.35,.7,.01,.4,M['bluelo'],0,(-.25,0,0)); cyl(4.4,2.6,.35,.18,.04,M['dark']); cyl(4.4,2.6,.18,.02,.34,M['steel'])
    area((2.35,4.4,3.3),(1.5,0,.4),4.2,190,(.2,.5,1.),2.3); area((-5,-4,4),(-1,1,1),2.4,22,(.3,.45,.8)); point((-5.6,2.6,2.2),12,(.3,.6,1.))
def simpod():   # his pod, cut open: behind him and in front of him are drawn apart. Feet at 0
    reset(52); base(); world((.02,.035,.06),1.); mat('shell',(.10,.14,.21),.28,.7); 
    n=26; pts=[]
    for i in range(n): a=math.radians(200-i*(200-62)/(n-1)); pts.append((-.62+math.cos(a)*.98,.86+math.sin(a)*1.02))
    inn=[(-.62+(x+.62)*.86,.86+(z-.86)*.87) for x,z in pts][::-1]; poly(pts+inn,.1,.9,M['shell'],.03)
    poly([(-1.45,.12),(1.05,.12),(1.05,.34),(.35,.42),(-.35,.46),(-1.0,.74),(-1.52,.60)],.05,1.,M['wall2'],.03); box(-.1,.5,.06,2.6,1.2,.12,M['wall3'],.03); box(-.2,-.10,.2,1.9,.02,.03,M['bluelo'],0)
    box(1.12,.5,.9,.10,.12,1.6,M['wall2'],.02); box(.98,.45,1.35,.05,.9,.74,M['black'],.02,(0,-.16,0)); box(.945,.45,1.35,.012,.82,.66,glowm('scrn',(.55,.85,1.),7),0,(0,-.16,0)); box(.62,.45,.62,.5,.5,.06,M['wall3'],.02,(0,.25,0))
    area((.88,.4,1.35),(-.8,.2,.9),.7,34,(.5,.8,1.)); area((-2,-3,2.4),(-.3,0,.8),1.4,24,(.4,.55,.9)); area((-.4,2,2.6),(-.6,0,1),1,30,(.35,.6,1.))

def hall():
    reset(61); base(); world((.012,.022,.045),.7); mat('marble',(.10,.13,.19),.10,.2,scale=1.6,var=.08); floor(M['marble'],x=14,y1=12,tile=1.6,line=.02); H=(-5.4,5.4,1.05,4.9); wall(-14,14,0,8,8.4,[M['wall'],M['wall2']],cell=1.8,vent=.04,holes=[H],lamp=(M['bluelo'],.1),seed=6); frame(*H,8.0,M['wall2'],.3,.5,cham=.7)
    for i in(1,2,3,4): box(-5.4+10.8*i/5,8.1,3.,.16,.25,3.9,M['wall2'],.03)
    box(0,7.8,.98,11.4,.7,.1,M['steel'],.03); box(0,7.4,.5,.05,.05,.05,M['steel'],0)
    for y in(6.2,2.8,-.2):
        for k in(-1,1):
            x=k*(4.9+.12*(6.2-y)); cyl(x,y,3.6,.34,7.2,M['wall2'],n=10,bev=.03); cyl(x,y,.14,.52,.28,M['wall3'],n=10,bev=.03); box(x-k*.36,y,3.2,.03,.06,4.6,M['blue'],0)
    mat('cloth',(.02,.09,.28),.8,0.); 
    for k in(-1,1): 
        poly([(k*3.55-.5,5.0),(k*3.55+.5,5.0),(k*3.55+.5,2.1),(k*3.55,1.62),(k*3.55-.5,2.1)],5.4,.03,M['cloth'],0); s=.34; cx,cz=k*3.55,3.9; poly([(cx-s,cz+s),(cx+s,cz+s),(cx+s,cz-s*.6),(cx,cz-s*1.5),(cx-s,cz-s*.6)],5.36,.02,M['steel'],0); poly([(cx,cz+s*.7),(cx+s*.4,cz),(cx,cz-s*1.1),(cx-s*.4,cz)],5.33,.02,M['cloth'],0); box(cx,5.4,5.03,1.2,.06,.06,M['steel'],.01)
    for x in(-2.7,2.7): box(x,3.9,.24,1.7,.45,.08,M['steel'],.02); [box(x+q,3.9,.11,.08,.4,.22,M['wall3'],.01) for q in(-.7,.7)]
    for x in(-2.4,0,2.4): box(x,4,6.6,.5,7,.06,M['cool'],0); 
    area((0,7.6,3),(0,0,.5),9,520,(.35,.6,1.),3.6); area((0,2,6.4),(0,2,0),4,130,(.75,.86,1.)); area((-5,-5,3),(0,2,1),3,30,(.5,.6,.9))

def office():
    reset(71); base(); mat('wood',(.16,.075,.03),.30,0,scale=7); mat('oxide',(.15,.075,.045),.6,0); mat('rug',(.13,.03,.025),.9,0); mat('gold',(.7,.42,.12),.3,1.); world((.03,.017,.01),.5); floor(M['wood'],x=8,y1=6,tile=.9,line=.008); H=(-.05,4.1,1.35,4.15); wall(-8,8,0,5.4,4.4,[M['oxide'],mat('oxide2',(.11,.055,.035),.5,.1)],cell=1.7,vent=0,holes=[H],seed=9); frame(*H,4.1,M['wood'],.14,.3)
    [box(*q,M['black'],0) for q in((-4.2,4.7,2.7,8.1,.05,6),(6.3,4.7,2.7,4.2,.05,6),(2,4.7,.5,8,.05,1.6),(2,4.7,5.2,8,.05,2.))]; box(2.0,4.9,2.7,4.4,.02,3.1,glowm('sunset',(1.,.50,.16),5.5),0)
    for i in range(26): box(2.025,4.32,1.42+i*.108,4.1,.09,.012,M['wood'],0,(.62,0,0))
    for x in(.6,2.0,3.4): tube([(x,4.27,1.35),(x,4.27,4.15)],.006,M['black'],smooth=False)
    box(1.25,1.55,.78,2.6,1.05,.07,M['wood'],.02); box(1.25,1.12,.40,2.5,.05,.74,M['wood'],.015); box(.2,1.6,.4,.35,.9,.72,M['wood'],.01); box(1.0,1.45,.84,.5,.35,.05,M['white'],.004); [box(1.95+.01*i,1.5,.83+i*.035,.42,.3,.03,M[('white','red','wall2')[i%3]],.004,(0,0,.1*i)) for i in range(5)]; cyl(.45,1.4,.84,.05,.05,M['gold']); tube([(.45,1.4,.86),(.42,1.4,1.15),(.62,1.38,1.28)],.012,M['gold']); cyl(.66,1.38,1.26,.09,.1,M['green'] if False else mat('shade',(.02,.10,.05),.3,0),r2=.05); cyl(.66,1.38,1.20,.03,.02,M['warm'])
    box(-3.1,3.9,1.7,1.7,.5,3.4,M['wood'],.02)
    for s in range(5):
        box(-3.1,3.68,.55+s*.62,1.5,.08,.56,M['black'],0); x=-3.8
        while x<-2.45: w=.04+.06*random.random(); h=.3+.16*random.random(); box(x,3.6,.29+s*.62+h/2,w,.2,h,M[random.choice(['red','wall2','oxide','white','wood','cloth' if 'cloth' in M else 'wall'])],.004,(0,random.choice([0,0,0,.12]),0)); x+=w+.006
    for i in range(3): cyl(-3.5+i*.42,3.75,3.52,.05,.2,M['gold'],r2=.09); box(-3.5+i*.42,3.75,3.42,.14,.14,.05,M['wood'],.01)
    box(-1.25,4.28,2.95,1.75,.08,1.25,M['black'],.02); box(-1.25,4.22,2.95,1.62,.01,1.12,glowm('scr',(.03,.10,.16),1.),0); box(-1.25,1.2,.01,3.4,2.6,.02,M['rug'],0)
    area((2.0,4.0,2.8),(-1,-1,0),3.6,60,(1.,.5,.2),2.6); l=D.lights.new('sun','SUN'); l.energy=9; l.color=(1.,.55,.24); l.angle=.01; o=D.objects.new('sun',l); o.rotation_euler=(math.radians(58),0,math.radians(196)); rooms.sc.collection.objects.link(o)
    [setattr(q,'visible_shadow',False) for q in D.objects if q.type=='MESH' and q.data.materials and q.data.materials[0].name=='sunset']; area((-4,-4,3.4),(0,1.5,1),2,22,(.45,.5,.75))
def facade(n,c,lit,warm,sx,sz):
    m=mat(n,c,.6,.1,bump=0,var=0); t=m.node_tree; b=t.nodes['Principled BSDF']; co=t.nodes.new('ShaderNodeTexCoord'); br=t.nodes.new('ShaderNodeTexBrick'); br.offset=0; br.inputs['Scale'].default_value=1; br.inputs['Mortar Size'].default_value=.13; br.inputs['Brick Width'].default_value=sx; br.inputs['Row Height'].default_value=sz; br.inputs['Mortar Smooth'].default_value=0; br.inputs['Bias'].default_value=0
    br.inputs['Color1'].default_value=(1,1,1,1); br.inputs['Color2'].default_value=(0,0,0,1); br.inputs['Mortar'].default_value=(0,0,0,1); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(math.pi/2,0,0); t.links.new(co.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],br.inputs['Vector']); r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=1-lit; r.inputs[2].default_value=1; r.inputs[4].default_value=5; t.links.new(br.outputs[0],r.inputs[0]); mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*warm,1); mx.inputs[7].default_value=(.55,.75,1.,1); wn=t.nodes.new('ShaderNodeTexWhiteNoise'); t.links.new(br.outputs[0],wn.inputs[0]); gt=t.nodes.new('ShaderNodeMath'); gt.operation='GREATER_THAN'; gt.inputs[1].default_value=.8; t.links.new(wn.outputs[0],gt.inputs[0]); t.links.new(gt.outputs[0],mx.inputs[0]); t.links.new(mx.outputs[2],b.inputs['Emission Color']); t.links.new(r.outputs[0],b.inputs['Emission Strength']); return m
def roof():
    reset(81); base(); world((.030,.048,.10),.8); mat('conc',(.10,.11,.14),.75,.05,scale=3); mat('brick',(.07,.055,.06),.8,0)
    zf=Z(78); box(0,1.8,zf-.3,16,5.2,.6,M['conc'],.03); box(0,-.72,zf+.0-.08,16,.22,.20,M['wall2'],.03); box(0,-.80,zf+.03,16,.03,.03,M['steel'],0); box(0,-.9,zf-2,16,.4,3.6,M['brick'],0)
    # air units, a tank, wires, a door
    box(3.3,2.6,zf+.55,1.7,1.2,1.1,M['wall2'],.04); [box(3.3,1.98,zf+.2+i*.11,1.4,.03,.03,M['dark'],0,(.5,0,0)) for i in range(8)]; cyl(3.3,2.6,zf+1.14,.42,.1,M['dark'],n=24); cyl(-3.7,3.0,zf+1.75,.8,1.5,mat('tank',(.13,.075,.05),.7,.1),n=22,bev=.02); cyl(-3.7,3.0,zf+2.7,.86,.45,M['dark'],n=22,r2=.05); [cyl(-3.7+q,3.0+w,zf+.5,.05,1.05,M['dark']) for q in(-.5,.5) for w in(-.5,.5)]
    box(-5.8,3.2,zf+1.1,1.6,1.6,2.2,M['brick'],.02); box(-5.8,2.38,zf+.95,.8,.04,1.8,M['wall3'],.01); box(-5.8,2.3,zf+2.05,.3,.1,.08,M['warm'],0); point((-5.8,2.0,zf+1.9),14,(1,.65,.3))
    tube([(-1.7,3.4,zf),(-1.7,3.4,zf+2.7)],.03,M['dark'],smooth=False); [tube([(-1.7-w,3.4,zf+z),(-1.7+w,3.4,zf+z)],.014,M['dark'],smooth=False) for w,z in((.62,2.5),(.44,2.2),(.3,1.9))]; box(-1.7,3.4,zf+2.74,.07,.07,.07,M['redl'],0); tube([(-1.7,3.4,zf+2.2),(.8,3.2,zf+1.3),(2.6,2.7,zf+1.15)],.008,M['black'])
    F=[facade('f%d'%i,(.012+.006*i,.016+.007*i,.034+.012*i),.34+.05*i,(1.,.62,.26),.42,.62) for i in range(3)]
    for ring,(y0,y1,n,hh) in enumerate(((13,18,15,3.0),(24,34,22,6.6),(46,62,30,12.))):
        for i in range(n): 
            y=random.uniform(y0,y1); hw=PW/U/2*(9+y)/9*1.05; x=-hw+(i+random.random()*.8)*2*hw/n; w=random.uniform(.8,1.7)*hw*2/n; h=hh*random.uniform(.35,1.); zb=-6; dip=.45+.55*min(1,abs(x)/(hw*.55)); top=zf-.6-ring*.35+h*dip*.62; box(x,y,(zb+top)/2,w,w*.8,top-zb,F[ring],0)
            if random.random()>.55: tube([(x,y,top),(x,y,top+.4+ring*.5)],.02+.02*ring,M['dark'],smooth=False); 
            if random.random()>.8: box(x,y,top+.45+ring*.5,.07+.05*ring,.05,.07+.05*ring,M['redl'],0)
    area((4,12,8),(0,2,zf),5,520,(.45,.6,1.)); area((-3,-4,4),(0,1,zf),2,20,(.4,.5,.9)); area((0,30,-3),(0,40,6),30,2600,(1.,.55,.28))
def town(dark):
    reset(91); base(); world((.030,.034,.046) if dark else (.05,.055,.09),.8); mat('mud',(.12,.085,.065),.85,0,scale=4); mat('tin',(.13,.12,.12),.5,.6); mat('mesa',(.10,.058,.045),.9,0,scale=1.2,bump=.6); mat('conc',(.11,.10,.095),.8,0,scale=3); wmat=lambda i:glowm('w%d'%i,((1.,.58,.22),(1.,.68,.36),(1.,.80,.56))[i%3],6.)
    zf=Z(84); box(0,1.4,zf-.25,16,4.4,.5,M['conc'],.03); box(0,-.78,zf-.04,16,.2,.18,M['mud'],.04); box(0,-.9,zf-2,16,.4,3.7,M['mud'],0)
    cyl(-3.4,2.4,zf+.65,.55,1.3,M['tin'],n=20,bev=.02); cyl(-3.4,2.4,zf+1.4,.58,.25,M['tin'],n=20,r2=.08); box(-2.2,2.7,zf+.55,.4,.4,1.1,M['mud'],.02); cyl(-2.2,2.7,zf+1.2,.12,.35,M['dark']); tube([(2.6,2.9,zf),(2.6,2.9,zf+1.9)],.03,M['dark'],smooth=False); tube([(4.9,2.9,zf),(4.9,2.9,zf+1.9)],.03,M['dark'],smooth=False); tube([(2.6,2.9,zf+1.8),(3.75,2.9,zf+1.62),(4.9,2.9,zf+1.8)],.007,M['black'])
    for i,(x,c) in enumerate(((3.0,'red'),(3.45,'white'),(3.95,'wall2'),(4.4,'cream' if 'cream' in M else 'white'))): box(x,2.9,zf+1.4,.34,.012,.5,M[c],0,(0,random.uniform(-.04,.04),0))
    if not dark: cyl(3.2,1.6,zf+.12,.09,.18,M['steel']); cyl(3.2,1.6,zf+.24,.05,.08,M['warm']); point((3.2,1.5,zf+.4),16,(1,.6,.25))
    for ring,(y0,y1,n) in enumerate(((6.5,9.5,11),(12,18,20),(21,32,34),(36,52,44))):
        for i in range(n):
            y=random.uniform(y0,y1); hw=PW/U/2*(9+y)/9*1.05; x=-hw+(i+random.random()*.9)*2*hw/n; w=random.uniform(1.1,2.1); h=random.uniform(1.1,2.8); zb=zf-3.4-ring*.55; d=w*.9; m=M[random.choice(['mud','conc','tin','mud'])]; box(x,y,zb+h/2,w,d,h,m,.02)
            if random.random()>.45: poly([(x-w*.56,zb+h),(x+w*.56,zb+h),(x+w*.1,zb+h+w*.3),(x-w*.1,zb+h+w*.3)],y-d*.55,d*1.1,M['tin'],0)
            else: box(x,y,zb+h+.05,w*1.05,d*1.05,.1,M['tin'],0); cyl(x+w*.2,y,zb+h+.35,.18,.5,M['tin'],n=12) if random.random()>.5 else None
            if not dark:
                for q in range(random.choice([1,2,2,3,4])): box(x-w*.32+w*.64*random.random(),y-d/2-.02,zb+h*random.uniform(.35,.85),.2,.02,.26,wmat(random.randrange(3)),0)
    for x,w,h in((-36,26,8.5),(-13,17,5),(34,28,10.5),(58,26,7),(-60,30,6.5)):
        n=9; pts=[(x-w/2-3,-9)]+[(x-w/2+w*i/n+random.uniform(-.8,.8),h*random.uniform(.90,1.)) for i in range(n+1)]+[(x+w/2+4,-9)]; poly(pts,72,16,M['mesa'],.4)
    if dark: area((6,16,16),(0,8,-2),14,1500,(.55,.62,.85)); area((-3,-4,3),(0,1,zf),2,16,(.5,.55,.8)); area((-20,60,20),(0,70,4),30,9000,(.5,.42,.42))
    else: area((-16,40,7),(0,6,zf-1),20,9000,(1.,.5,.26)); area((4,12,9),(0,3,zf),5,220,(.45,.5,.9)); area((-3,-4,3),(0,1,zf),2,22,(1.,.62,.36))
# ── The cockpit ── one model, seen from two sides. f: forward, s: to his left, u: up, and 0,0,0 is between his hips. The camera is 3.6 m away in both
PITZ,PITD,PITX=.97,3.6,-.35
def pit(part,front):
    """part 0: what is behind him in the picture, 1: what is in front of him"""
    base(); mat('skin',(.030,.055,.30),.30,.35,bump=.05); mat('skin2',(.012,.020,.085),.35,.5); mat('pad',(.022,.026,.036),.62,.05,scale=14); mat('tub',(.060,.078,.115),.45,.5); mat('tub2',(.095,.120,.17),.40,.55); S=[glowm('sb',(.12,.42,1.),1.5),glowm('sw',(1.,.55,.18),1.5),glowm('sg',(.16,1.,.42),1.2)]; glowm('scr1',(.10,.44,.9),2.0); glowm('scr2',(.95,.42,.10),1.6); glowm('line',(.2,.62,1.),5)
    old=set(D.objects); near=lambda s: part==(1 if s<0 else 0) if not front else True
    def side(pts,s0,w,m,b=.012): o=poly([(a,b_) for a,b_ in pts],s0,w,m,b); return o          # a shape in the f,u plane, from s0, w wide
    def cross(pts,f,d,m,b=.012): o=poly([(-a,b_) for a,b_ in pts],0,d,m,b); o.rotation_euler=(0,0,math.radians(90)); o.location=(f+d,0,0); return o   # a shape across, from f, d deep
    def bow(f0,f1,w,z0,z1,r,m,half=None):     # over his head from one sill to the other
        P=[(f0,-w,z0),(f0+(f1-f0)*.45,-w*.96,z0+(z1-z0)*.50),(f0+(f1-f0)*.85,-w*.66,z0+(z1-z0)*.88),(f1,0,z1),(f0+(f1-f0)*.85,w*.66,z0+(z1-z0)*.88),(f0+(f1-f0)*.45,w*.96,z0+(z1-z0)*.50),(f0,w,z0)]; P=P[3:] if half==1 else P[:4] if half==-1 else P; tube(P,r,m)
    back=part==0; W=.56; sill=.30
    # his seat
    if back:
        side([(-.20,-.09),(.34,-.03),(.36,-.13),(-.20,-.22)],-.22,.44,M['pad'],.035); side([(-.15,-.16),(-.33,.66),(-.45,.64),(-.30,-.20)],-.23,.46,M['pad'],.04); side([(-.31,.66),(-.335,.93),(-.45,.92),(-.44,.64)],-.15,.30,M['pad'],.04)
        for k in(-1,1): side([(-.10,-.16),(-.26,.58),(-.36,.56),(-.24,-.18)],k*.235-(.03 if k<0 else 0),.03+.0,M['tub2'],.01); side([(-.13,.30),(-.17,.60),(-.23,.60),(-.19,.28)],k*.185-.03,.06,M['pad'],.02)
        box(-.40,0,.18,.10,.34,1.3,M['tub2'],.02); [box(-.44,k*.12,.40,.06,.05,.9,M['tub2'],.01) for k in(-1,1)]; box(.02,0,-.28,.46,.36,.12,M['tub2'],.02)
        # the wall behind the seat
        cross([(-W,-.52),(W,-.52),(W,.32),(.47,.72),(.30,.98),(-.30,.98),(-.47,.72),(-W,.32)],-.66,.08,M['tub'],.015)
        for k in(-1,1):
            for i,(z,h) in enumerate(((.02,.22),(.27,.20),(.50,.16))): w_=.16 if i<2 else .11; box(-.575,k*(.40 if i<2 else .35),z,.03,w_,h,M['tub2'],.01); [box(-.556,k*(.40 if i<2 else .35)-.045+.045*q,z+h*.25,.01,.026,.012,S[(q+i)%3],0) for q in range(3)]; [box(-.556,k*(.40 if i<2 else .35),z-h*.10-.03*q,.012,w_*.7,.008,M['black'],0) for q in range(3)]
            tube([(-.56,k*.27,.92),(-.52,k*.30,.55),(-.55,k*.275,.1),(-.5,k*.30,-.4)],.016,M['black']); tube([(-.56,k*.24,.94),(-.53,k*.255,.5),(-.55,k*.245,0)],.010,M['yellow' if k>0 else 'red'])
        box(-.57,0,.955,.05,.44,.03,M['yellow'],.005); [box(-.543,-.18+i*.06,.955,.004,.024,.031,M['black'],0) for i in range(7)]
    # the tub: floor, walls, a console on each side with a stick on it
    if back: box(.30,0,-.51,1.9,W*2,.05,M['dark'],0); [box(.62,k*.12,-.40,.05,.12,.16,M['steel'],.01,(0,-.5,0)) for k in(-1,1)]
    for k in(-1,1):
        if not near(k) or front and not back: continue
        if front or k>0: box(.25,k*(W+.015),-.10,1.8,.03,sill*2+.2,M['tub'],.004)
        if not front and k<0: side([(-.30,-.52),(1.0,-.52),(1.0,.02),(.62,.04),(.52,.10),(-.05,.10),(-.30,.02)],-W,.24,M['tub'],.015)
        else: side([(-.30,-.52),(1.0,-.52),(1.0,.12),(-.30,.08)],k*.44-.12,.24,M['tub'],.015)
        c=.105; [box(-.18+i*.115,k*.47,c+.004,.075,.09,.012,M['black'],.003) for i in range(4)]; [box(-.18+i*.115+q*.025-.012,k*.47,c+.013,.014,.05,.006,S[(i+q)%3],0) for i in range(4) for q in(0,1)]
        [(cyl(-.20+i*.05,k*.38,c+.014,.010,.03,M['steel'],n=10)) for i in range(5)]; box(.68,k*.46,c+.01,.20,.13,.02,M['black'],.004); box(.68,k*.46,c+.022,.16,.10,.004,M['scr1' if k>0 else 'scr2'],0)
        # the stick (his hand is on it)
        cyl(.36,k*.275,.115,.045,.03,M['black'],n=20,bev=.006); tube([(.36,k*.275,.12),(.375,k*.27,.18)],.014,M['steel'],smooth=False); cyl(.38,k*.268,.215,.019,.09,M['black'],(0,.18,0),n=14,bev=.006); box(.39,k*.268,.262,.034,.034,.018,M['redl'],.004)
        if front or k>0:
            for i in range(5): box(-.1+i*.2,k*(W-.004),.20,.13,.012,.09,M['tub2'],.004); box(-.1+i*.2,k*(W-.012),.225,.05,.006,.010,S[i%3],0)
    # the desk with the screens. From in front you look over the back of it
    if not front and back or front and not back:
        old2=set(D.objects)
        side([(.80,-.10),(.74,.30),(.80,.44),(.98,.47),(1.24,.40),(1.24,-.50),(.86,-.50)],-W,W*2,M['tub'],.02); side([(.70,.42),(.82,.475),(1.10,.49),(1.16,.44),(.98,.455),(.80,.44)],-.40,.80,M['pad'],.012)
        [box(.752,s,.20,.02,w_,.18,M['black'],.006,(0,-.15,0)) for s,w_ in((-.33,.24),(0,.32),(.33,.24))]; [box(.741,s,.20,.004,w_-.03,.15,M[m],0,(0,-.15,0)) for s,w_,m in((-.33,.24,'scr1'),(0,.32,'scr1'),(.33,.24,'scr2'))]; [box(.735,-.45+i*.06,.345,.02,.03,.016,S[i%3],0,(0,.6,0)) for i in range(16)]
        if not front: box(.80,0,.50,.05,.10,.04,M['black'],.006)
    if front and not back:      # the back of it, and the nose of the ship under it
        [box(1.165,k*.30,.462,.012,.13,.024,M['yellow'],.002) for k in(-1,1)]; [box(1.158,k*.30-.045+i*.03,.462,.004,.012,.025,M['black'],0,(.5,0,0)) for k in(-1,1) for i in range(4)]; box(1.0,0,.492,.10,.20,.03,M['black'],.006); [box(1.052,-.06+i*.04,.494,.004,.022,.010,S[i%3],0) for i in range(4)]
        [box(1.20,k*.50,.40,.10,.06,.05,M['tub2'],.01) for k in(-1,1)]; [box(1.252,k*.50,.405,.004,.035,.012,S[1],0) for k in(-1,1)]
        [box(1.255,-.36+i*.24,.18,.02,.17,.24,M['tub2'],.01) for i in range(4)]; [box(1.27,-.36+i*.24+q*.04-.04,.26,.006,.02,.010,S[(i+q)%3],0) for i in range(4) for q in range(3)]
        for o in set(D.objects)-old2: o.location.z-=.10
        cross([(-.62,-.60),(.62,-.60),(.60,.20),(.42,.33),(-.42,.33),(-.60,.20)],1.30,.05,M['skin2'],.02); side([(1.33,.33),(2.2,.02),(2.2,-.9),(1.33,-.9)],-.50,1.0,M['skin'],.03); [side([(1.36,.34),(2.2,.04),(2.2,.028),(1.36,.322)],k*.30-.012,.024,M['line'],0) for k in(-1,1)]
    # the canopy
    rail=M['tub2']
    for k in(-1,1):
        if not front and not near(k) or front and not back: continue
        q=0 if front or k>0 else -.24      # cut down on your side, so you see his hands
        tube([(-.66,k*W,sill+.02+q),(.55,k*W,sill+.02+q),(1.02,k*W*.95,sill+.10+q)],.026,rail,smooth=False)
        if not q: tube([(-.66,k*(W-.03),sill+.05),(.95,k*(W-.03),sill+.05)],.006,S[0],smooth=False)
    if front: 
        if back: bow(-.62,-.56,W,sill,1.24,.036,rail); bow(-.60,-.54,W-.03,sill,1.205,.007,M['line']); 
        else: bow(1.04,.50,W*.97,sill-.02,1.14,.026,rail)
    else:
        h,q=(1,0) if back else (-1,-.24); bow(-.62,-.56,W,sill+q,1.24,.034,rail,h); bow(1.02,.50,W*.97,sill+.10+q,1.14,.024,rail,h)
    if back: tube([(-.56,0,1.24),(0,0,1.28),(.50,0,1.14)],.018,rail); [box(-.30,k*.10,1.262,.12,.05,.02,M['black'],.005) for k in(-1,1)]
    # the ship around it
    if not front:
        if back:   # cut open, so you see what is under the skin
            side([(-3.4,.80),(-1.6,1.10),(-.62,1.22),(-.62,1.13),(-1.6,1.01),(-3.4,.71)],-.45,1.0,M['skin'],.02); side([(-3.4,.705),(-1.6,1.005),(-.64,1.125),(-.64,1.11),(-1.6,.99),(-3.4,.69)],-.452,.02,M['line'],0)
            box(-2.1,.62,.1,2.9,.06,2.4,M['tub'],0); wall(-3.4,-.68,-.8,.98,.50,[M['tub2'],M['tub'],M['wall3']],cell=.42,dep=.06,vent=.25,lamp=(M['bluelo'],.3),seed=8)
            for i,(x,w_) in enumerate(((-.86,.05),(-1.34,.06),(-1.95,.07))): box(x,.1,.1,w_,.9,2.0,M['wall3'],.01); box(x,-.36,.1,w_+.03,.03,1.9,M['steel'],.005)
            cyl(-1.10,.12,.36,.15,.30,M['steel'],(math.pi/2,0,0),24,bev=.02); cyl(-1.10,-.04,.36,.10,.02,M['black'],(math.pi/2,0,0),24); box(-1.64,.12,.60,.36,.4,.24,M['wall2'],.02); [box(-1.75+i*.07,-.085,.66,.035,.01,.02,S[i%3],0) for i in range(4)]; box(-1.64,.12,.20,.40,.42,.36,M['tub2'],.02); [box(-1.64,-.095,.12+i*.05,.3,.01,.018,M['black'],0) for i in range(5)]
            for r,m,z in((.022,'black',.86),(.016,'yellow',.80),(.020,'red',.74),(.026,'steel',-.02)): tube([(-3.4,-.10,z-.1),(-2.2,-.14,z-.03),(-1.4,-.10,z+.02),(-.70,-.02,z)],r,M[m])
            side([(1.16,.44),(1.9,.24),(3.2,-.02),(3.2,-.10),(1.9,.16),(1.16,.36)],-.45,1.0,M['skin'],.02); side([(1.18,.355),(1.9,.155),(3.2,-.105),(3.2,-.12),(1.9,.14),(1.18,.34)],-.452,.02,M['line'],0); box(2.2,.62,-.45,2.1,.06,1.1,M['tub'],0); [box(1.40+i*.34,.1,-.02-i*.07,.26,.4,.22,M['tub2' if i%2 else 'wall3'],.015) for i in range(4)]; [box(1.33+i*.34+q*.06,-.105,.03-i*.07,.03,.01,.016,S[(i+q)%3],0) for i in range(4) for q in range(3)]; tube([(1.2,-.12,.22),(1.7,-.14,.06),(2.6,-.14,-.12)],.018,M['yellow']); tube([(1.2,-.12,.17),(1.7,-.14,.0),(2.6,-.14,-.2)],.022,M['black'])
        else: side([(-3.4,-1.4),(3.4,-1.4),(3.4,-.30),(1.0,-.18),(.62,-.12),(-.30,-.12),(-.66,-.16),(-3.4,-.20)],-W-.06,.05,M['skin'],.015); side([(-3.4,-.225),(-.66,-.185),(-.30,-.145),(.62,-.145),(1.0,-.205),(3.4,-.325),(3.4,-.345),(1.0,-.225),(.62,-.165),(-.30,-.165),(-.66,-.205),(-3.4,-.245)],-W-.066,.01,M['line'],0)
    elif back:   # the shoulders of the ship, going back from the cockpit, and the spine behind him
        cross([(-.60,-.6),(.60,-.6),(.62,.28),(.40,.86),(.20,1.10),(-.20,1.10),(-.40,.86),(-.62,.28)],-2.6,1.9,M['skin2'],.04)
        for k in(-1,1):
            P=[(k*.60,.26),(k*1.10,.20),(k*2.3,-.08),(k*3.0,-.28),(k*3.0,-.44),(k*1.2,-.32),(k*.60,-.7)]; cross(P if k<0 else P[::-1],-1.7,1.5,M['skin'],.03); Q=[(k*.66,.268),(k*1.10,.214),(k*2.3,-.066),(k*2.3,-.078),(k*1.10,.200),(k*.66,.252)]; cross(Q if k<0 else Q[::-1],-.215,.02,M['line'],0)
            box(-.9,k*1.25,.32,1.2,.52,.34,M['skin2'],.06); box(-.29,k*1.25,.32,.02,.42,.24,M['black'],.03); [box(-.275,k*1.25,.24+i*.055,.012,.40,.010,M['steel'],0) for i in range(4)]; box(-.27,k*1.25,.445,.01,.44,.012,M['line'],0)
    # light: the screens from below, the sky from above, something cold behind him
    area((.66,0,.24),(-.2,0,.6),.5,5.5,(.35,.70,1.)); area((.9,-.2,2.3),(-.1,0,.2),1.4,95,(.62,.76,1.)); area((-1.5,-1.6,2.2),(-.7,.2,.2),1.1,46,(.45,.60,.95)); area((1.4,-2.2,1.0),(.2,.3,.1),1.6,34,(.55,.66,.95)); 
    if front: area((3.2,-1.,1.5),(-.4,0,.3),1.4,85,(.62,.72,1.)); area((-.45,0,1.6),(-.6,0,.4),.5,10,(.4,.65,1.))
    e=D.objects.new('pit',None); rooms.sc.collection.objects.link(e)
    for o in list(D.objects):
        if o not in old and o is not e and o.parent is None: o.parent=e
    if front: e.rotation_euler=(0,0,-math.pi/2); e.location=(0,PITD-9,PITZ)
    else: e.location=(PITX,PITD-9,PITZ)
def cockpit(): reset(101); world((.02,.028,.05),.7); pit(0,False)
def cockpit_front(): reset(102); world((.02,.028,.05),.7); pit(1,False)
def front(): reset(131); world((.02,.028,.05),.7); pit(0,True)
def front_front(): reset(132); world((.02,.028,.05),.7); pit(1,True)
def shop():      # Lantern dock: where the Vengeance is made
    reset(111); base(); mat('rust',(.16,.075,.04),.7,.3,scale=5); mat('green1',(.05,.10,.07),.5,.4); world((.012,.011,.014),.6); floor(M['floor'],x=10,y1=8,tile=1.1); H=(1.7,5.9,1.0,3.7); wall(-9,9,0,6,6.,[M['wall3'],mat('rust2',(.085,.05,.035),.75,.3,scale=5),M['wall3'],mat('gr2',(.045,.055,.05),.6,.4)],cell=1.3,vent=.14,holes=[H],lamp=(M['warmlo'],.12),seed=15); frame(*H,5.7,M['rust'],.22,.4)
    [box(1.7+4.2*i/3,5.8,2.35,.1,.2,2.7,M['rust'],.02) for i in(1,2)]
    # a gantry with chains, benches, tools on the wall
    box(0,2.6,5.0,14,.3,.32,M['yellow'],.03); [box(-6.5+i*.5,2.44,5.0,.22,.02,.30,M['black'],0,(0,.6,0)) for i in range(27)]; box(-1.6,2.6,4.72,.7,.5,.3,M['wall2'],.03)
    for x in(-2.5,-.7,2.6): 
        for i in range(22): tube([(x+math.cos(q)*.028,2.6+(math.sin(q)*.028 if i%2 else 0),4.7-i*.07+(math.sin(q)*.045 if i%2==0 else math.cos(q)*.0+0)) for q in [w/8*math.tau for w in range(8)]],.008,M['steel'],True) if False else cyl(x,2.6,4.8-i*.075,.022 if i%2 else .034,.06,M['steel'],n=8)
    box(-4.6,4.6,.92,3.2,.9,.08,M['rust'],.02); [box(-4.6+k*1.4,4.6,.45,.1,.8,.9,M['wall3'],.01) for k in(-1,1)]; box(-4.6,5.75,2.2,3.,.06,1.4,M['wall3'],.01)
    for i in range(14): x=-5.9+i*.2; h=.25+.4*random.random(); box(x,5.68,2.75-h/2,.045,.03,h,M[random.choice(['steel','steel','red','yellow'])],.01,(0,random.uniform(-.06,.06),0))
    for i in range(6): crate(-5.7+i*.45,4.5,.96,.25+.1*random.random(),.15+.2*random.random(),.3,M[random.choice(['red','wall2','green1'])],M['dark'],random.random()*.4)
    crate(4.4,3.8,0,1.1,.9,.9,M['rust'],M['dark'],.2); crate(4.5,3.9,.9,.7,.5,.6,M['green1'],M['dark'],-.2); cyl(5.4,2.8,.5,.3,1.,M['red'],bev=.02); cyl(5.0,2.6,.5,.3,1.,M['yellow'],bev=.02); cyl(-5.9,1.8,.45,.42,.9,M['wall2'],n=20); [tube([(-5.9+math.cos(a/16*math.tau)*.4,1.8+math.sin(a/16*math.tau)*.4,.92+z*.05) for a in range(16)],.025,M['black'],True) for z in range(3)]
    for i in range(9): box(random.uniform(-2.8,2.8),random.uniform(.6,2.),.03,random.uniform(.1,.35),random.uniform(.08,.3),.05,M[random.choice(['steel','wall2','dark'])],.01,(0,0,random.random()*3))
    tube([(-4,4,.05),(-2.4,2.4,.04),(-1.2,2.7,.04),(-.3,1.9,.04)],.025,M['black']); tube([(5,3,.05),(3,1.9,.04),(1.6,2.4,.04),(.9,1.6,.04)],.025,M['red'])
    for x,z,a in((-2.9,2.7,1.),(2.9,2.7,-1.)): 
        tube([(x,1.6,0),(x,1.6,z)],.03,M['yellow'],smooth=False); box(x,1.5,z+.1,.42,.12,.28,M['yellow'],.02,(0,0,a*.5)); box(x+a*.03,1.42,z+.1,.34,.02,.2,M['warm'],0,(0,0,a*.5)); spot((x+a*.1,1.3,z+.1),(a*.2,2.4,1.2),1100,(1.,.74,.45),95,.7,.08); spot((x+a*.1,1.3,z+.1),(a*-1.2,5.6,2.2),700,(1.,.74,.45),110,.8,.08)
    area((3.8,5.6,2.4),(0,0,1),4,260,(.35,.5,1.),2.4); area((0,1.5,5.8),(0,3,0),5,160,(1.,.78,.55)); area((-4,-5,4),(0,2,1),2.4,80,(.45,.5,.8))
def bridge():    # the command ship: everybody is looking the same way
    reset(121); base(); world((.006,.01,.02),.6); floor(M['floor'],x=12,y1=12,tile=1.4); H=(-7.6,7.6,1.3,5.6)
    wall(-14,14,0,9,9.5,[M['wall'],M['wall3']],cell=2,vent=.05,holes=[H],seed=17); frame(*H,9.0,M['wall3'],.4,.6,cham=1.5); [poly([(x-.09,1.3),(x+.09,1.3),(x*1.12+.09,5.6),(x*1.12-.09,5.6)],9.1,.3,M['wall3'],.03) for x in(-4.4,-1.5,1.5,4.4)]
    for s,(y,z,xs) in enumerate(((6.6,0,(-4.4,-2.2,0,2.2,4.4)),(4.2,.0,(-5.0,-2.9,2.9,5.0)))):
        for x in xs:
            box(x,y,z+.5,1.5,.6,1.0,M['wall2'],.05); box(x,y+.1,z+1.18,1.3,.05,.42,M['black'],.03,(-.3,0,0)); box(x,y+.06,z+1.19,1.18,.01,.32,glowm('s%d'%(s*7+int(x*3)),(.12,.42,.8) if random.random()>.25 else (.9,.4,.12),2.4),0,(-.3,0,0)); [box(x-.5+i*.2,y-.31,z+.75,.12,.01,.02,M['bluelo' if i%3 else 'warmlo'],0) for i in range(6)]
            # the crew: only backs and heads
            cyl(x,y-.75,z+.95,.17,.5,M['black'],n=14,r2=.21,bev=.05); cyl(x,y-.75,z+1.36,.10,.24,M['black'],n=14,r2=.09,bev=.05); box(x,y-1.0,z+.75,.46,.12,.75,M['wall3'],.05); cyl(x,y-.8,z+.2,.05,.4,M['steel'])
    for k in(-1,1): 
        box(k*6.4,1.8,1.6,.5,3.4,3.2,M['wall2'],.06); box(k*6.12,1.8,1.7,.02,2.6,1.6,glowm('side',(.08,.28,.55),1.3),0); [box(k*6.1,.8+i*.45,1.2+.3*(i%3),.01,.3,.04,M['bluelo'],0) for i in range(6)]
        tube([(k*5.5,8.8,6.4),(k*5.0,4,6.2),(k*5.4,-2,6.4)],.09,M['wall2']); tube([(k*5.4,8.8,6.3),(k*4.9,4,6.08),(k*5.3,-2,6.3)],.02,M['blue'])
    for i in range(3): tube([(-1.7,2.6-i*.0,.0),(-1.7,2.6,.95)],.02,M['steel'],smooth=False)
    tube([(-6,2.7,.95),(6,2.7,.95)],.028,M['steel'],smooth=False); [tube([(x,2.7,0),(x,2.7,.95)],.016,M['steel'],smooth=False) for x in[-5.4+i*1.2 for i in range(10)]]
    area((0,8.8,3.4),(0,0,1),12,460,(.4,.6,1.),4); area((0,4,6),(0,4,0),3,60,(.5,.7,1.)); area((-5,-4,4),(0,2,1),2,20,(.45,.55,.9)); area((5,-2,2),(0,2,1),1,16,(1,.55,.3))
O=dict(front=dict(mist=(.03,.05,.10),mk=.12,near=4.4,far=8,bloom=.35),front_front=dict(mk=0,bloom=.3),crates=dict(mk=0,bloom=.2),bay=dict(mist=(.045,.085,.17),mk=.32,near=12,far=25,bloom=.45),mess=dict(mist=(.12,.085,.06),mk=.18,near=10,far=15,bloom=.45),mess_front=dict(mk=0,bloom=0,expo=.8),brief=dict(mist=(.03,.09,.17),mk=.30,near=10,far=16,bloom=.55),lockers=dict(mist=(.07,.085,.11),mk=.12,near=10,far=13,bloom=.4),sim=dict(mist=(.02,.07,.16),mk=.30,near=11,far=15,bloom=.45),simpod=dict(mk=0,bloom=.5),hall=dict(mist=(.06,.12,.25),mk=.38,near=10,far=19,bloom=.5),office=dict(mist=(.28,.13,.05),mk=.16,near=10,far=14,bloom=.45),roof=dict(mist=(.045,.075,.17),mk=.50,near=16,far=90,bloom=.4),town=dict(mist=(.17,.095,.10),mk=.52,near=14,far=85,bloom=.45),town_dark=dict(mist=(.052,.058,.078),mk=.62,near=13,far=80,bloom=.2),cockpit=dict(mk=0,bloom=.35),cockpit_front=dict(mk=0,bloom=.3),shop=dict(mist=(.10,.075,.06),mk=.24,near=10,far=16,bloom=.45),bridge=dict(mist=(.03,.06,.13),mk=.34,near=11,far=20,bloom=.45))
if __name__=='__main__':
    out,scale,spp=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]); os.makedirs(out,exist_ok=True)
    for n in sys.argv[4:]:
        t=time.time()
        try: (town(n=='town_dark') if n.startswith('town') else globals()[n]()); render(n,out,scale,spp,**O[n]); print(n,round(time.time()-t,1),flush=True)
        except Exception as e:
            import traceback; traceback.print_exc()
