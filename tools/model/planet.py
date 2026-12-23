# a world without a seam: noise on the ball itself. Colour, clouds, and the lights of its cities
import numpy as np, cv2
W,H=3072,1536; lat=(np.arange(H)+.5)/H*np.pi; lon=(np.arange(W)+.5)/W*2*np.pi; X=np.outer(np.sin(lat),np.cos(lon)); Z=np.outer(np.sin(lat),np.sin(lon)); Y=np.outer(np.cos(lat),np.ones(W)); rng=np.random.default_rng(11); P=rng.random((64,64,64)).astype(np.float32)
def n3(x,y,z):
    i,j,k=[np.floor(v).astype(int) for v in(x,y,z)]; f=[(v-np.floor(v)).astype(np.float32) for v in(x,y,z)]; u,v,w=[t*t*(3-2*t) for t in f]; g=lambda a,b,c:P[(i+a)&63,(j+b)&63,(k+c)&63]
    return ((g(0,0,0)*(1-u)+g(1,0,0)*u)*(1-v)+(g(0,1,0)*(1-u)+g(1,1,0)*u)*v)*(1-w)+((g(0,0,1)*(1-u)+g(1,0,1)*u)*(1-v)+(g(0,1,1)*(1-u)+g(1,1,1)*u)*v)*w
def fbm(s,o,n=7,warp=0):
    x,y,z=X*s+o,Y*s+o*1.7,Z*s+o*.6; a=.5; r=0
    if not isinstance(warp,int): x=x+warp; z=z+warp*.7
    for _ in range(n): r=r+n3(x,y,z)*a; a*=.5; x,y,z=x*2.03,y*2.03,z*2.03
    return r
w1=fbm(3,20,4)*1.6; h=fbm(2.6,5,8,w1); L=np.clip((h-.515)*26,0,1); dry=fbm(6,33,5); s=lambda *c:np.array(c,np.float32)
sea=s(10,38,82)*(1-np.clip((h-.38)*6,0,1))[...,None]+s(24,92,132)*np.clip((h-.38)*6,0,1)[...,None]; k=np.clip((dry-.42)*5,0,1)[...,None]; land=s(44,82,40)*(1-k)+s(134,112,72)*k; land=land*(.72+.6*fbm(18,3,5))[...,None]; ice=np.clip((np.abs(Y)-.86+.1*dry)*12,0,1)[...,None]
C=sea*(1-L[...,None])+land*L[...,None]; C=C*(1-ice)+s(228,236,245)*ice; cv2.imwrite('p_col.jpg',C[...,::-1].clip(0,255),[1,92])
w2=fbm(2.2,50,5)*3.2; c=fbm(4.2,70,8,w2); cl=np.clip((c-.49)*5.2,0,1)**1.1; cv2.imwrite('p_cloud.jpg',(cl*255),[1,92])
mask=np.clip((fbm(22,8,5)-.45)*6,0,1)*(L>.6)*(1-ice[...,0]); CW,CH=8192,4096; c8=np.zeros((CH,CW),np.float32); N=2600000; u=rng.random(N); v=np.arccos(1-2*rng.random(N))/np.pi; q=mask[(v*H).astype(int)%H,(u*W).astype(int)%W]; clump=fbm(90,2,3)[(v*H).astype(int)%H,(u*W).astype(int)%W]; keep=rng.random(N)<q*np.clip((clump-.36)*4,0,1)**1.5*.55; np.maximum.at(c8,((v[keep]*CH).astype(int),(u[keep]*CW).astype(int)),(.25+.75*rng.random(keep.sum())**3)); c8=np.clip(cv2.GaussianBlur(c8,(0,0),.75)*3.6,0,1); cv2.imwrite('p_city.jpg',(c8*255).astype(np.uint8),[1,90])
cv2.imwrite('/tmp/p.jpg',cv2.resize((C*(1-cl[...,None])+245*cl[...,None])[...,::-1].clip(0,255),(1536,768)))
