# ships3.py out scale spp name... : the heroes' ships at full size (12.5 m), on their legs, from the camera of the room they stand in. Each picture is one ship in one room, with its shadow on the floor
import sys
from sets import *
import rooms
G='/home/claude/c3d/'
def nice(ms):
    done=set()
    for o in ms:
        for s in o.material_slots:
            m=s.material
            if not m or not m.node_tree or m.name in done: continue
            done.add(m.name); b=m.node_tree.nodes.get('Principled BSDF')
            if not b: continue
            if not b.inputs['Metallic'].is_linked: b.inputs['Metallic'].default_value*=.55
            if not b.inputs['Roughness'].is_linked: b.inputs['Roughness'].default_value=max(.30,min(.55,b.inputs['Roughness'].default_value))
def ship(n,nose,d,L=12.5,clear=1.2,legs=True):
    """nose: where the tip is (x,y). d: which way it points"""
    old=set(D.objects); bpy.ops.import_scene.gltf(filepath=G+n+'.glb'); new=[o for o in D.objects if o not in old]; bpy.context.view_layer.update()
    ms=[o for o in new if o.type=='MESH']; co=np.array([o.matrix_world@Vector(c) for o in ms for c in o.bound_box]); lo,hi=co.min(0),co.max(0); k=L/(hi[0]-lo[0]); nice(ms)
    e=D.objects.new('ship',None); rooms.sc.collection.objects.link(e)
    for o in new:
        if o.parent is None: o.parent=e
    l=math.hypot(*d); d=(d[0]/l,d[1]/l); yaw=math.atan2(-d[1],-d[0]); e.scale=(k,)*3; e.rotation_euler=(0,0,yaw); z0=clear-lo[2]*k; e.location=(nose[0]+d[0]*lo[0]*k,nose[1]+d[1]*lo[0]*k,z0); bpy.context.view_layer.update()
    if legs:
        for x,y in((-1.05,0),(.95,.55),(.95,-.55)):
            p=e.matrix_world@Vector((x,y,0)); q=e.matrix_world@Vector((x+.16,y,0)); z1=z0; tube([(p.x,p.y,z1),(p.x,p.y,min(.5,clear))],.11,M['wall2'],smooth=False); tube([(p.x,p.y,.7),(p.x,p.y,.12)],.07,M['steel'],smooth=False); tube([(q.x,q.y,z1),(p.x,p.y,.6)],.045,M['steel'],smooth=False); r=(0,0,yaw); box(p.x,p.y,.06,.66,.46,.12,M['dark'],.03,r); box(p.x,p.y,.135,.42,.30,.03,M['yellow'],.01,r)
    return e
def catch():
    o=box(0,8,-.1,60,60,.2,None,0); o.is_shadow_catcher=True; o.data.materials.append(M['floor'])
def baylight():
    for x,y in((-5,2.5),(5,2.5),(-5,8),(5,8)): spot((x,y,9.5),(x*.8,y+.5,1),1500,(.82,.90,1.),75,.7,.4)
    area((0,12.4,3.6),(0,3,1.2),14,900,(.30,.58,1.),5); area((-7,-4,3.),(1,5,1.6),4,620,(.58,.70,1.)); area((7.5,-3,2.6),(3,5,1.4),3,360,(1.,.70,.42)); area((0,4,.06),(0,4,3),8,150,(.38,.58,1.)); area((0,-6,5),(0,3,1.8),6,300,(.5,.62,.95))
def shoplight():
    spot((2.6,1.4,5.6),(3.4,2.4,1.2),1500,(1.,.80,.56),80,.7,.3); area((3.8,5.6,3),(3,1,1.4),4,380,(.35,.55,1.),3); area((-4,-3,3.2),(3,2,1.5),3,620,(1.,.70,.44)); area((3,1.6,.06),(3,2,3),5,90,(.95,.62,.36)); area((5,-5,3.4),(4,1,1.6),3,260,(.5,.6,.95))
LOW=dict(ship_badger=.30,ship_shop=.16)      # down on its knees, so he can reach it
SHOTS=dict(ship_comet=('bay','Comet',(.50,1.1),(-.80,-.60)),ship_badger=('bay','Badger',(.66,.7),(-.80,-.60)),ship_left=('bay','Badger',(-3.3,1.0),(.34,-.94)),ship_right=('bay','Comet',(3.3,1.0),(-.34,-.94)),ship_venge=('bay','Venge',(0,1.7),(0,-1)),ship_shop=('shop','Venge',(1.25,.55),(-.93,-.37)),ship_hall=('hall','Comet',(-4.6,13.2),(-.97,-.24)))
def one(k):
    kind,n,nose,d=SHOTS[k]; reset(5); base(); 
    if kind=='bay': world((.03,.045,.08),1.); baylight(); catch(); ship(n,nose,d,L=13. if n=='Venge' else 12.5,clear=LOW.get(k,1.2))
    elif kind=='shop': world((.045,.036,.030),1.); shoplight(); catch(); ship(n,nose,d,L=13.,clear=LOW[k])
    else: world((.05,.075,.13),1.2); area((-8,4,9),(0,13,1),6,2600,(.8,.9,1.)); area((8,6,3),(2,13,1),5,900,(.4,.65,1.)); area((0,2,-2),(0,13,1),6,500,(.4,.6,1.)); ship(n,nose,d,clear=1.55,legs=False)
if __name__=='__main__':
    out,scale,spp=sys.argv[1],float(sys.argv[2]),int(sys.argv[3])
    for k in sys.argv[4:]: t=time.time(); one(k); render(k,out,scale,spp,mk=.10 if k!='ship_shop' else .05,mist=(.045,.085,.17),near=10,far=22,bloom=.35); print(k,round(time.time()-t,1),flush=True)
