# /tmp/gr/*.png -> assets: a dark line round everything, like his drawings, then down to size
from PIL import Image,ImageFilter,ImageEnhance; import os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/')
for n,f,w,h,r,q in [('lantern','LanternStation',1920,1440,5,80),('picket','PicketStation',1280,960,5,80),('shuttle','CivShuttle',512,384,9,88),('tender','CivTender',512,384,9,88),('liner','CivLiner',512,384,9,88)]:
    a=Image.open('/tmp/gr/%s.png'%n).convert('RGBA'); al=a.getchannel('A').filter(ImageFilter.MaxFilter(r)).filter(ImageFilter.GaussianBlur(.8)); o=Image.new('RGBA',a.size,(4,6,10,0)); o.putalpha(al); o.alpha_composite(a); o=o.convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA'); o.save(A+f+'.webp','WEBP',quality=q,method=6); print(f,os.path.getsize(A+f+'.webp')//1024,'KB')
