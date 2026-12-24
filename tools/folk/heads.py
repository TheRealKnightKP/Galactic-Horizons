import sys; from folk import *; import folk; from PIL import Image; O='/home/claude/folk/o/'; N=480; c=Image.new('RGB',(N*4,N*3))
for r,(fem,hr) in enumerate(((0,1),(1,1),(0,0))):
    folk.BV.clear(); studio(); p,g=build(fem,hr); make(p,g); z=g['CH']+.115
    for i,(x,y) in enumerate(((0,-3),(-3,0),(-1.9,-2.4),(-.9,-2.8) if r<2 else (0,3))): shot(O+'h.png',N,N,(x,y,z),(0,0,z),.36,spp=20); c.paste(Image.open(O+'h.png').convert('RGB'),(i*N,r*N))
c.save('/tmp/s1.jpg',quality=93)
