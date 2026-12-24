# the world of the opening from straight above: land and sea, its clouds, the lights of its cities. Flat, no ball
import numpy as np, cv2
W,H=6144,3072; rng=np.random.default_rng(23)
def fbm(cell,n,seed,wx=None,wy=None,gain=.5):
    r=np.random.default_rng(seed); o=np.zeros((H,W),np.float32); a=1; t=0
    for i in range(n):
        gw,gh=max(2,int(W/cell)+3),max(2,int(H/cell)+3); g=cv2.resize(r.random((gh,gw)).astype(np.float32),(int(gw*cell),int(gh*cell)),interpolation=cv2.INTER_CUBIC)[int(cell):int(cell)+H,int(cell):int(cell)+W]; o+=g*a; t+=a; a*=gain; cell/=2
        if cell<2: break
    o/=t
    if wx is not None: X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32)); o=cv2.remap(o,X+wx,Y+wy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    return o
s=lambda *c:np.array(c,np.float32); st=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1))
wx,wy=(fbm(520,5,1)-.5)*620,(fbm(520,5,2)-.5)*620; h=fbm(1100,10,3,wx,wy,.52); L=st(.500,.506,h)
dry=fbm(700,7,4,wx*.6,wy*.6); rid=1-np.abs(fbm(260,8,5,wx*.4,wy*.4,.55)-.5)*4; hh=h*900+np.clip(rid,0,1)**2*70*st(.51,.60,h); gx=cv2.Sobel(hh,cv2.CV_32F,1,0,ksize=3); gy=cv2.Sobel(hh,cv2.CV_32F,0,1,ksize=3); sh=np.clip(1-(gx*.7+gy*.7)*.055,.45,1.6)
sea=s(8,30,66)+(s(22,96,128)-s(8,30,66))*(st(.40,.50,h)**2)[...,None]; k=st(.40,.60,dry)[...,None]; land=s(38,72,38)*(1-k)+s(142,116,76)*k; snow=st(.62,.70,h+np.clip(rid,0,1)*.05)[...,None]; land=land*(.72+.56*fbm(60,6,6))[...,None]; land=land*(1-snow)+s(232,238,246)*snow; land*=sh[...,None]
C=sea*(1-L[...,None])+land*L[...,None]; cv2.imwrite('g_col.jpg',C[...,::-1].clip(0,255),[1,93])
w2,w3=(fbm(900,5,7)-.5)*1500,(fbm(900,5,8)-.5)*1500; c=fbm(620,10,9,w2,w3,.56); c2=fbm(150,8,10,w2*.5,w3*.5,.6); big=st(.50,.66,c); cl=np.clip(big*1.0+(c2-.5)*2.6*(.25+big)-.12,0,1)**1.25; cl*=.96; hs=cv2.GaussianBlur(cl,(0,0),3); sx=cv2.Sobel(hs,cv2.CV_32F,1,1,ksize=5); r=np.clip(.86-sx*.0-(cv2.Sobel(hs,cv2.CV_32F,1,0,ksize=5)+cv2.Sobel(hs,cv2.CV_32F,0,1,ksize=5))*.16,.45,1.15)
cv2.imwrite('g_cloud.jpg',np.dstack([cl*0,(r/1.15)*255,cl*255]).clip(0,255),[1,94])
# cities: towns in clumps, roads between the ones that are close
P=[]; tries=0
while len(P)<430 and tries<90000:
    tries+=1; x,y=int(rng.random()*W),int(rng.random()*H)
    if h[y,x]<.507 or snow[y,x,0]>.3 or rng.random()>(1.25-st(.507,.56,h[y,x]))**2*.9: continue
    if any((x-a)**2+(y-b)**2<55**2 for a,b,_ in P): continue
    P.append((x,y,rng.random()**3*1.0+.18))
N=np.zeros((H,W),np.float32); dots=[]
for x,y,z in P:
    n=int(80+1500*z*z); r=14+62*z; ang=rng.random(n)*6.283; arm=rng.integers(4,8); snap=np.where(rng.random(n)<.5,np.round(ang/(6.283/arm))*(6.283/arm)+rng.normal(0,.05,n)+x,ang); d=np.abs(rng.normal(0,1,n))**1.25*r*.62; dots.append(np.c_[x+np.cos(snap)*d,y+np.sin(snap)*d,np.clip(1.15-d/r*.5,.15,1)*(.35+.65*rng.random(n)**2)])
for i,(x,y,z) in enumerate(P):
    for a,b,w in sorted(P,key=lambda q:(q[0]-x)**2+(q[1]-y)**2)[1:4]:
        D=((a-x)**2+(b-y)**2)**.5
        if D>330: continue
        n=int(D/3.2); t=np.linspace(0,1,n); bend=rng.normal(0,.10)*D; nx,ny=-(b-y)/D,(a-x)/D; dots.append(np.c_[x+(a-x)*t+nx*bend*np.sin(t*3.14)+rng.normal(0,.8,n),y+(b-y)*t+ny*bend*np.sin(t*3.14)+rng.normal(0,.8,n),.10+.28*rng.random(n)])
Q=np.vstack(dots); q=(Q[:,0]>=0)&(Q[:,0]<W-1)&(Q[:,1]>=0)&(Q[:,1]<H-1); Q=Q[q]; q=h[Q[:,1].astype(int),Q[:,0].astype(int)]>.5035; Q=Q[q]; np.maximum.at(N,(Q[:,1].astype(int),Q[:,0].astype(int)),Q[:,2].astype(np.float32))
N=np.clip(cv2.GaussianBlur(N,(0,0),.8)*3.6+cv2.GaussianBlur(N,(0,0),9)*2.6,0,1); cv2.imwrite('g_city.jpg',N*255,[1,92]); print(len(P),len(Q),L.mean())
o=C*(1-cl[...,None])+245*(cl*r)[...,None]; cv2.imwrite('/tmp/g.jpg',cv2.resize(np.vstack([o[...,::-1],C[...,::-1]*.12+N[...,None]*s(120,190,255)]).clip(0,255),(1536,1536),interpolation=cv2.INTER_AREA))
