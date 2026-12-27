// sol.js - the small 3D painter behind the end of Act 3's first half (V1.44.0). Module SOL. WebGL2, no library, one canvas that is laid over the game's own picture.
//   sun()     a living sun: plasma, infected veins, eyes with lids, a mouth with rows of teeth, flares. Everything is worked out per pixel, so it can be as big as it wants to be
//   tubes()   tentacles: a line of points [x, y, z, thickness] becomes flesh with suckers, lit by the sun
//   world()   a planet or a dwarf planet at any size, with cracks that glow when it is about to break
//   ship()    a model in parts (nova.js)
// Units: pixels of the game's screen (GAME_W x GAME_H). begin() clears, the painters add, end(c) puts it on the 2D canvas. Without WebGL2 ok() is false and sun.js paints flat pictures.
const SOL = (function () {
  "use strict";
  const S = { ok: null, why: "", q: 1, ms: 0, lost: 0, calls: 0 }, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let gl = null, cv = null, W = 0, H = 0, P = {}, noise = null, quad = null, tube = null, nodes = null, VW = 1, VH = 1;
  const HEAD = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n";
  const NOISE = `uniform sampler2D N;
float n1(vec2 p){return texture(N,p*0.00390625).r;}
vec4 n4(vec2 p){return texture(N,p*0.00390625);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n1(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.3;a*=.5;}return s/.9375;}
float ridge(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){float v=1.-abs(n1(p)*2.-1.);s+=a*v*v;p=mat2(1.7,1.1,-1.1,1.7)*p+9.1;a*=.5;}return s/.875;}
// noise on a ball without a seam: three sides mixed
float tri(vec3 s,float k,float o){vec3 w=pow(abs(s),vec3(4.));w/=w.x+w.y+w.z;return fbm(s.yz*k+o)*w.x+fbm(s.zx*k+o+31.)*w.y+fbm(s.xy*k+o+67.)*w.z;}
float trir(vec3 s,float k,float o){vec3 w=pow(abs(s),vec3(4.));w/=w.x+w.y+w.z;return ridge(s.yz*k+o)*w.x+ridge(s.zx*k+o+31.)*w.y+ridge(s.xy*k+o+67.)*w.z;}
`;
  const QV = HEAD + `layout(location=0) in vec2 a;uniform vec4 box;uniform vec2 V;out vec2 px;void main(){px=mix(box.xy,box.zw,a);gl_Position=vec4(px.x/V.x*2.-1.,1.-px.y/V.y*2.,0.,1.);}`;

  // ── The sun ──
  const SUN = HEAD + NOISE + `in vec2 px;out vec4 o;
uniform vec2 C;uniform float R,T,turn,mouth,wide,anger,hurt,dim,charge,pupil,scream,green;uniform vec2 look;uniform vec4 lid;uniform vec4 FL[8];uniform vec4 SC[6];uniform float lite;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 heat(float v){vec3 c=mix(vec3(.035,.004,.010),vec3(.30,.018,.020),smoothstep(.0,.34,v));c=mix(c,vec3(.86,.10,.025),smoothstep(.30,.60,v));c=mix(c,vec3(1.,.42,.07),smoothstep(.56,.80,v));return mix(c,vec3(1.,.88,.52),smoothstep(.80,1.,v));}
// one eye. q: where we are in the face, c: its middle, r: how big, op: how far open
vec4 eye(vec2 q,vec2 c,float r,float op,float tilt,float ins,out float rim){vec2 e=rot(tilt)*(q-c)/r;float l=length(e*vec2(1.,1.));rim=smoothstep(1.95,.95,l)*smoothstep(.0,.05,op);float br=anger*(.34+.80*(e.x*ins+.25));float up=op*(1.-e.x*e.x)*.95-max(br,0.)*op,dn=op*.72*(1.-e.x*e.x);float in_=smoothstep(.0,.05,up-e.y)*smoothstep(.0,.05,e.y+dn)*step(l,1.02);
 if(in_<=0.)return vec4(0.);vec2 g=e-look*.42;float d=length(g);float a=atan(g.y,g.x);
 float vein=smoothstep(.62,.86,ridge(vec2(a*9.,d*7.+c.x*40.)))*smoothstep(.45,.95,d);
 vec3 col=mix(vec3(.34,.045,.030),vec3(.95,.30,.08),clamp(vein*1.1,0.,1.));col*=mix(1.,.22,smoothstep(.40,1.05,l));col=mix(col,vec3(.85,.35,.12),smoothstep(.7,1.,l)*.6);
 float ir=.40;float fib=.55+.45*n1(vec2(a*26.,d*9.));vec3 iris=mix(vec3(1.,.86,.36),vec3(1.,.36,.05),smoothstep(.10,.4,d))*(fib+.35);iris=mix(iris,vec3(.35,1.,.12),green*smoothstep(.27,.38,d)*.7);
 col=mix(col,iris*1.35,smoothstep(ir,ir-.05,d));col=mix(col,vec3(.03,.0,.0),smoothstep(.05,.0,abs(d-ir))*.8);
 float pw=mix(.055,.20,pupil);float pd=length(g/vec2(pw,mix(.075,.37,pupil)));col=mix(col,vec3(.0),smoothstep(1.08,.92,pd));
 col+=vec3(1.,.9,.7)*smoothstep(.09,.02,length(e-vec2(-.16,.20)))*.7;col*=.30+.70*smoothstep(.0,.42,up-e.y);
 return vec4(col*(1.05+.35*anger),in_);}
void main(){vec2 p=(px-C)/R*vec2(1.,-1.);float r=length(p),an=atan(p.y,p.x);vec3 col=vec3(0.);float al=0.;
 // what is outside: the glow, with rays that crawl, and loops of fire
 float shake=scream*.012*sin(T*1.9+an*13.);
 {float d=max(r-1.,0.);float ray=.55+.9*fbm(vec2(an*5.1+T*.01,d*3.-T*.035))*smoothstep(3.1416,2.9,abs(an))+.9*fbm(vec2((an>0.?an-6.2832:an)*5.1+T*.01+77.,d*3.-T*.035))*(1.-smoothstep(3.1416,2.9,abs(an)));
  float g=exp(-d*(5.2-1.6*charge))*.85*ray+exp(-d*1.5)*.20;vec3 gc=mix(vec3(1.,.16,.05),vec3(1.,.50,.14),clamp(exp(-d*13.)+charge*.4,0.,1.));col=gc*g*(1.+.8*scream+.9*charge);al=clamp(g*.42,0.,.8);
  for(int i=0;i<8;i++){vec4 f=FL[i];if(f.z<=0.)continue;vec2 b=vec2(cos(f.x),sin(f.x));vec2 q=vec2(dot(p,vec2(-b.y,b.x)),dot(p,b)-.985);float h=f.y*f.z,wd=f.w;vec2 e=q/vec2(wd,h);float l=length(e);float wob=(n1(vec2(acos(clamp(e.x/max(l,.001),-1.,1.))*9.,T*.09+f.x*9.))-.5)*.34;float th=acos(clamp(e.x/max(l,.001),-1.,1.));float band=exp(-pow((l-1.+wob)*(1.9+2.*(1.-f.z)),2.)*4.);float st=ridge(vec2(th*5.+f.x*5.-T*.03,l*26.));float strand=.10+1.5*st*st*st+.35*fbm(vec2(th*16.-T*.12,l*9.));float v=band*strand*smoothstep(-.06,.02,q.y)*smoothstep(0.,.35,f.z);col+=heat(clamp(.55+.5*strand*band,0.,1.))*v*1.5;al=max(al,clamp(v,0.,1.)*.9);}
 }
 float edge=1.+shake+.010*(n1(vec2(an*30.,T*.05))-.5);
 if(r<edge){vec2 pp=p/edge;float rr=min(length(pp),.9999);vec3 n=vec3(pp,sqrt(1.-rr*rr));
  // turned: the face comes round from the other side
  float ta=(1.-turn)*3.4,ca=cos(ta),sa=sin(ta);vec3 s=vec3(n.x*ca+n.z*sa,n.y,-n.x*sa+n.z*ca);
  vec2 q=s.xy/(1.+max(s.z,-.6));float front=smoothstep(-.25,.05,s.z);
  // the face pulls the skin around with it
  vec2 mc=vec2(.0,-.20);vec2 md=q-mc;float ma=atan(md.y,md.x);float mr=mix(.085,wide,mouth);vec2 mshape=vec2(1.04,mix(.86,1.,mouth));float lip=mr*(1.+.26*(n1(vec2(abs(ma)*9.+3.,T*.02))-.5)+.05*sin(ma*3.+T*.02));float ml=length(md/mshape);float rho=ml/max(lip,.001);
  float pull=exp(-max(ml-lip,0.)*6.)*max(mouth,.45)*front;
  vec3 s2=s+vec3(md*pull*.35,0.);
  float t=T*.004;float w1=tri(s2,34.,t*9.),w2=tri(s2+vec3(w1*.10),86.,-t*14.);float gran=tri(s2+vec3(w2*.05),250.,t*22.);
  float crack=trir(s2+vec3(w1*.16,w2*.10,0.),44.,t*2.);
  float v=.16+.46*w2*w2*1.7+.16*(gran-.5)+.55*smoothstep(.52,.86,crack)*(.6+.6*w1);v+=pull*.30+charge*.22+anger*.07;
  v-=.34*smoothstep(.52,.78,w1);float mu=n.z;v*=.52+.55*mu;
  // it is hurt: burnt places that cool down
  float burn=0.;for(int i=0;i<6;i++){vec4 z=SC[i];if(z.w<=0.)continue;float d=distance(s,z.xyz);float k=smoothstep(.34,.05,d+.10*(w2-.5))*z.w;burn=max(burn,k);}v=mix(v,.05+.9*smoothstep(.62,.9,crack),burn*.85);
  vec3 c=heat(clamp(v,0.,1.));
  // what lives in it: green veins, under the skin
  float ve=trir(s2+vec3(.3,.1,.7),30.,3.);float gv=smoothstep(.66,.93,ve)*smoothstep(.40,.62,tri(s,16.,50.))*(.75+.35*sin(T*.05+w1*9.));c=mix(c,vec3(.24,.78,.10)*(.45+.6*mu),gv*.72*green);c+=vec3(.10,.42,.05)*gv*green*.35;
  // folds around the mouth
  float fold=.5+.5*sin(rho*15.-1.2+4.*w1);c*=1.-pull*.70*fold;
  if(front>0.){float rm,m2=0.;vec4 e;vec3 lids=vec3(.16,.012,.02);
   #define EYE(cx,cy,r_,op_,tl,in_) e=eye(q,vec2(cx,cy),r_,op_,tl,in_,rm);c=mix(c,mix(lids,heat(.40),.10+.55*w2*w2),rm*.93*front);c=mix(c,e.rgb,e.a*front);
   EYE(-.365,.262,.215,lid.x,-.12,1.) EYE(.300,.300,.128,lid.y,.16,-1.) EYE(.505,.150,.098,lid.y,.30,-1.) EYE(.520,.395,.066,lid.z,.4,-1.) EYE(.060,.455,.072,lid.z,.05,-1.) EYE(-.640,-.03,.080,lid.w,-.5,1.) EYE(.700,-.12,.060,lid.w,.7,-1.)
   if(rho<1.12){float k=smoothstep(1.12,1.,rho)*front;vec3 gum=mix(vec3(.30,.02,.03),vec3(.62,.07,.05),w2);c=mix(c,gum*(.6+.7*smoothstep(1.10,1.0,rho)),k);
    if(rho<1.){float dep=1.-rho;float ang=ma/6.2832;float fl=fbm(vec2(abs(ma)*11.,dep*22.+T*.05));vec3 th=mix(vec3(.30,.022,.016),vec3(.012,.0,.004),smoothstep(.0,.42,dep));th*=.45+.9*fl;th*=.62+.38*smoothstep(-.2,.7,sin(dep*38.+fl*3.));
     float deep=smoothstep(.50,1.,dep);th+=heat(clamp(.12+deep*(.42+.7*charge+.35*scream)*(.5+.8*fbm(vec2(abs(ma)*7.,dep*13.-T*.09))),0.,1.))*deep*(.5+.8*charge+.5*scream);
     c=mix(c,th,front);
     // the teeth: long and short, no two the same, and the ones behind are in the dark
     for(int i=3;i>=0;i--){float fi=float(i);float base=1.03-fi*.17;float cnt=19.-fi*3.;float x=ang*cnt+fi*.5+.06*sin(T*.05+fi*2.);float fj=floor(x);float b2=9.,bw=0.,bx=0.,bl=1.;
      for(int k=-1;k<=1;k++){float id=mod(fj+float(k),cnt);vec4 rn=n4(vec2(id*7.3+fi*31.,11.+fi*17.));float len=(.10+.25*rn.g*rn.g*1.5)*(1.-fi*.10)*mix(1.5,1.,smoothstep(.0,.5,mouth));float cx=fj+float(k)+.5+(rn.r-.5)*.35;float in2=base-rho;float t=in2/len;float curve=(rn.b-.5)*.9*t*t;float hw=(.30+.17*rn.a)*pow(max(1.-t,0.),.72);float d=abs(x-cx-curve)-hw;if(t>-.12&&t<1.&&d<b2){b2=d;bw=hw;bx=(x-cx-curve)/max(hw,.01);bl=t;}}
      if(b2<0.){vec3 bone=mix(vec3(.30,.07,.045),vec3(.86,.70,.48),smoothstep(-.05,.38,bl));bone=mix(bone,vec3(.97,.90,.74),smoothstep(.55,1.,bl)*.6);bone*=.34+.66*sqrt(max(1.-bx*bx,0.))+.14*bx;bone*=.86+.22*n1(vec2(bx*9.+fi*20.,bl*60.));bone*=1.-fi*.235;bone=mix(bone,vec3(.35,.62,.12)*(1.-fi*.2),green*.35*smoothstep(.35,.0,bl));c=mix(c,bone,smoothstep(0.,-.035,b2)*front);}
      else if(b2<.10)c*=mix(1.,.62+3.8*b2,front);}}}
  }
  // light on the ball itself: a hot rim, a dark place at the edge of it
  float rim=pow(1.-mu,3.);c+=vec3(1.,.36,.10)*rim*(.85+.7*charge);c+=vec3(1.,.55,.25)*hurt*(.35+.6*w2);
  float aa=smoothstep(edge,edge-1.6/R,r);col=mix(col,c,aa);al=mix(al,1.,aa);}
 col*=dim;o=vec4(col,al);}`;

  // ── Tentacles ──  a: how far along (0 to 1) and round it, b: which one
  const TV = HEAD + `layout(location=0) in vec2 a;uniform sampler2D D;uniform vec2 V;uniform int row,cnt;out vec3 nrm;out vec2 uv;out float dep;out vec3 wp;
vec4 nd(float i){i=clamp(i,0.,float(cnt-1));int j=int(floor(i));vec4 p0=texelFetch(D,ivec2(max(j-1,0),row),0),p1=texelFetch(D,ivec2(j,row),0),p2=texelFetch(D,ivec2(min(j+1,cnt-1),row),0),p3=texelFetch(D,ivec2(min(j+2,cnt-1),row),0);float t=i-floor(i);return .5*((2.*p1)+(-p0+p2)*t+(2.*p0-5.*p1+4.*p2-p3)*t*t+(-p0+3.*p1-3.*p2+p3)*t*t*t);}
void main(){float i=a.x*float(cnt-1);vec4 p=nd(i),q=nd(i+.12),z=nd(i-.12);vec3 t=normalize(q.xyz-z.xyz+vec3(0.,0.,1e-4));vec3 up=abs(t.z)>.94?vec3(1.,0.,0.):vec3(0.,0.,1.);vec3 s=normalize(cross(t,up)),b=cross(s,t);float th=a.y*6.2832;float rr=p.w;vec3 n=s*cos(th)+b*sin(th);wp=p.xyz+n*rr;nrm=n;uv=vec2(a.x,a.y);dep=p.z;gl_Position=vec4(wp.x/V.x*2.-1.,1.-wp.y/V.y*2.,clamp(-wp.z/6000.,-.98,.98),1.);}`;
  const TF = HEAD + NOISE + `in vec3 nrm;in vec2 uv;in float dep;in vec3 wp;out vec4 o;uniform vec3 lp;uniform vec4 k;uniform vec3 fog;uniform float fg,T,len,green,seed;
// k: pinned, hot (it is about to strike), hurt flash, see through
void main(){vec3 n=normalize(nrm);if(n.z<-.25)discard;float u=uv.x*len,v=uv.y;vec2 q=vec2(u*26.+seed*50.,v*42.);float w=fbm(q*.8),r=ridge(q*vec2(.5,1.)+4.);
 float belly=smoothstep(.15,.10,abs(v-.36));
 vec3 c=mix(vec3(.045,.008,.022),vec3(.36,.030,.050),w);c=mix(c,vec3(.58,.10,.08),smoothstep(.62,.9,r)*.55);
 c=mix(c,vec3(.16,.62,.09),green*smoothstep(.60,.90,ridge(q*vec2(.22,.45)+20.))*.75);c=mix(c,vec3(.36,.42,.86)*.6,green*smoothstep(.55,.75,n1(q*.35+60.))*.30);
 c=mix(c,vec3(.66,.36,.30),belly*.75);
 // two rows of suckers
 for(int i=0;i<2;i++){float sv=i==0?.305:.415;float cu=u*1.9*3.2+float(i)*.5;vec2 e=vec2(fract(cu)-.5,(v-sv)*9.5);float d=length(e)*2.3;float on=belly;c=mix(c,vec3(.86,.55,.44),smoothstep(1.,.86,d)*on);c=mix(c,vec3(.16,.01,.03),smoothstep(.62,.5,d)*on);c=mix(c,vec3(.95,.30,.12),smoothstep(.24,.1,d)*on*(.4+.6*k.y));}
 n=normalize(n+vec3((w-.5)*.7,(r-.5)*.5,0.));vec3 L=normalize(lp-wp);float dl=max(dot(n,L),0.),key=max(dot(n,normalize(vec3(-.45,-.62,.62))),0.);float spec=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),26.);
 vec3 lit=c*(vec3(.16,.13,.20)+vec3(1.25,.55,.30)*dl*.95+vec3(.72,.74,.90)*key*.72)+vec3(1.,.55,.30)*spec*.55;float fr=pow(1.-max(n.z,0.),2.4);lit+=vec3(1.,.24,.07)*fr*(.10+.60*max(dot(n,L)+.25,0.));
 lit+=vec3(1.,.35,.08)*k.y*(.20+.65*smoothstep(.6,.9,r));
 // pinned: burnt to coal, the cracks still glow
 vec3 coal=vec3(.055,.05,.06)*(.5+1.1*key)+vec3(1.,.38,.08)*smoothstep(.74,.95,r)*(.55+.35*sin(T*.07+u*3.))+vec3(.5,.5,.6)*spec*.3;lit=mix(lit,coal,k.x);lit+=vec3(1.,.9,.8)*k.z*.8;
 lit=mix(lit,fog*(.55+.6*key),fg);float a=1.-k.w;o=vec4(lit*a,a);}`;

  // ── Worlds ──
  const WF = HEAD + NOISE + `in vec2 px;out vec4 o;uniform vec2 C;uniform float R,T,spin,tilt,kind,crack,heat_,seed,night;uniform vec3 L,A;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float craters(vec3 s,float k){vec3 w=pow(abs(s),vec3(6.));w/=w.x+w.y+w.z;float h=0.;for(int j=0;j<3;j++){vec2 g=(j==0?s.yz:j==1?s.zx:s.xy)*k+float(j)*7.3+seed;vec2 b=floor(g);float m=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=b+vec2(x,y);vec4 r=n4(c*3.7+.5);float d=length(g-c-r.xy)/(.16+.42*r.z*r.z);if(d<1.35)m+=(d<1.?(d*d*1.0-.85):(1.35-d)*.43)*(.4+.6*r.w);}h+=m*(j==0?w.x:j==1?w.y:w.z);}return h;}
float hgt(vec3 s){if(kind<.5)return tri(s,40.+seed,seed)*.9+craters(s,2.6)*.32+craters(s,6.5)*.16;return tri(s,30.,seed)*.75+tri(s,120.,seed+9.)*.25;}
void main(){vec2 p=(px-C)/R*vec2(1.,-1.);float r=length(p);vec3 col=vec3(0.);float al=0.;float at=kind>.5?1.:.0;
 {float d=max(r-1.,0.);float k=exp(-d*(kind>.5?26.:60.))*(kind>.5?.9:.0)*smoothstep(-.35,.5,dot(normalize(vec3(p,.25)),L));col=A*k;al=k*.6;float h=exp(-d*9.)*heat_;col+=vec3(1.,.42,.12)*h;al=max(al,h*.8);}
 float lump=kind<.5?.018*(n1(vec2(atan(p.y,p.x)*9.,seed*9.))-.5):0.;if(r<1.+lump){vec2 q=p/(1.+lump);float z=sqrt(max(1.-dot(q,q),0.));vec3 n=vec3(q,z);vec3 s=n;s.xy=rot(tilt)*s.xy;s.xz=rot(spin)*s.xz;
  float e=.012;vec3 tx=normalize(cross(vec3(0.,1.,.02),s)),ty=cross(s,tx);float h=hgt(s),hx=hgt(normalize(s+tx*e)),hy=hgt(normalize(s+ty*e));vec2 g=vec2(hx-h,hy-h)/e;
  vec3 nb;{vec3 a=s-(tx*g.x+ty*g.y)*(kind<.5?.16:.10);a.xz=rot(-spin)*a.xz;a.xy=rot(-tilt)*a.xy;nb=normalize(a);}
  vec3 c;float gloss=0.;if(kind<.5){c=mix(vec3(.24,.20,.19),vec3(.62,.55,.50),smoothstep(.15,.75,h));c=mix(c,vec3(.80,.72,.62),smoothstep(.55,.8,tri(s,14.,seed+40.))*.5);c*=.78+.44*tri(s,230.,3.);}
  else{float sea=.47;float land=smoothstep(sea,sea+.02,h);vec3 l=mix(vec3(.17,.26,.12),vec3(.44,.36,.22),smoothstep(sea,sea+.16,h));l=mix(l,vec3(.80,.78,.76),smoothstep(sea+.18,sea+.26,h));vec3 w=mix(vec3(.03,.10,.20),vec3(.06,.26,.34),smoothstep(sea-.12,sea,h));c=mix(w,l,land);nb=mix(n,nb,land);gloss=1.-land;c=mix(c,vec3(.86,.90,.94),smoothstep(.80,.92,abs(s.y)+.10*(h-.5)));
   float cl=smoothstep(.50,.72,tri(s+vec3(T*.00012,0.,0.),52.,seed+90.)*.75+tri(s,170.,seed+20.)*.25);c=mix(c,vec3(.93,.95,.98),cl*.88);nb=normalize(mix(nb,n,cl*.7));gloss*=1.-cl;}
  float d=dot(nb,L);float day=smoothstep(-.12,.75,d);vec3 lc=mix(vec3(1.,.52,.34),vec3(1.,.93,.86),smoothstep(0.,.8,day));vec3 lit=c*(lc*day*1.45+vec3(.030,.034,.055)*(1.-night*.5));lit+=vec3(1.,.8,.55)*gloss*pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),60.)*.9*day;
  float cr=trir(s,16.,seed+5.);float cq=cr+.10*(tri(s,60.,2.)-.5),ct=.96-.20*crack;float ck=smoothstep(ct,ct+.06,cq)*step(.001,crack);lit=mix(lit,lit*.25,smoothstep(ct-.13,ct,cq)*step(.001,crack)*.85);lit+=vec3(1.,.50,.14)*ck*(1.4+.5*sin(T*.12))+vec3(1.,.9,.6)*ck*ck*.8;
  lit+=vec3(1.,.34,.08)*heat_*pow(1.-z,1.4)*1.8;float at2=at*pow(1.-z,2.6);lit=mix(lit,A*1.25*smoothstep(-.3,.5,dot(n,L)),at2*.85);
  float aa=smoothstep(1.+lump,1.+lump-1.5/R,r);col=mix(col,lit,aa);al=mix(al,1.,aa);}
 o=vec4(col,al);}`;

  // ── Models ──  in parts, each with its own place. pt: how a part is moved, md: the whole ship
  const MV = HEAD + `layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec2 t;uniform mat4 md,pt;uniform mat3 nm;uniform vec2 V;uniform float k;out vec3 nrm,wp,op;out vec2 uv;void main(){vec4 p=md*(pt*vec4(a/k,1.));wp=p.xyz;op=a/k;nrm=nm*(mat3(pt)*n);uv=t;gl_Position=vec4(p.x/V.x*2.-1.,1.-p.y/V.y*2.,clamp(-p.z/6000.,-.98,.98),1.);}`;
  const MF = HEAD + NOISE + `in vec3 nrm,wp,op;in vec2 uv;out vec4 o;uniform sampler2D X;uniform vec3 lp,lc,amb;uniform float T,burn,flash,glow,see,lk;
void main(){vec3 n=normalize(nrm);vec4 x=texture(X,uv);float g=clamp((1.-x.a)/.75,0.,1.);vec3 c=pow(x.rgb,vec3(2.2));
 float s=burn*(.35+.9*fbm(op.xy*60.+op.z*40.));float so=smoothstep(.42,.75,s);c=mix(c,vec3(.018,.014,.013),so);g*=1.-so;
 vec3 K=normalize(vec3(-.50,-.62,.62));vec3 L=lp-wp;L=normalize(L);float key=max(dot(n,K),0.),dl=max(dot(n,L),0.),wr=max(dot(n,L)*.6+.4,0.);vec3 h=normalize(K+vec3(0.,0.,1.)),h2=normalize(L+vec3(0.,0.,1.));
 float lum=dot(c,vec3(.3,.5,.2));float sp=pow(max(dot(n,h),0.),34.),s2=pow(max(dot(n,h2),0.),22.);
 vec3 lit=c*(amb+vec3(1.02,1.06,1.18)*key*1.75+lc*(dl*1.7+wr*.45)*lk)+vec3(.75,.85,1.)*sp*(.10+lum*1.1)+lc*s2*(.16+lum)*lk;
 lit+=lc*pow(1.-max(n.z,0.),3.)*max(dot(n,L)+.3,0.)*.7*lk;
 lit+=c*g*glow*2.6;lit+=vec3(1.,.36,.07)*smoothstep(.40,.46,s)*smoothstep(.56,.47,s)*(.9+.5*sin(T*.2+op.x*9.))*step(.02,burn);
 lit+=vec3(1.,.93,.85)*flash;lit=pow(lit/(1.+lit*.16),vec3(1./2.2));o=vec4(lit*see,see);}`;
  const models = {};
  // name.bin + name.webp (made by tools/model/novabake.py)
  function model(n) {
    const m = models[n] || (models[n] = { n, ok: false, gone: false }); if (m.job) return m; const im = new Image(); im.decoding = "async"; const a = fetch("./assets/" + n + ".bin").then(r => { if (!r.ok) throw new Error(n + " " + r.status); return r.arrayBuffer(); }), b = new Promise((y, z) => { im.onload = y; im.onerror = z; }); im.src = "./assets/" + n + ".webp";
    m.job = Promise.all([a, b]).then(([d]) => { m.raw = d; m.im = im; if (start()) upload(m); }).catch(e => { m.gone = true; S.why = String(e); }); return m;
  }
  function upload(m) {
    const v = new DataView(m.raw), hn = v.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(m.raw, 4, hn))), o = 4 + hn, vb = new Uint8Array(m.raw, o, h.n * 16), wide = h.n > 65535, ib = new Uint8Array(m.raw, o + h.n * 16, h.i * (wide ? 4 : 2)); m.h = h; m.wide = wide; m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
    const A = gl.createBuffer(), B = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, A); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, 16, 12);
    m.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); let src = m.im; if (IS_LOW()) { src = document.createElement("canvas"); src.width = src.height = 1024; src.getContext("2d").drawImage(m.im, 0, 0, 1024, 1024); } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); m.at = {}; h.p.forEach(p => { m.at[p[0]] = p; }); m.ok = true;
  }
  const IS_LOW = () => typeof IS_MOBILE !== "undefined" && IS_MOBILE;
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }, rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }, mv = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), sc = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]), ID = sc(1, 1, 1);
  // o: { m, x, y, z, k: pixels per unit, yaw: the way it looks, roll, pitch, spin: of the barrels, hide: { part: 1 }, off: { part: [x, y, z, ax, ay, az] }, only: [parts], light: [x, y, z], lc, lk, burn, flash, glow, see }
  function ship(o) {
    const m = models[o.m]; if (!m || !m.ok) return false; const u = use(P.mesh), h = m.h; gl.uniform2f(u.V, VW, VH); gl.uniform1f(u.k, h.k); const L = o.light || [0, 0, 100], c = o.lc || [1, 0.5, 0.26], a = o.amb || [0.30, 0.33, 0.46]; gl.uniform3f(u.lp, L[0], L[1], L[2]); gl.uniform3f(u.lc, c[0], c[1], c[2]); gl.uniform3f(u.amb, a[0], a[1], a[2]); gl.uniform1f(u.lk, o.lk === undefined ? 1 : o.lk); gl.uniform1f(u.T, o.t || 0); gl.uniform1f(u.burn, o.burn || 0); gl.uniform1f(u.flash, o.flash || 0); gl.uniform1f(u.glow, o.glow === undefined ? 1 : o.glow); gl.uniform1f(u.see, o.see === undefined ? 1 : o.see);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.uniform1i(u.X, 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(m.vao);
    const R3 = mul(rz(o.yaw || 0), mul(ry(o.pitch || 0), mul(rx(o.roll || 0), sc(-1, 1, 1)))), M = mul(mv(o.x, o.y, o.z || 0), mul(sc(o.k, o.k, o.k), R3)); gl.uniformMatrix4fv(u.md, false, M); gl.uniformMatrix3fv(u.nm, false, new Float32Array([R3[0], R3[1], R3[2], R3[4], R3[5], R3[6], R3[8], R3[9], R3[10]]));
    for (const [n, i0, cnt, mid] of h.p) { if (o.only ? !o.only.includes(n) : o.hide && o.hide[n]) continue; let p = ID; const f = o.off && o.off[n]; if (f) p = mul(mv(mid[0] + f[0], mid[1] + f[1], mid[2] + f[2]), mul(rz(f[5] || 0), mul(ry(f[4] || 0), mul(rx(f[3] || 0), mv(-mid[0], -mid[1], -mid[2]))))); if (n === "barrel" && o.spin) p = mul(p, mul(mv(0, 0, 0.1), mul(rx(o.spin), mv(0, 0, -0.1)))); gl.uniformMatrix4fv(u.pt, false, p); gl.drawElements(gl.TRIANGLES, cnt, m.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, i0 * (m.wide ? 4 : 2)); S.calls++; }
    gl.disable(gl.DEPTH_TEST); return true;
  }

  function prog(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  // four different fields of soft noise that repeat after 256 pixels
  function makeNoise() {
    const n = 256, D = new Uint8Array(n * n * 4); let s = 9; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let k = 0; k < 4; k++) { const F = [[32, 0.42], [64, 0.33], [128, 0.25]].map(([m, a]) => ({ m, a, g: Float32Array.from({ length: m * m }, r) })); let lo = 9, hi = -9; const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (const { m, a, g } of F) { const X = x * m / n, Y = y * m / n, i = X | 0, j = Y | 0; let u = X - i, w = Y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const q = (p, t) => g[(t % m) * m + (p % m)]; v += a * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w); } o[y * n + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n * n; i++) D[i * 4 + k] = 255 * (o[i] - lo) / (hi - lo); }
    noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, D); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  const SEG = 72, RND = 14, MAXN = 32;
  function start() {
    if (S.ok !== null) return S.ok;
    try {
      cv = document.createElement("canvas"); cv.width = cv.height = 16; gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "high-performance" }); if (!gl) throw new Error("no webgl2");
      cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); S.ok = false; S.lost++; }); cv.addEventListener("webglcontextrestored", () => { S.ok = null; P = {}; });
      build(); S.ok = true;
    } catch (e) { S.ok = false; S.why = String(e && e.message || e).slice(0, 400); } return S.ok;
  }
  function build() {
    P.sun = prog(QV, SUN); P.tube = prog(TV, TF); P.world = prog(QV, WF); P.mesh = prog(MV, MF); for (const n in models) if (models[n].raw) upload(models[n]); makeNoise();
    const va = (d, n) => { const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0); return a; }; quad = va(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
    const V = [], I = []; for (let i = 0; i <= SEG; i++) for (let j = 0; j <= RND; j++) V.push(i / SEG, j / RND); for (let i = 0; i < SEG; i++) for (let j = 0; j < RND; j++) { const a = i * (RND + 1) + j, b = a + RND + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } tube = va(new Float32Array(V), 2); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); tube.n = I.length;
    nodes = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, nodes); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // vw, vh: the size of the screen in the units everything is given in. q: pixels per unit
  function begin(vw, vh, q) { if (!start()) return false; VW = vw; VH = vh; S.q = q; const w = Math.max(8, Math.round(vw * q)), h = Math.max(8, Math.round(vh * q)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } W = w; H = h; gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); S.calls = 0; return true; }
  function end(c, o) { if (!S.ok) return; c.save(); if (o && o.mode) c.globalCompositeOperation = o.mode; c.globalAlpha = o && o.a !== undefined ? o.a : 1; c.imageSmoothingEnabled = true; c.drawImage(cv, 0, 0, VW, VH); c.restore(); }
  function use(p) { gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noise); gl.uniform1i(p.u.N, 0); return p.u; }
  function rect(u, x, y, m) { const a = Math.max(0, x - m), b = Math.max(0, y - m), c = Math.min(VW, x + m), d = Math.min(VH, y + m); if (c <= a || d <= b) return false; gl.uniform2f(u.V, VW, VH); gl.uniform4f(u.box, a, b, c, d); gl.uniform2f(u.C, x, y); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); S.calls++; return true; }
  const FLA = new Float32Array(32), SCA = new Float32Array(24);
  function sun(s) {
    const u = use(P.sun), f = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); }; f("R", s.R); f("T", s.t); f("turn", s.turn === undefined ? 1 : s.turn); f("mouth", clamp(s.mouth || 0, 0, 1)); f("wide", s.wide || 0.42); f("anger", s.anger || 0); f("hurt", s.hurt || 0); f("dim", s.dim === undefined ? 1 : s.dim); f("charge", s.charge || 0); f("pupil", s.pupil === undefined ? 0.6 : s.pupil); f("scream", s.scream || 0); f("green", s.green === undefined ? 1 : s.green);
    const L = s.look || [0, 0], l = s.lid || [0.8, 0.8, 0.8, 0.8]; gl.uniform2f(u.look, L[0], L[1]); gl.uniform4f(u.lid, l[0], l[1], l[2], l[3]); FLA.fill(0); (s.flares || []).slice(0, 8).forEach((q, i) => FLA.set(q, i * 4)); gl.uniform4fv(u.FL, FLA); SCA.fill(0); (s.scars || []).slice(-6).forEach((q, i) => SCA.set(q, i * 4)); gl.uniform4fv(u.SC, SCA); rect(u, s.x, s.y, s.R * (s.out || 2.6));
  }
  function world(w) {
    const u = use(P.world), f = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); }; f("R", w.R); f("T", w.t || 0); f("spin", w.spin || 0); f("tilt", w.tilt || 0); f("kind", w.kind || 0); f("crack", w.crack || 0); f("heat_", w.heat || 0); f("seed", w.seed || 1); f("night", w.night || 0); const L = w.light || [-0.4, 0.5, 0.75], m = Math.hypot(...L); gl.uniform3f(u.L, L[0] / m, L[1] / m, L[2] / m); const A = w.air || [0.35, 0.65, 1]; gl.uniform3f(u.A, A[0], A[1], A[2]); rect(u, w.x, w.y, w.R * 1.5);
  }
  // list: { p: [[x, y, z, r], ...] (at most 32), pin, hot, hurt, fade, fog, seed, len }.  z: towards you. light: where the sun is
  const ND = new Float32Array(MAXN * 4);
  function tubes(list, o) {
    if (!list.length) return; const u = use(P.tube); gl.uniform2f(u.V, VW, VH); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, nodes); gl.uniform1i(u.D, 1); gl.uniform1i(u.row, 0); gl.uniform1f(u.T, o.t || 0); gl.uniform3f(u.lp, o.light[0], o.light[1], o.light[2]); const g = o.fog || [0.10, 0.01, 0.02]; gl.uniform3f(u.fog, g[0], g[1], g[2]); gl.uniform1f(u.green, o.green === undefined ? 1 : o.green); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(tube);
    for (const t of list) { const n = Math.min(MAXN, t.p.length); for (let i = 0; i < n; i++) ND.set(t.p[i], i * 4); gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAXN, 1, 0, gl.RGBA, gl.FLOAT, ND); gl.uniform1i(u.cnt, n); gl.uniform4f(u.k, t.pin || 0, t.hot || 0, t.hurt || 0, t.fade || 0); gl.uniform1f(u.fg, t.fog || 0); gl.uniform1f(u.seed, t.seed || 0); gl.uniform1f(u.len, t.len || 6); gl.drawElements(gl.TRIANGLES, tube.n, gl.UNSIGNED_SHORT, 0); S.calls++; }
    gl.disable(gl.DEPTH_TEST);
  }
  return { S, T: { MAXN }, start, begin, end, sun, tubes, world, model, ship, models, ok: start, canvas: () => cv, gl: () => gl, use, prog, HEAD, NOISE, clearDepth: () => gl.clear(gl.DEPTH_BUFFER_BIT) };
})();
