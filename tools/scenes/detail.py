# detail.py out files... : plates, seams, wear, dirt in the corners and glowing metal around the molten lines, put on top of the drawn ships. Shape, outline and colours stay the artist's
import sys, os, numpy as np, cv2
A='/home/claude/galactic-horizons/assets/'
def vnoise(h,w,fx,fy,seed):
    r=np.random.RandomState(seed); g=r.rand(int(h/fy)+3,int(w/fx)+3).astype(np.float32); Y,X=np.mgrid[0:h,0:w].astype(np.float32); return cv2.remap(g,X/fx+.5,Y/fy+.5,cv2.INTER_CUBIC)
def go(name,out,molten=None):
    src=cv2.imread(A+name,cv2.IMREAD_UNCHANGED); H,W=src.shape[:2]; al=src[...,3]; img=src[...,:3].copy(); solid=al>110; f=img.astype(np.float32); B,G,R=f[...,0],f[...,1],f[...,2]; lum=.3*R+.59*G+.11*B
    yel=((R>175)&(G>150)&(B<165)&(R-B>70)&solid).astype(np.uint8); fat=cv2.morphologyEx(yel,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))); thin=((yel>0)&(cv2.dilate(fat,np.ones((5,5)))==0)).astype(np.uint8)
    red=(R>150)&(G<140)&(B<110)&solid; veins=thin.sum()>300 and red.sum()>solid.sum()*.12
    base=cv2.inpaint(img,cv2.dilate(thin,np.ones((3,3),np.uint8)),3,cv2.INPAINT_TELEA) if veins else img.copy()
    sm=cv2.pyrMeanShiftFiltering(base,5,18); q=(sm//20).astype(np.int32); key=q[...,0]*10000+q[...,1]*100+q[...,2]; key[~solid]=-1; dl=(.3*sm[...,2]+.59*sm[...,1]+.11*sm[...,0]); key[(dl<30)&solid]=-2
    lab=np.zeros((H,W),np.int32); n=1
    for k in np.unique(key):
        if k<0: continue
        m=(key==k).astype(np.uint8); c,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=4)
        for i in range(1,c):
            if st[i,4]>140: lab[l==i]=n; n+=1
    M=np.ones((H,W),np.float32); Y,X=np.mgrid[0:H,0:W].astype(np.float32); inner=np.zeros((H,W),np.uint8)
    for i in range(1,n):
        ys,xs=np.nonzero(lab==i); a=len(ys)
        if a<140: continue
        cx,cy=xs.mean(),ys.mean(); cyf=cy if cy<=H/2 else H-1-cy; sd=int(cx/7)*131+int(cyf/7)*17+a//60; r=np.random.RandomState(sd%99991); C=np.cov(np.stack([xs-cx,ys-cy])); w,v=np.linalg.eigh(C+np.eye(2)*1e-3); ax=v[:,1]; ax=ax if ax[0]>=0 else -ax
        if w[1]<w[0]*1.6 or abs(ax[0])>.97: ax=np.array([1.,0.])
        u=(xs-cx)*ax[0]+(ys-cy)*ax[1]; t=-(xs-cx)*ax[1]+(ys-cy)*ax[0]; t=t if cy<=H/2 else -t
        sv=float(np.clip(np.sqrt(a)/2.4,16,40)); su=sv*r.uniform(1.5,2.3); o=r.rand(); row=np.floor(t/sv+o); fv=(t/sv+o)-row; ju=(np.abs(np.sin(row*12.9898+sd%77))*.9)%1; cu=u/su+ju; col=np.floor(cu); fu=cu-col; dv=np.minimum(fv,1-fv)*sv; du=np.minimum(fu,1-fu)*su; tone=(np.sin(row*78.233+col*37.719+sd%91)*43758.5453)%1; keep=((np.sin(row*3.3+col*91.7+sd%53)*9631.7)%1)<.55
        m=1+(tone-.5)*.24; s=np.minimum(dv,np.where(keep,du,9)); m*=1-.38*np.clip(1.5-s,0,1); m*=1+.17*((s>1.4)&(s<2.8)); 
        if a>1500: rv=np.hypot(np.minimum(fu,1-fu)*su-3.6,np.minimum(fv,1-fv)*sv-3.6)<1.05; m*=np.where(rv&keep,.72,1)
        M[ys,xs]*=m; inner[ys,xs]=1
    d=cv2.distanceTransform(inner,cv2.DIST_L2,5); n1=vnoise(H,W,26,5,5); n2=vnoise(H,W,9,9,6); n3=vnoise(H,W,60,40,7); n1=np.where(Y<H/2,n1,n1[::-1]); n2=np.where(Y<H/2,n2,n2[::-1]); n3=np.where(Y<H/2,n3,n3[::-1])
    I=inner>0; M[I]*=(1-.26*np.exp(-d/3.6)+.17*np.exp(-((d-3.2)/1.1)**2)*(n2>.55))[I]; M[I]*=(1+(n1-.5)*.17+(n3-.5)*.16)[I]
    sym=np.mean(np.abs(al.astype(np.int16)-al[::-1].astype(np.int16)))<9
    if sym: M=np.where(Y<H/2,M,M[::-1])
    o=base.astype(np.float32); mean=o.mean(-1,keepdims=True); o=mean+(o-mean)*(1+(1-M[...,None])*.35); o*=M[...,None]
    if veins:
        Yc=np.array([60,235,255],np.float32); b0=base.astype(np.float32); dv_=Yc-b0; t=np.clip(((f[...,:3]-b0)*dv_).sum(-1)/np.maximum(1,(dv_*dv_).sum(-1)),0,1)*(cv2.dilate(thin,np.ones((3,3),np.uint8))>0); g=cv2.GaussianBlur(t,(0,0),4.2); g2=cv2.GaussianBlur(t,(0,0),9); gr=np.clip(cv2.GaussianBlur(t,(0,0),1.5)*1.6-t,0,1); o*=(1-.42*gr)[...,None]; heat=np.clip(g*1.5+g2*.9,0,1)[...,None]*(solid[...,None]); o=o*(1-heat*.18)+np.array([8,62,255],np.float32)*heat*.42
        wide=np.clip(cv2.GaussianBlur(t,(0,0),.9)*1.25,0,1)[...,None]; c0=np.array([26,128,255],np.float32); c1=np.array([150,240,255],np.float32); o=o*(1-wide*.75)+c0*wide*.75; tt=t[...,None]; o=o*(1-tt)+c1*tt
    o=np.clip(o,0,255); k=(al>0)[...,None]; o=np.where(k,o,src[...,:3]); cv2.imwrite(out+'/'+name,np.dstack([o.astype(np.uint8),al]),[cv2.IMWRITE_PNG_COMPRESSION,9]); print(name,n,'veins' if veins else '','sym' if sym else '',os.path.getsize(out+'/'+name)//1000,'k')
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True)
    for n in sys.argv[2:]: go(n,sys.argv[1])
