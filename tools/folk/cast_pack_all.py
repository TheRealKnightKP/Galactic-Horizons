# packs the whole cast, their textures and the room into cast_all/data.js
import json,struct,base64,io,os; from PIL import Image,ImageFilter
import numpy as np
def strip(p):                                # no pictures, and the skin weights and normals in bytes instead of floats: a third smaller
    d=open(p,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); bl=struct.unpack('<I',d[20+n:24+n])[0]; B=d[28+n:28+n+bl]
    for m in j['materials']: m['pbrMetallicRoughness'].pop('baseColorTexture',None)
    for k in('images','textures','samplers'): j.pop(k,None)
    CT={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16); sem={}
    for me in j['meshes']:
        for pr in me['primitives']: sem.update({i:k for k,i in pr['attributes'].items()})
    nb=b''; nv=[]
    for i,q in enumerate(j['accessors']):
        v=j['bufferViews'][q['bufferView']]; c=NC[q['type']]; A=np.frombuffer(B,CT[q['componentType']],q['count']*c,v.get('byteOffset',0)+q.get('byteOffset',0)).reshape(-1,c); k=sem.get(i,''); q.pop('byteOffset',None); st=None
        if k=='WEIGHTS_0': W=np.round(A*255).astype(int); W[:,0]+=255-W.sum(1); A=W.clip(0,255).astype('u1'); q.update(componentType=5121,normalized=True)
        elif k=='NORMAL': A=np.concatenate([np.round(A*127),np.zeros((len(A),1))],1).astype('i1'); q.update(componentType=5120,normalized=True); st=4
        nb+=b'\0'*(-len(nb)%4); w={'buffer':0,'byteOffset':len(nb),'byteLength':A.nbytes}; (w.update(byteStride=st) if st else 0); (w.update(target=v['target']) if 'target' in v else 0); nb+=A.tobytes(); q['bufferView']=len(nv); nv.append(w)
    j['bufferViews']=nv; j['extensionsUsed']=j.get('extensionsUsed',[])+['KHR_mesh_quantization']; j['extensionsRequired']=['KHR_mesh_quantization']; nb+=b'\0'*(-len(nb)%4); j['buffers']=[{'byteLength':len(nb)}]; J=json.dumps(j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4); return struct.pack('<4sII',b'glTF',2,28+len(J)+len(nb))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(nb),b'BIN\0')+nb
NAMES='galiant badger tova rin milo osk instructor command marigold kid gran dock'.split()
b64=lambda b:base64.b64encode(b).decode(); bg=Image.open('/home/claude/galactic-horizons/assets/set_bay.webp').convert('RGBA'); k=Image.new('RGBA',bg.size,(14,24,48,255)); k.alpha_composite(bg); k=k.convert('RGB').resize((900,int(900*bg.height/bg.width))).filter(ImageFilter.GaussianBlur(5)); q=io.BytesIO(); k.save(q,'JPEG',quality=78)
USED=sorted({m['name'] for n in NAMES for m in json.loads((lambda d:d[20:20+struct.unpack('<I',d[12:16])[0]])(open(f'o/{n}.glb','rb').read()))['materials'] if not m['name'].startswith('face')}|{'bare_'+n for n in NAMES})
D={'glb':{c:b64(strip(f'o/{n}.glb')) for c,n in((n,n) for n in NAMES)},'tex':{n:'data:image/png;base64,'+b64(open(f't/{n}.png','rb').read()) for n in USED},'bg':'data:image/jpeg;base64,'+b64(q.getvalue())}
open('cast_all/data.js','w').write('// the two models (glTF, base64), their textures and the room\nconst DATA='+json.dumps(D,indent=0)+';\n')
