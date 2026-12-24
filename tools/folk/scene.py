import sys; sys.path[:0]=['/home/claude/bl','/home/claude/folk']; import math
import sets, rooms, bpy; from folk import *; import folk
sets.bay(); 
def rest(b=0): return {'uarm.L':(6,72+b,0),'uarm.R':(6,-72-b,0),'farm.L':(0,0,-22),'farm.R':(0,0,22),'hand.L':(0,8,-8),'hand.R':(0,-8,8),'fing.L':(0,22,0),'fing.R':(0,-22,0)}
p,g=build(0); a=rest(); a.update({'uarm.R':(0,-52,28),'farm.R':(0,18,78),'hand.R':(-40,0,-10),'fing.R':(0,-10,6),'chest':(2,0,-6),'spine':(2,0,0),'head':(-1,0,10),'neck':(3,0,4),'thigh.L':(-6,3,-4),'shin.L':(6,0,0),'thigh.R':(4,-4,6),'foot.L':(0,0,6)}); make(p,g,(-.62,.10,0),math.radians(52),a)
p,g=build(1); b=rest(2); b.update({'uarm.L':(4,58,-10),'farm.L':(0,-30,-70),'pelvis':(0,-3,0),'spine':(0,3,0),'chest':(-2,1,6),'head':(4,3,-8),'neck':(4,0,-4),'thigh.L':(-3,3,0),'thigh.R':(-9,2,0),'shin.R':(15,0,0),'foot.R':(-6,0,0)}); make(p,g,(.58,.0,0),math.radians(-48),b)
rooms.area((-2.6,-3.2,3.2),(0,0,1.3),1.2,95,(1.,.82,.62)); rooms.area((2.8,1.8,3.),(0,0,1.4),1.,120,(.45,.7,1.)); rooms.area((-2.6,1.8,3.),(0,0,1.4),1.,70,(.45,.7,1.))
o='/home/claude/folk/o/'; F=float(sys.argv[1]); W,H=int(1600*F),int(680*F)
shot(o+'scene_a.png',W,H,(0,-6.2,1.45),(0,0,1.18),lens=62,spp=40); shot(o+'scene_b.png',W,H,(1.12,-1.02,1.50),(-.40,.02,1.40),lens=40,spp=40)
