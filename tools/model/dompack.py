# the pieces of the Dominion on two sheets (plates at 2 pixels per pixel of the drawing, what is under them at 1.5), and where each one is, for ships.js
from PIL import Image; import json,os
A='/home/claude/galactic-horizons/assets/'; B=dict(hull=[117,133,474,346],core=[93,127,466,352],wingT=[131,3,519,143],ribs=[113,144,423,336],tail=[436,148,595,332],engine=[585,170,632,310],bracket=[421,135,535,345],podFT=[128,64,372,146],podAT=[468,14,630,84],podBT=[428,68,632,148],nose=[2,187,121,293])
def cells(sfx,k,W):
    L=[]; 
    for n,b in B.items():
        if sfx and n in('hull','core'): continue
        ims=[Image.open(f'/home/claude/foe3d/fr/Dom_{n}_{sfx}{a}.png').convert('RGBA') for a in range(6)]; K=ims[0].width/640
        bb=[i.getbbox() for i in ims]; x0=min(q[0] for q in bb)/K; y0=min(q[1] for q in bb)/K; x1=max(q[2] for q in bb)/K; y1=max(q[3] for q in bb)/K; box=[int(x0)-2,int(y0)-2,int(x1)+3,int(y1)+3]; w,h=box[2]-box[0],box[3]-box[1]
        for a,i in enumerate(ims):
            c=i.convert('RGBa').crop([int(v*K) for v in box]).resize((round(w*k),round(h*k)),Image.LANCZOS).convert('RGBA'); L.append((c.height,n,a,c,box))
    L.sort(key=lambda t:(-t[0],t[1],t[2])); x=y=row=0; out={}; P=[]
    for h,n,a,c,box in L:
        if x+c.width>W: x=0; y+=row+4; row=0
        P.append((c,x,y)); out.setdefault(n,dict(b=[box[0],box[1],box[2]-box[0],box[3]-box[1]],at=[0]*6))['at'][a]=[x,y]; x+=c.width+4; row=max(row,h)
    H=y+row; S=Image.new('RGBA',(W,H)); [S.paste(c,(x,y)) for c,x,y in P]; return S,out
a,oa=cells('',2,4096); u,ou=cells('u',1.5,3072); a.save(A+'Dominion3D.webp','WEBP',quality=84,method=6); u.save(A+'Dominion3D_under.webp','WEBP',quality=80,method=6)
s=Image.open('/home/claude/foe3d/fr/Dominion_still.png').convert('RGBa').resize((640,480),Image.LANCZOS).convert('RGBA'); s.save(A+'EnemyDominion.png',optimize=True)
f='/home/claude/galactic-horizons/ships_dominion.js'; t=open(f,encoding='utf8',newline='').read(); nl='\r\n' if '\r\n' in t else '\n'; t=t.split('// The same pieces, photographed')[0].rstrip()+nl
t+='// The same pieces, photographed in 3D (V1.42, tools/model/dompack.py): b = place on the drawing, at = where each of the 6 lights is on the sheet. k: pixels of the sheet per pixel of the drawing'+nl+'const SH_DOMINION_3D='+json.dumps(dict(top=dict(f='Dominion3D.webp',k=2,p=oa),under=dict(f='Dominion3D_under.webp',k=1.5,p=ou)),separators=(',',':'))+';'+nl
open(f,'w',encoding='utf8',newline='').write(t); print(a.size,u.size,os.path.getsize(A+'Dominion3D.webp')//1024,os.path.getsize(A+'Dominion3D_under.webp')//1024,os.path.getsize(A+'EnemyDominion.png')//1024,'KB')
