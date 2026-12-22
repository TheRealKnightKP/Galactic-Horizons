from PIL import Image; import json,os
def sheet(name,rows,cols,fn,w,h,q=90):
    S=Image.new('RGBA',(cols*w,rows*h))
    for r in range(rows):
        for c in range(cols):
            im=Image.open('fr/'+fn(r,c)+'.png').convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA'); S.paste(im,(c*w,r*h))
    S.save(name,'WEBP',quality=q,method=6,exact=False); print(name,S.size,os.path.getsize(name)//1024,'KB, in memory %.1f MB'%(S.size[0]*S.size[1]*4/1e6)); return S
sheet('Comet3D.webp',18,9,lambda r,c:f'c_{r//6}_{c}_{r%6}',160,136)
sheet('Badger3D.webp',12,7,lambda r,c:f'b_{r//6}_{c}_{r%6}',128,109)
sheet('Comet3D_big.webp',2,9,lambda r,c:f'h_{r}_{c}',420,356)
sheet('Comet3D_guns.webp',8,4,lambda r,c:f't_{[0,1,2,3,3,3,4,5][r]}_{c}_{[0,0,0,0,1,2,0,0][r]}',80,30,95)
