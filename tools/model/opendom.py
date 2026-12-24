# the Dominion with its ribcage lifted off: the drawing again, with what the ribs cover painted in, for the pieces that stay when it breaks (hull, core)
import cv2, numpy as np
D='/home/claude/galactic-horizons/tools/model/drawings/'; a=cv2.imread(D+'EnemyDominion.png',cv2.IMREAD_UNCHANGED); f=a[...,:3].astype(int); b,g,r=f[...,0],f[...,1],f[...,2]; E=lambda n:cv2.getStructuringElement(2,(n,n))
bone=(((abs(r-237)<30)&(abs(g-202)<30)&(abs(b-155)<40))|((abs(r-180)<22)&(abs(g-153)<22)&(abs(b-111)<28))).astype(np.uint8); bone=cv2.morphologyEx(bone,cv2.MORPH_CLOSE,E(11))
reg=np.zeros_like(bone); cv2.rectangle(reg,(112,140),(436,340),1,-1); cv2.fillPoly(reg,[np.array([[421,150],[640,150],[640,330],[421,330],[440,240]])],0); near=cv2.dilate(bone&reg,E(29))&reg; bone=cv2.dilate(bone&reg,E(7))&reg
yel=((r>200)&(g>190)&(b<150)).astype(np.uint8)&(1-bone); hull=(a[...,3]>128).astype(np.uint8); inside=cv2.erode(hull,E(9)); blk=(r+g+b<120)&(near>0)&(inside>0)
o=a.copy(); o[((bone>0)&(hull>0))|blk]=(74,101,231,255)
t=np.linspace(0,np.pi,60); X=278-162*np.cos(t); Y=240-84*np.sin(t)**.8*(.965+.035*np.tanh((X-278)/60)); P=np.stack([np.r_[X,X[::-1]],np.r_[Y,480-Y[::-1]]],1); P=(P*8).astype(np.int32); cv2.fillPoly(o,[P],(42,37,37,255),cv2.LINE_AA,3); cv2.polylines(o,[P],True,(3,2,6,255),3,cv2.LINE_AA,3)
cv2.ellipse(o,(285,240),(52,52),0,0,360,(3,3,28,255),-1,cv2.LINE_AA); cv2.ellipse(o,(285,240),(52,52),0,0,360,(14,20,110,255),2,cv2.LINE_AA); inn=np.zeros_like(bone); cv2.fillPoly(inn,[P],1,8,3); o[(yel>0)&(cv2.dilate(reg,E(3))>0)]=(81,244,254,255)
for s in (-1,1):                                                        # the sockets of the ribs, along both sides of the slot
    for x in (146,205,267,333,382,405): cv2.circle(o,(x,240+s*15),6,(3,2,6,255),-1,cv2.LINE_AA); cv2.circle(o,(x,240+s*15),4,(111,153,180,255),-1,cv2.LINE_AA); cv2.circle(o,(x,240+s*15),1,(3,2,6,255),-1,cv2.LINE_AA)
cv2.rectangle(o,(126,233),(430,247),(3,2,6,255),-1); cv2.rectangle(o,(130,236),(426,244),(3,3,60,255),-1)
for x in range(133,420,26): cv2.rectangle(o,(x+2,238),(x+13,242),(81,244,254,255),-1)
cv2.imwrite(D+'EnemyDominion_open.png',o); cv2.imwrite('/tmp/s1.jpg',cv2.resize(o[100:380,60:500,:3],None,fx=2.5,fy=2.5))
