# the lens: glow round what is bright, a little contrast, dark corners. Then straight into the encoder
import cv2, numpy as np, subprocess, glob, sys
F=sorted(glob.glob('ff/*.jpg')); W,H=1280,720; out=sys.argv[1]
e=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1280x720','-r','30','-i','-','-c:v','libx264','-preset','veryslow','-aq-mode','3','-crf','29','-profile:v','high','-level','3.2','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-g','90','-movflags','+faststart',out],stdin=subprocess.PIPE)
yy,xx=np.mgrid[-1:1:H*1j,-1:1:W*1j]; vig=np.clip(1-.34*np.clip(xx**2*.75+yy**2*.75-.25,0,2),0,1); vig=(np.dstack([vig]*3)*255).astype(np.uint8); x=np.arange(256)/255.; lut=np.clip((x+.10*np.sin((x-.5)*2*np.pi)*-.45)*255,0,255).astype(np.uint8); th=np.clip((np.arange(256)-165)*2.4,0,255).astype(np.uint8)
for f in F:
    a=cv2.imread(f); s=cv2.resize(a,(320,180),interpolation=cv2.INTER_AREA); b=cv2.LUT(s,th); g=cv2.addWeighted(cv2.GaussianBlur(b,(0,0),3),.34,cv2.GaussianBlur(b,(0,0),13),.42,0); a=cv2.add(a,cv2.resize(g,(W,H),interpolation=cv2.INTER_LINEAR)); a=cv2.multiply(cv2.LUT(a,lut),vig,scale=1/255.); e.stdin.write(a.tobytes())
e.stdin.close(); e.wait(); print(len(F),'frames')
