import bpy,sys,math,mathutils
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def cam(loc,to,size=None,lens=50):
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s.collection.objects.link(o); o.location=loc; d=Vector(to)-Vector(loc); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); c.clip_end=1000
    if size: c.type='ORTHO'; c.ortho_scale=size
    else: c.lens=lens
    s.camera=o; return o
def sun(rot,e,col=(1,1,1)):
    l=bpy.data.lights.new('s','SUN'); l.energy=e; l.color=col; l.angle=.05; o=bpy.data.objects.new('s',l); bpy.context.scene.collection.objects.link(o); o.rotation_euler=rot
def out(p,w,h,spp=24,transp=True):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=spp; s.cycles.use_denoising=True; s.cycles.max_bounces=3; s.render.threads_mode='FIXED'; s.render.threads=2; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.render.film_transparent=transp; s.view_settings.view_transform='AgX' if False else 'Standard'; s.render.filepath=p; s.render.image_settings.file_format='PNG'; bpy.ops.render.render(write_still=True)
