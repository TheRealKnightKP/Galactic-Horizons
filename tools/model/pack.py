from PIL import Image; import json,os,numpy as np
A='/home/claude/galactic-horizons/assets/'
def load(n,w,h): return Image.open('fr/'+n+'.png').convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA')
def save(S,name,q=84): S.save(A+name,'WEBP',quality=q,method=6); print(name,S.size,os.path.getsize(A+name)//1024,'KB, %.1f MB open'%(S.size[0]*S.size[1]*4/1e6))
def sheet(name,rows,cols,fn,w,h,q=84):
    S=Image.new('RGBA',(cols*w,rows*h))
    for r in range(rows):
        for c in range(cols): S.paste(load(fn(r,c),w,h),(c*w,r*h))
    save(S,name,q)
sheet('Comet3D.webp',18,9,lambda r,c:f'comet_{r//6}_{c}_{r%6}',160,136)
sheet('Vengeance3D.webp',18,9,lambda r,c:f'venge_{r//6}_{c}_{r%6}',184,156)
sheet('Retribution3D.webp',18,7,lambda r,c:f'retri_{r//6}_{c}_{r%6}',240,203)
sheet('Badger3D.webp',12,7,lambda r,c:f'badger_{r//6}_{c}_{r%6}',152,130)
for n,s in (('Comet','comet'),('Vengeance','venge'),('Retribution','retri')): sheet(n+'3D_big.webp',2,5,lambda r,c:f'big_{s}_{r}_{c*2}',420,356)
sheet('Comet3D_guns.webp',8,4,lambda r,c:f't_{[0,1,2,3,3,3,4,5][r]}_{c}_{[0,0,0,0,1,2,0,0][r]}',112,42,95)
sheet('Vengeance3D_gun.webp',1,4,lambda r,c:f'tur_{c}',64,32,95)
# layers: each kind keeps only the box it uses. The boxes go to the game as numbers
w,h=240,203; box={}; y=0; todo=[]
for n in ('frame','wing','eng','thr','jaw','core'):
    im={(f,l,a):load(f'ly_{n}_{f}_{l}_{a}',w,h) for f in range(2) for l in range(7) for a in range(4)}; bb=[i.getbbox() for i in im.values()]; b=(max(0,min(q[0] for q in bb)-1),max(0,min(q[1] for q in bb)-1),min(w,max(q[2] for q in bb)+1),min(h,max(q[3] for q in bb)+1)); todo.append((n,im,b))
W=max((b[2]-b[0])*7 for _,_,b in todo); S=Image.new('RGBA',(W,sum((b[3]-b[1])*8 for _,_,b in todo)))
for n,im,b in todo:
    bw,bh=b[2]-b[0],b[3]-b[1]; box[n]=[b[0],b[1],bw,bh,y]
    for (f,l,a),i in im.items(): S.paste(i.crop(b),(l*bw,y+(f*4+a)*bh))
    y+=8*bh
save(S,'Retribution3D_parts.webp'); print(json.dumps(box))
