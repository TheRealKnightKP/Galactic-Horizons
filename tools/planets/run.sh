cd /home/claude/pl; nice python3 planets.py 1300 > run.log 2>&1
python3 - <<'PY'
import glob,os,subprocess,numpy as np
from PIL import Image
R='/home/claude/galactic-horizons/assets/'
for f in glob.glob('/tmp/planets/*.webp'):
    a=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32); k=0.66 if 'l02_0' in f else 0.60; L=a[...,:3].mean(-1,keepdims=True); rgb=(L+(a[...,:3]-L)*1.04)*k; Image.fromarray(np.concatenate([np.clip(rgb,0,255),a[...,3:]],-1).astype(np.uint8)).save(R+os.path.basename(f),quality=78,method=6,alpha_quality=86)
h=lambda s:[int(s[i:i+2],16) for i in(1,3,5)]; W=1400; Rr=W/2/1.09
r=subprocess.run(['./planet','1','41','1.35','0',str(W),str(W),str(Rr),str(W/2),str(W/2)]+[str(v) for v in h('#7fa8d8')+h('#1b3c70')+h('#7d8a63')+h('#7fa8d8')],capture_output=True).stdout
Image.fromarray(np.frombuffer(r,np.uint8).reshape(W,W,4)).save(R+'Title_Planet.webp',quality=86,method=6,alpha_quality=90)
PY
echo ok >> run.log
