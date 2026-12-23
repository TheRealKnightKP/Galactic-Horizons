from PIL import Image,ImageFilter,ImageChops; import json,os
A='/home/claude/galactic-horizons/assets/'; L=json.load(open('gr/list.json'))
def load(n,w,h,line):                       # 4x picture -> a dark line round it, then down to size
    a=Image.open('gr/'+n+'.png').convert('RGBA'); k=a.width/w; r=max(3,int(k*line)|1); al=a.getchannel('A').filter(ImageFilter.MaxFilter(r)).filter(ImageFilter.GaussianBlur(.8)); o=Image.new('RGBA',a.size,(6,2,3,0)); o.putalpha(al); o.alpha_composite(a); return o.convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA')
W=1408; x=y=rowh=0; put=[]; rect={}
for n,(f,l,w,h,span,cx) in sorted(L.items(),key=lambda q:-q[1][3]):
    N=f*l; per=min(N,W//w); rows=-(-N//per)
    if x and (x+per*w>W or rows>1 and False): x=0; y+=rowh; rowh=0
    if N*w>W-x and x: x=0; y+=rowh; rowh=0
    rect[n]=[x,y,w,h,span,cx,f,l]
    for i in range(N): put.append((f'{n}_{i//l}_{i%l}',x+i*w,y,w,h))
    x+=N*w; rowh=max(rowh,h)
S=Image.new('RGBA',(W,y+rowh))
for n,X,Y,w,h in put: S.paste(load(n,w,h,2.2 if h>100 else 1.6),(X,Y))
S.save(A+'Gear3D.webp','WEBP',quality=88,method=6); print(S.size,os.path.getsize(A+'Gear3D.webp')//1024,'KB %.1f MB'%(S.size[0]*S.size[1]*4/1e6)); print(json.dumps(rect).replace('], ','],\n'))
g=load('gate',896,896,3); g.save(A+'Gate3D.webp','WEBP',quality=88,method=6)
t=load('tower',640,480,5).transpose(Image.ROTATE_180); t.save(A+'Turret3D.webp','WEBP',quality=88,method=6); S2=Image.new('RGB',(W,S.height+500),(57,67,92)); S2.paste(S,(0,0),S); S2.paste(t,(0,S.height+10),t); S2.save('/tmp/G.png')
