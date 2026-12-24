# packs Galiant and Badger, their textures and the room into cast_web/data.js
import json,struct,base64,io,os; from PIL import Image,ImageFilter
def strip(p):
    d=open(p,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); bl=struct.unpack('<I',d[20+n:24+n])[0]; B=d[28+n:28+n+bl]; iv={i['bufferView'] for i in j.get('images',[])}
    for m in j['materials']: m['pbrMetallicRoughness'].pop('baseColorTexture',None)
    for k in('images','textures','samplers'): j.pop(k,None)
    nb=b''; nv=[]; mp={}
    for i,v in enumerate(j['bufferViews']):
        if i in iv: continue
        o=v.get('byteOffset',0); nb+=b'\0'*(-len(nb)%4); mp[i]=len(nv); w=dict(v); w['byteOffset']=len(nb); nb+=B[o:o+v['byteLength']]; nv.append(w)
    for q in j['accessors']:
        if 'bufferView' in q: q['bufferView']=mp[q['bufferView']]
    j['bufferViews']=nv; nb+=b'\0'*(-len(nb)%4); j['buffers']=[{'byteLength':len(nb)}]; J=json.dumps(j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4); return struct.pack('<4sII',b'glTF',2,28+len(J)+len(nb))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(nb),b'BIN\0')+nb
b64=lambda b:base64.b64encode(b).decode(); bg=Image.open('/home/claude/galactic-horizons/assets/set_bay.webp').convert('RGBA'); k=Image.new('RGBA',bg.size,(14,24,48,255)); k.alpha_composite(bg); k=k.convert('RGB').resize((900,int(900*bg.height/bg.width))).filter(ImageFilter.GaussianBlur(5)); q=io.BytesIO(); k.save(q,'JPEG',quality=78)
USED=sorted({m['name'] for n in('galiant','badger') for m in json.loads((lambda d:d[20:20+struct.unpack('<I',d[12:16])[0]])(open(f'o/{n}.glb','rb').read()))['materials'] if not m['name'].startswith('face')}|{'bare_galiant','bare_badger'})
D={'glb':{c:b64(strip(f'o/{n}.glb')) for c,n in(('galiant','galiant'),('badger','badger'))},'tex':{n:'data:image/png;base64,'+b64(open(f't/{n}.png','rb').read()) for n in USED},'bg':'data:image/jpeg;base64,'+b64(q.getvalue())}
open('cast_web/data.js','w').write('// the two models (glTF, base64), their textures and the room\nconst DATA='+json.dumps(D,indent=0)+';\n')
