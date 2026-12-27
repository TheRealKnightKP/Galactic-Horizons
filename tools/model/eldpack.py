from PIL import Image; import os,sys
A='/home/claude/galactic-horizons/assets/'; C=dict(Husk=176,Weeper=264,Grasper=360,Choir=400,Carrier=900,Leech=132,Nest=420,NestOpen=420,Shadow=176,Knot=264,Root=720,RootOpen=720); LN=dict(Husk=7,Weeper=5,Grasper=5,Choir=3,Carrier=1,Leech=3,Nest=1,NestOpen=1,Shadow=7,Knot=1,Root=1,RootOpen=1)
load=lambda n,w,h: Image.open('fr/'+n+'.png').convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA')
for n in sys.argv[1:] or C:
    w=C[n]; h=w*3//4; L=LN[n]; S=Image.new('RGBA',(w*L,h*6)); [S.paste(load(f'{n}_{l}_{a}',w,h),(l*w,a*h)) for l in range(L) for a in range(6)]; S.save(A+n+'3D.webp','WEBP',quality=84,method=6)
    s=load(n+'_still',640,480); s.save(A+n+'.png' if n!='Shadow' else '/tmp/shadow_still.png',optimize=True); print(n,S.size,os.path.getsize(A+n+'3D.webp')//1024,'KB')
