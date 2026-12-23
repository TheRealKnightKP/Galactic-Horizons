# The Dreadnaught with a body: every bone of the drawing becomes a round one, as thick as it is wide (a union of balls along its middle)
import numpy as np, cv2, sys
from PIL import Image
A='/home/claude/galactic-horizons/assets/'
im=Image.open(A+'Dreadnaught1.png').convert('RGBA'); W,H=960,720; a=np.array(im.resize((W,H),Image.LANCZOS)); rgb=a[...,:3].astype(int); al=a[...,3]>140
lum=rgb.sum(2); red=(rgb[...,0]>90)&(rgb[...,1]<60)
# the dark red glow round the outline is not body: keep what is inside the black line
halo=(rgb[...,0]>70)&(rgb[...,0]<200)&(rgb[...,1]<45)&(rgb[...,2]<45); body=al.astype(np.uint8)
solid=cv2.dilate((al&~halo).astype(np.uint8),np.ones((3,3),np.uint8),iterations=2); pad=cv2.copyMakeBorder(1-solid,2,2,2,2,cv2.BORDER_CONSTANT,value=1); mask=np.zeros((H+6,W+6),np.uint8); cv2.floodFill(pad,mask,(0,0),2); out=pad[2:-2,2:-2]==2
body=cv2.erode((~out).astype(np.uint8),np.ones((3,3),np.uint8),iterations=2); cs,_=cv2.findContours(body,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); fill=np.zeros_like(body)
for c in cv2.findContours(body,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)[0]:
    if cv2.contourArea(c)<260: cv2.drawContours(body,[c],-1,1,-1)
n,lab,st,_=cv2.connectedComponentsWithStats(body); body=np.isin(lab,[i for i in range(1,n) if st[i,4]>120]).astype(np.uint8)
def balls(mask,cap):
    D=cv2.distanceTransform(mask,cv2.DIST_L2,5); mx=cv2.dilate(D,np.ones((3,3),np.uint8)); c=(D>=mx-1e-3)&(D>1.2); ys,xs=np.nonzero(c); h=np.zeros_like(D); r=np.minimum(D[ys,xs],9e9)
    for y,x,R in zip(ys,xs,r):
        q=int(R)+1; y0,y1,x0,x1=max(0,y-q),min(H,y+q+1),max(0,x-q),min(W,x+q+1); yy,xx=np.ogrid[y0-y:y1-y,x0-x:x1-x]; s=np.sqrt(np.maximum(0,R*R-yy*yy-xx*xx)); s=np.where(s>cap,cap+(s-cap)*.32,s); np.maximum(h[y0:y1,x0:x1],s,out=h[y0:y1,x0:x1])
    return h
big=balls(body,46)
# plates: what the black lines close off swells a little by itself, and the lines are cracks
line=(lum<95)&(body>0); pl=((body>0)&~line).astype(np.uint8); d2=np.minimum(cv2.distanceTransform(pl,cv2.DIST_L2,5),9.); det=np.sqrt(np.maximum(0,81-(9-d2)**2))*.75
bone=(rgb[...,0]>190)&(rgb[...,1]>140); bs=cv2.GaussianBlur(bone.astype(np.float32),(0,0),2.2)
yy,xx=np.mgrid[0:H,0:W]; U,Vv=xx/W,yy/H; sm=lambda q:np.clip(q,0,1)**2*(3-2*np.clip(q,0,1)); sk=sm((.42-U)/.10)*sm((.185-abs(Vv-.5))/.03); ar=sm((.36-U)/.05)*(1-sk); big=big*(1+.42*sk+.12*ar)
h=cv2.GaussianBlur(big,(0,0),1.6)*.92+det+bs*4.5; edge=np.minimum(cv2.distanceTransform(body,cv2.DIST_L2,5)/3.,1.); h=cv2.GaussianBlur(h.astype(np.float32),(0,0),.9)*edge
# the sockets of the skull are holes. Its eyes sit in them
E=[(.303,.437),(.303,.563)]; yy,xx=np.mgrid[0:H,0:W]
for u,v in E: d=np.hypot(xx-u*W,(yy-v*H)); h-= np.clip(1-(d/27)**4,0,1)*24*(d<27)
h=np.maximum(h,0)*(body>0)
# the outline without steps: the rim of the mesh slides onto the smooth contour
mb=cv2.GaussianBlur(body.astype(np.float32),(0,0),2.2); gx=cv2.Sobel(mb,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(mb,cv2.CV_32F,0,1,ksize=3)/8; g2=gx*gx+gy*gy+1e-4; rim=(cv2.dilate(body,np.ones((3,3),np.uint8))>0)&(cv2.erode(body,np.ones((3,3),np.uint8))==0); k=np.clip((.5-mb)/g2,-60,60); ox=np.clip(gx*k,-1.6,1.6)*rim; oy=np.clip(gy*k,-1.6,1.6)*rim; h=np.where(rim,0,h); np.stack([ox,oy],-1).astype('<f4').tofile('dread_o.bin')
under=np.where(True,.8-.5*sk-.25*ar,0); (h*under).astype('<f4').tofile('dread_u.bin')
np.savez('dread.npz',h=h.astype(np.float32),b=body)
cv2.imwrite('dread_h.png',(h/h.max()*255).astype(np.uint8)); h.astype('<f4').tofile('dread_h.bin'); body.tofile('dread_b.bin'); print(h.max(),'px high of',W)
# clean colours to the edge
t=np.array(im.resize((2048,1536),Image.LANCZOS)); from scipy.ndimage import distance_transform_edt
B=cv2.resize(cv2.erode(body,np.ones((3,3),np.uint8)),(2048,1536),interpolation=cv2.INTER_NEAREST)>0; ix=distance_transform_edt(~B,return_distances=False,return_indices=True); Image.fromarray(t[...,:3][ix[0],ix[1]]).save('dread_tex.jpg',quality=92)

# what the sides are painted with: the colours of the place without the black lines
good=((lum>150)&(body>0)).astype(np.float32); num=cv2.GaussianBlur(rgb.astype(np.float32)*good[...,None],(0,0),7); den=cv2.GaussianBlur(good,(0,0),7)[...,None]; num2=cv2.GaussianBlur(rgb.astype(np.float32)*good[...,None],(0,0),40); den2=cv2.GaussianBlur(good,(0,0),40)[...,None]; c=(num+.02*num2)/(den+.02*den2+1e-4); Image.fromarray(c.clip(0,255).astype(np.uint8)).save('dread_side.jpg',quality=95)
