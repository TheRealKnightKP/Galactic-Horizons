# pack.py : the renders become the pictures of the game (cut to what is on them), and their places go into stage.js
import json,os,re,sys,cv2,numpy as np
from PIL import Image
G='/home/claude/galactic-horizons/'; D=os.environ.get('FROM','/home/claude/bl/fin/'); J='/home/claude/bl/plates.json'; pl=json.load(open(J)) if os.path.exists(J) else {}
Q={'simpod':84,'mess_front':84,'cockpit_front':84}
for f in sorted(os.listdir(D)):
    n=f[:-4]
    if not f.endswith('.png'): continue
    if len(sys.argv)>1 and n not in sys.argv[1:]: continue
    im=Image.open(D+f).convert('RGBA'); W,H=im.size; a=np.array(im)
    if n.startswith('ship_'): a[...,3]=np.where(a[...,3]<14,0,a[...,3]); im=Image.fromarray(a)      # the last breath of a shadow is not worth a picture twice as wide
    m=a[...,3]>6; ys,xs=np.where(m); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; s=W/240; g=int(3*s); x0,x1,y0,y1=max(0,x0-g),min(W,x1+g),max(0,y0-g),min(H,y1+g)
    if (a[...,3]>250).all(): im=im.convert('RGB')
    else: im=im.crop((x0,y0,x1,y1))
    if im.mode=='RGB': x0=y0=0; x1,y1=W,H
    im.save(G+f'assets/set_{n}.webp',quality=Q.get(n,88),method=6); pl[n]=[round(float(v),2) for v in (x0/s-120,y0/s-7.5,(x1-x0)/s,(y1-y0)/s)]; print(n,im.size,os.path.getsize(G+f'assets/set_{n}.webp')//1024,'k',pl[n])
json.dump(pl,open(J,'w')); s=open(G+'stage.js').read(); s=re.sub(r'/\*PLATES\*/.*?/\*END\*/',lambda m:'/*PLATES*/'+json.dumps(pl).replace('], ','],\n    ').replace('"','')+'/*END*/',s,flags=re.S); open(G+'stage.js','w').write(s)
