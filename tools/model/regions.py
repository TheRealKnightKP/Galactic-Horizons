import cv2, numpy as np, sys
A='/home/claude/galactic-horizons/assets/'
def regions(f,eps=2.0,minA=90):
    im=cv2.imread(A+f,cv2.IMREAD_UNCHANGED); a=im[...,3]; bgr=im[...,:3].astype(int); lum=(bgr*[.11,.59,.3]).sum(2); yel=(bgr[...,2]>200)&(bgr[...,1]>190)&(bgr[...,0]<140)
    # veins are part of the plate they are on
    ink=(a>128)&(lum<14); sol=(a>128)&~ink; out=[]
    cl=np.zeros(a.shape,np.uint8); names=[]
    key=[('orange',(239,74,6)),('salmon',(232,103,73)),('dark',(34,35,40)),('grey',(68,69,77)),('brown',(56,46,38)),('red',(92,12,10)),('gold',(255,160,10))]
    d=np.stack([np.abs(bgr[...,::-1]-np.array(c)).sum(2) for _,c in key],-1); k=d.argmin(-1); k[yel|(d.min(-1)>70)]=99
    # fill veins with the nearest plate colour
    from scipy.ndimage import distance_transform_edt as edt
    ix=edt((k==99)|~sol,return_distances=False,return_indices=True); k2=k[ix[0],ix[1]]; k2[~sol]=98
    i=0
    for c,(n,_) in enumerate(key):
        m=((k2==c)).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)); cs,h=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
        for q in sorted(cs,key=cv2.contourArea,reverse=True):
            ar=cv2.contourArea(q)
            if ar<minA: continue
            p=cv2.approxPolyDP(q,eps,True)[:,0]; out.append((n,int(ar),p.tolist()))
    cs,_=cv2.findContours((a>128).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); sil=[cv2.approxPolyDP(q,eps,True)[:,0].tolist() for q in cs if cv2.contourArea(q)>60]
    return out,sil
if __name__=='__main__':
    for f in sys.argv[1:]:
        r,s=regions(f); print('##',f,'outline',[len(q) for q in s])
        for q in s: print('  SIL',q)
        for n,ar,p in r: print(n,ar,p)
