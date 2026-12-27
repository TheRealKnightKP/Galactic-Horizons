# novabake.py : one picture for all of it (colour x shadow in the corners, alpha = what glows), and the points. -> assets/nova.webp, nova.bin
from bl import *
import bmesh, numpy as np, struct, json
from PIL import Image
bpy.ops.wm.open_mainfile(filepath='/home/claude/act3/nova.blend'); D=bpy.data
g=D.objects['gun']; bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=g; g.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); b=bmesh.from_edit_mesh(g.data); [setattr(f,'select',f.calc_center_median().x<-2.13) for f in b.faces]; bmesh.update_edit_mesh(g.data); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
for o in D.objects:
    if o.name.startswith('gun') and o.name!='gun': o.name='barrel'
names=[o.name for o in D.objects if o.type=='MESH']; print(names)
for i,n in enumerate(names):
    o=D.objects[n]; a=o.data.attributes.new('part','INT','FACE'); a.data.foreach_set('value',[i]*len(o.data.polygons)); o.select_set(True)
for n in names:
    o=D.objects[n]; bpy.context.view_layer.objects.active=o
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts[:],dist=.0009); b.to_mesh(o.data); b.free()
bpy.context.view_layer.objects.active=D.objects['core']; bpy.ops.object.join(); bpy.ops.object.shade_smooth_by_angle(angle=.52); o=bpy.context.object; me=o.data
uv=me.uv_layers.new(name='bake'); me.uv_layers.active=uv
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=1.0,island_margin=.001,area_weight=.4); bpy.ops.object.mode_set(mode='OBJECT')
N=2048; im=D.images.new('b',N,N,alpha=False,float_buffer=False); ao=D.images.new('a',N,N,alpha=False)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.render.bake.margin=6
def target(img):
    for m in o.data.materials:
        t=m.node_tree; n=t.nodes.get('BK') or t.nodes.new('ShaderNodeTexImage'); n.name='BK'; n.image=img; t.nodes.active=n
        # the old texture coordinates stay the first ones
for m in o.data.materials:
    t=m.node_tree; b=t.nodes.get('Principled BSDF')
    if b: b.inputs['Metallic'].default_value=0
    for n in list(t.nodes):
        if n.type=='TEX_IMAGE' and not n.inputs['Vector'].is_linked: u=t.nodes.new('ShaderNodeUVMap'); u.uv_map=me.uv_layers[0].name; t.links.new(u.outputs['UV'],n.inputs['Vector'])
sc.cycles.samples=4; target(im); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'COLOR'},uv_layer='bake'); sc.cycles.samples=48; target(ao); bpy.ops.object.bake(type='AO',uv_layer='bake')
def arr(i): a=np.zeros(N*N*4,np.float32); i.pixels.foreach_get(a); return a.reshape(N,N,4)[::-1,:,:3]
C=arr(im); A=arr(ao)[...,:1]; r,gg,bb=C[...,0],C[...,1],C[...,2]
glow=np.clip(((bb>.72)&(gg>.55)&(bb-r>.22)).astype(np.float32)+((bb>.65)&(r>.35)&(gg<.28)).astype(np.float32),0,1)
srgb=lambda v: np.where(v<=.0031308,v*12.92,1.055*np.clip(v,1e-6,1)**(1/2.4)-.055)
print('max',C.max(),'glow',glow.mean())
c=C
shade=(.30+.70*A**1.2); c=c*np.where(glow[...,None]>0,1,shade)
import cv2; gl=cv2.GaussianBlur(glow,(0,0),1.0); out_=np.dstack([np.clip(c,0,1),1-.75*np.clip(gl,0,1)]); Image.fromarray((out_*255).astype(np.uint8)).save('/home/claude/galactic-horizons/assets/nova.webp','WEBP',quality=82,method=6,exact=True)
me.calc_loop_triangles(); L=me.uv_layers['bake'].data; P=me.attributes['part'].data; V=[]; I=[]; ix={}; parts=[[] for _ in names]
nl=me.corner_normals
for t in me.loop_triangles: parts[P[t.polygon_index].value].append(t)
off=[]
for k,l in enumerate(parts):
    a=len(I)
    for t in l:
        for li in t.loops:
            v=me.vertices[me.loops[li].vertex_index].co; n=nl[li].vector; u=L[li].uv; key=(round(v.x*8000),round(v.y*8000),round(v.z*8000),round(n.x*120),round(n.y*120),round(n.z*120),round(u.x*65535),round((1-u.y)*65535))
            if key not in ix: ix[key]=len(V); V.append(key)
            I.append(ix[key])
    ix={}; vs=[me.vertices[me.loops[li].vertex_index].co for t in l for li in t.loops]; off.append([names[k],a,len(I)-a,[round((min(q[i] for q in vs)+max(q[i] for q in vs))/2,3) for i in range(3)],[round((max(q[i] for q in vs)-min(q[i] for q in vs))/2,3) for i in range(3)]])
print(len(V),'points',len(I)//3,'triangles'); h=json.dumps({'k':8000,'n':len(V),'i':len(I),'p':off}).encode(); h+=b' '*(-len(h)%4)
vb=b''.join(struct.pack('<hhhhbbbbHH',a,b,c,0,x,y,z,0,u,v) for a,b,c,x,y,z,u,v in V); ib=np.array(I,np.uint32 if len(V)>65535 else np.uint16).tobytes()
open('/home/claude/galactic-horizons/assets/nova.bin','wb').write(struct.pack('<I',len(h))+h+vb+ib)
