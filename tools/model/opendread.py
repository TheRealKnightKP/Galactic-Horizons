# textures of the Dreadnaught: bone stays bone (mottled, no steel plates on it), and a second one for the body, without the ribs that are modelled now
import cv2, numpy as np
D='/home/claude/galactic-horizons/tools/model/drawings/'; a=cv2.imread(D+'Dreadnaught_body.png',-1); T=cv2.imread('/home/claude/foe3d/tex/Dreadnaught_body.png',-1); H,W=T.shape[:2]; E=lambda n:cv2.getStructuringElement(2,(n,n)); K=W/640
A=cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC); f=A[...,:3].astype(int); b,g,r=f[...,0],f[...,1],f[...,2]; bone=((abs(r-237)<34)&(abs(g-202)<34)&(abs(b-155)<44)).astype(np.uint8); red=((r>105)&(g<60)&(b<60)&(r-g>60))
rs=np.random.RandomState(4); n=sum(cv2.resize(rs.rand(H//s+2,W//s+2).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)*w for s,w in ((int(40*K),.45),(int(13*K),.35),(int(4*K),.2)))
d=cv2.distanceTransform(cv2.morphologyEx(bone,cv2.MORPH_CLOSE,E(int(5*K)|1)),cv2.DIST_L2,5)/K; m=(1-.42*np.exp(-d/3.2))*(.80+.36*n); pit=(cv2.resize(rs.rand(int(H/K),int(W/K)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)>.93); m=np.where(pit,m*.80,m)
c=np.array([128,176,214],float)[None,None]*m[...,None]*np.array([1,1,1]); c[...,0]*=.92-.12*n; o=T.copy(); k=cv2.GaussianBlur(bone.astype(np.float32),(0,0),.5*K)[...,None]; o[...,:3]=(o[...,:3]*(1-k)+c.clip(0,255)*k).astype(np.uint8); cv2.imwrite('/home/claude/foe3d/tex/Dreadnaught_body.png',o)
reg=np.zeros((480,640),np.uint8); cv2.fillPoly(reg,[np.array([[222,165],[335,142],[430,141],[500,151],[545,166],[560,186],[585,240],[222,240]])],1); reg|=reg[::-1]; f=a[...,:3].astype(int); b,g,r=f[...,0],f[...,1],f[...,2]; flesh=(abs(r-231)<26)&(abs(g-101)<26)&(abs(b-74)<30); rd=(r>105)&(g<60)&(r-g>60); q=a.copy(); q[(reg>0)&~flesh&~rd]=(74,101,231,255); cv2.imwrite(D+'Dreadnaught_open.png',q)

def darker():                                                    # after detail.py: raw meat, not pink paint
    p='/home/claude/foe3d/tex/Dreadnaught_open.png'; t=cv2.imread(p,-1).astype(float); t[...,:3]=(t[...,:3]*np.array([.50,.53,.62])).clip(0,255); cv2.imwrite(p,t.astype(np.uint8))
import sys
if len(sys.argv)>1: darker()
