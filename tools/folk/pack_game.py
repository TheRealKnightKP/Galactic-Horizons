# the people, for the game: one .bin (skeleton, points, triangles) and one picture with all their textures.   python3 pack_game.py  ->  assets/folk_<name>.bin, .webp
import json,struct,os,sys; import numpy as np; from PIL import Image
OUT='/home/claude/galactic-horizons/assets/'; NAMES='galiant badger tova rin milo osk instructor command marigold kid gran dock galiant_kid badger_kid folkm folkw folko folkk'.split()
CT={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16); tot=0
import re; DBL=re.compile('^(hair|streak|skin|collar|jacket|coat|dress|shawl|hood|tied|bowl|scarf|strap|arm|bandana)')
for n in NAMES:
    d=open(f'o/g_{n}.glb','rb').read(); L=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+L]); bl=struct.unpack('<I',d[20+L:24+L])[0]; B=d[28+L:28+L+bl]
    def acc(i): q=j['accessors'][i]; v=j['bufferViews'][q['bufferView']]; c=NC[q['type']]; return np.frombuffer(B,CT[q['componentType']],q['count']*c,v.get('byteOffset',0)+q.get('byteOffset',0)).reshape(-1,c)
    sk=j['skins'][0]; ibm=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); par={c:i for i,q in enumerate(j['nodes']) for c in q.get('children',[])}; J=sk['joints']; bones=[]
    for i,q in enumerate(J): p=np.linalg.inv(ibm[i])[:3,3]; bones.append([j['nodes'][q]['name'].replace('.',''),J.index(par[q]) if par.get(q) in J else -1]+[round(float(v),4) for v in p])
    me=[m for m in j['meshes']][0]; V=[]; I=[]; parts=[]; nv=ni=0; tex=[]
    for pr in me['primitives']:
        a=pr['attributes']; m=j['materials'][pr['material']]['name']; P=acc(a['POSITION']); N=acc(a['NORMAL']); U=acc(a['TEXCOORD_0']); K=acc(a['JOINTS_0']); W=acc(a['WEIGHTS_0']); ix=acc(pr['indices']).ravel().astype(int); u0=np.floor(U.min(0)); U=U-u0 if U.max()>7 or U.min()<-7 else U
        w=np.round(W*255).astype(int); w[np.arange(len(w)),w.argmax(1)]+=255-w.sum(1); r=np.zeros(len(P),dtype=[('p','<i2',4),('n','i1',4),('u','<i2',2),('j','u1',4),('w','u1',4)]); r['p'][:,:3]=np.round(P*8192); r['n'][:,:3]=np.round(N*127); r['u']=np.round(U*4096); r['j']=K; r['w']=w
        r,inv=np.unique(r,return_inverse=True); ix=inv.ravel()[ix]; V.append(r); I.append(ix+nv); face=m.startswith('face'); t=('bare_'+n) if face else m; parts.append([t,ni,len(ix),(1 if DBL.match(m) else 0)|(2 if m in('lampglow','screen') else 0)|(4 if face else 0)|(8 if re.match('^(torso|arm|jacket|leg|dress)',m) else 0)]); nv+=len(r); ni+=len(ix)
    parts.sort(key=lambda q:(q[3]&1,q[1])); im=[(t,Image.open(f't/{t}.png').convert('RGB')) for t in dict.fromkeys(q[0] for q in parts)]; im.sort(key=lambda q:-q[1].height); x=y=h=0; W_=512; R={}
    for t,q in im:
        if x+q.width>W_: x=0; y+=h; h=0
        R[t]=[x,y,q.width,q.height]; x+=q.width; h=max(h,q.height)
    A=Image.new('RGB',(W_,y+h)); [A.paste(q,tuple(R[t][:2])) for t,q in im]; A.save(OUT+f'folk_{n}.webp',lossless=True,quality=100,method=6)
    V=np.concatenate(V); I=np.concatenate(I).astype('<u2'); assert nv<65536; H=json.dumps(dict(b=bones,p=[[*q[1:],R[q[0]]] for q in parts],v=nv,i=ni),separators=(',',':')).encode(); H+=b' '*(-(len(H)+4)%8); o=struct.pack('<I',len(H))+H+V.tobytes()+I.tobytes(); open(OUT+f'folk_{n}.bin','wb').write(o); s=os.path.getsize(OUT+f'folk_{n}.webp'); tot+=len(o)+s; print(n,nv,ni//3,len(parts),len(o)//1024,'KB +',s//1024,'KB')
print('all',tot//1024,'KB')
