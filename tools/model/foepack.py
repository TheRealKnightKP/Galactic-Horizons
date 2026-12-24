from PIL import Image, ImageFilter; import os,sys,numpy as np
A='/home/claude/galactic-horizons/assets/'; C=dict(Sprite=176,Raptor=176,Rouge=264,Corsair=360,Healer=440,Bulwark=440,Starlight=176,Falcon=176,AllyRaptor=176,Medic=300,AllyBulwark=400,Tempest=400,Prometheus=900,Dreadnaught=1600,AllyRouge=264,Wasp=300,Marauder=360,Supernova=360,Hauler=440); D=dict(Sprite='Harvester_Drone.png',Raptor='Galactic_Horizons_Raptor_Enemy.png',Rouge='Galactic_Horizons_Rougue_Enemy.png',Corsair='Corsair.png',Healer='EnemyMedic.png',Bulwark='EnemyBulwark.png',Starlight='Starlight.png',Falcon='Galactic_Horizons_Falcon.png',AllyRaptor='Galactic_Horizons_AllyRaptor.png',Medic='Medic.png',AllyBulwark='Bulwark.png',Tempest='Tempest.png',Prometheus='EnemyPrometheus.png',Dreadnaught='Dreadnaught1.png',AllyRouge='Galactic_Horizons_Rougue.png',Wasp='Galactic_Horizons_Wasp.png',Marauder='Galactic_Horizons_Marauder.png',Supernova='Galactic_Horizons_Supernova.png',Hauler='Hauler.png')
LN=dict(Corsair=5,Healer=3,Bulwark=3,Medic=5,AllyBulwark=3,Tempest=3,Prometheus=1,Dreadnaught=1,AllyRouge=5,Wasp=5,Marauder=5,Supernova=5,Hauler=1)
def load(n,w,h): return Image.open('fr/'+n+'.png').convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA')
for n in sys.argv[1:] or [k for k in C if os.path.exists(f'fr/{k}_0_0.png')]:
    w=C[n]; h=w*3//4; L=LN.get(n,7); S=Image.new('RGBA',(w*L,h*6)); [S.paste(load(f'{n}_{l}_{a}',w,h),(l*w,a*h)) for l in range(L) for a in range(6)]; S.save(A+n+'3D.webp','WEBP',quality=84,method=6)
    s=load(n+'_still',*((960,720) if n=='Prometheus' else (640,480))); s.save(A+D[n],optimize=True); print(n,S.size,os.path.getsize(A+n+'3D.webp')//1024,'KB',os.path.getsize(A+D[n])//1024,'KB')

    if n!='Dreadnaught': continue
    # his three frames were the same ship with its veins and its eyes lighting up. Now that is one picture on top, and the red around it another one below
    import cv2; G='/home/claude/galactic-horizons/tools/model/drawings/'; F=[cv2.imread(G+f'Dreadnaught{i}.png',-1) for i in (1,2,3)]; up=lambda m,s=0:cv2.GaussianBlur(cv2.resize(m.astype(np.float32),(800,600),interpolation=cv2.INTER_CUBIC),(0,0),s or .8)
    q=F[2].astype(int); v=(q[...,2]>205)&(q[...,1]<70)&(q[...,0]<70)&(q[...,3]>200); ev=up(v,1.0)*.9+up(v,4)*.8+up(v,12)*.7; body=(cv2.imread(G+'Dreadnaught_body.png',-1)[...,3]>100); sil=np.array(s)[...,3]>90; inside=up(cv2.erode(sil.astype(np.uint8),np.ones((3,3),np.uint8)),1.6); ev=ev*np.clip(inside*1.2-.1,0,1)+up(v&sil,9)*.25; au=up(cv2.dilate(sil.astype(np.uint8),np.ones((5,5),np.uint8)),3.6)
    fx=np.zeros((1200,800,4),np.uint8); fx[:600,:,:3]=(255,70,38); fx[:600,:,3]=(ev.clip(0,1)*255); fx[600:,:,:3]=(168,14,5); fx[600:,:,3]=(au.clip(0,1)**1.25*225); Image.fromarray(fx).save(A+'Dreadnaught3D_fx.webp','WEBP',quality=80,method=6,exact=True)
    im=np.array(s).astype(float)
    for i,k in ((1,0),(2,.45),(3,1.)):
        e=np.array(Image.fromarray((ev.clip(0,1)*255).astype(np.uint8)).resize((640,480),Image.LANCZOS)).astype(float)/255*k; o=im.copy(); o[...,:3]=(o[...,:3]+e[...,None]*np.array([255,70,38])).clip(0,255); Image.fromarray(o.astype(np.uint8)).save(A+f'Dreadnaught{i}.png',optimize=True)
