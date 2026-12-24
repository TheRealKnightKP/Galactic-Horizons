// land.c : a piece of country seen from the air, 2048 x 2048, repeats without a seam. Rain runs over it first, then the evening sun. gcc -O3 -march=native -ffast-math -fopenmp -o land land.c -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define N 1024
#define M 2048
static float H[N*N],F[N*N],Hh[M*M],Fh[M*M],Sh[M*M],Ao[M*M],Tr[M*M]; static unsigned char O[M*M*3];
static unsigned hs(int x,int y,int s){unsigned n=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)s*1274126177u;n=(n^(n>>13))*1103515245u;n=(n^(n>>16))*2654435761u;return n^(n>>15);} static float U(unsigned h){return (h&0xffffff)/16777216.f;} static float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static float sm(float a,float b,float x){float t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static float ns(float x,float y,int P,int s){int X=floorf(x),Y=floorf(y);float u=x-X,v=y-Y,g[4];for(int i=0;i<4;i++){int a=i&1,b=i>>1;float t=U(hs(((X+a)%P+P)%P,((Y+b)%P+P)%P,s))*6.28318f;g[i]=cosf(t)*(u-a)+sinf(t)*(v-b);}float p=u*u*u*(u*(u*6-15)+10),q=v*v*v*(v*(v*6-15)+10);return((g[0]+(g[1]-g[0])*p)*(1-q)+(g[2]+(g[3]-g[2])*p)*q)*1.4f;}
static float fb(float x,float y,int P,int o,int s){float a=.5,r=0;for(int i=0;i<o;i++){r+=a*ns(x*P,y*P,P,s+i);a*=.5f;P*=2;}return r;} static float rd(float x,float y,int P,int o,int s){float a=.5,r=0,w=1;for(int i=0;i<o;i++){float n=1-fabsf(ns(x*P,y*P,P,s+i))*1.6f;n=n<0?0:n*n;r+=a*n*w;w=cl(n*1.5f,0,1);a*=.5f;P*=2;}return r;}
static int W(int i){return i&(N-1);} static int Q(int i){return i&(M-1);} static unsigned rs=12345; static float R(){rs=rs*1664525u+1013904223u;return (rs>>8)/16777216.f;}
static float bil(float*A,float x,float y,float*gx,float*gy){int X=floorf(x),Y=floorf(y);float u=x-X,v=y-Y,a=A[W(Y)*N+W(X)],b=A[W(Y)*N+W(X+1)],c=A[W(Y+1)*N+W(X)],d=A[W(Y+1)*N+W(X+1)];if(gx){*gx=(b-a)*(1-v)+(d-c)*v;*gy=(c-a)*(1-u)+(d-b)*u;}return(a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
static void put(float*A,float x,float y,float k){int X=floorf(x),Y=floorf(y);float u=x-X,v=y-Y;A[W(Y)*N+W(X)]+=k*(1-u)*(1-v);A[W(Y)*N+W(X+1)]+=k*u*(1-v);A[W(Y+1)*N+W(X)]+=k*(1-u)*v;A[W(Y+1)*N+W(X+1)]+=k*u*v;}
int main(){
  #pragma omp parallel for
  for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i+.5f)/N,y=(j+.5f)/N,wx=x+fb(x,y,3,4,60)*.12f,wy=y+fb(x,y,3,4,70)*.12f,c=fb(wx,wy,2,5,11),m=rd(wx,wy,4,7,33),k=sm(-.02f,.30f,c);H[j*N+i]=.30f+c*.42f+m*k*.42f+fb(x,y,16,5,90)*.02f;float rv=fabsf(fb(x+fb(x,y,9,3,81)*.03f,y+fb(x,y,9,3,86)*.03f,3,3,44)),q=sm(.004f,.075f,rv),e=.296f;if(H[j*N+i]>e)H[j*N+i]=e+(H[j*N+i]-e)*(.0f+q*.94f+.06f*sm(.0f,.02f,rv));}
  // rain
  for(int d=0;d<520000;d++){float x=R()*N,y=R()*N,dx=0,dy=0,v=1,w=1,s=0;for(int t=0;t<72;t++){float gx,gy,h=bil(H,x,y,&gx,&gy);if(h<.285f)break;dx=dx*.08f-gx*.92f;dy=dy*.08f-gy*.92f;float l=hypotf(dx,dy);if(l<1e-7f)break;dx/=l;dy/=l;float X=x+dx,Y=y+dy,nh=bil(H,X,Y,0,0),dh=nh-h,cp=fmaxf(-dh,.0005f)*v*w*5;put(F,x,y,w*.02f);if(s>cp||dh>0){float a=dh>0?fminf(dh,s):(s-cp)*.28f;s-=a;put(H,x,y,a);}else{float a=fminf((cp-s)*.28f,-dh);s+=a;put(H,x,y,-a*.94f);}v=sqrtf(fmaxf(0,v*v-dh*6));w*=.988f;x=X;y=Y;}}
  for(int p=0;p<1;p++){static float T[N*N];for(int j=0;j<N;j++)for(int i=0;i<N;i++){float a=0;for(int q=-1;q<2;q++)for(int r=-1;r<2;r++)a+=H[W(j+q)*N+W(i+r)]*(q||r?1:8);T[j*N+i]=a/16;}memcpy(H,T,sizeof H);}
  #pragma omp parallel for
  for(int j=0;j<M;j++)for(int i=0;i<M;i++){float x=(i+.5f)/2-.5f,y=(j+.5f)/2-.5f,u=(i+.5f)/M,v=(j+.5f)/M;float h=bil(H,x,y,0,0);Hh[j*M+i]=h+(h>.30f?fb(u,v,64,4,200)*.006f:0);Fh[j*M+i]=bil(F,x,y,0,0);float t=sm(.02f,.16f,fb(u,v,6,5,130)+.04f)*sm(.315f,.34f,h)*(1-sm(.56f,.68f,h));Tr[j*M+i]=t;}
  // forests stand a little above the ground: round heads
  #pragma omp parallel for
  for(int j=0;j<M;j++)for(int i=0;i<M;i++){if(Tr[j*M+i]<.25f)continue;float b=0;int C=5,X=i/C,Y=j/C;for(int q=-1;q<2;q++)for(int r=-1;r<2;r++){int a=X+r,e=Y+q,P=M/C+1;unsigned n=hs((a%P+P)%P,(e%P+P)%P,77);if(U(n)>Tr[j*M+i]*1.1f)continue;float cx=(a+.5f+(U(n*7u)-.5f)*.8f)*C,cy=(e+.5f+(U(n*13u)-.5f)*.8f)*C,rr=1.9f+1.7f*U(n*29u),d=hypotf(i-cx,j-cy)/rr;if(d<1)b=fmaxf(b,sqrtf(1-d*d)*rr*.0011f);}Hh[j*M+i]+=b;Tr[j*M+i]=b>0?1.f+b*100:.5f;}
  // the sun is low, upper left: long shadows. And less light in the valleys
  #pragma omp parallel for
  for(int j=0;j<M;j++)for(int i=0;i<M;i++){float h=Hh[j*M+i],s=1;for(int t=2;t<210;t+=t<30?2:5){float H2=Hh[Q(j-(int)(t*.73f))*M+Q(i-(int)(t*.68f))],need=h+t*.00125f;if(H2>need)s=fminf(s,1-cl((H2-need)*110,0,1));}Sh[j*M+i]=s;float a=0;for(int k=0;k<12;k++)for(int r=6;r<=54;r+=16){float e=(Hh[Q(j+(int)(sinf(k*.5236f)*r))*M+Q(i+(int)(cosf(k*.5236f)*r))]-h)/r;a+=e>0?e:0;}Ao[j*M+i]=1/(1+a*13);}
  #pragma omp parallel for
  for(int j=0;j<M;j++)for(int i=0;i<M;i++){int o=j*M+i;float h=Hh[o],gx=(Hh[j*M+Q(i+1)]-Hh[j*M+Q(i-1)])*150,gy=(Hh[Q(j+1)*M+i]-Hh[Q(j-1)*M+i])*150,l=sqrtf(gx*gx+gy*gy+1),nl=(gx*.53f+gy*.57f+.62f)/l,slope=1-1/l,u=(i+.5f)/M,v=(j+.5f)/M,n1=fb(u,v,9,6,300),n2=fb(u,v,60,4,310);float r,g,b;
    float grass[3]={.066f,.088f,.040f},dry[3]={.155f,.118f,.062f},rock[3]={.150f,.120f,.098f},high[3]={.250f,.215f,.180f},tree[3]={.026f,.050f,.026f},c[3]; float kd=sm(-.10f,.16f,n1+(h-.42f)*.9f),kr=sm(.16f,.34f,slope+n2*.12f),kh=sm(.56f,.74f,h+n1*.12f);for(int q=0;q<3;q++){c[q]=grass[q]*(1-kd)+dry[q]*kd;c[q]=c[q]*(1-kr)+rock[q]*kr;c[q]=c[q]*(1-kh)+high[q]*kh;c[q]*=1+n2*.55f;if(Tr[o]>=1)c[q]=tree[q]*(.8f+(Tr[o]-1)*.9f)*(1+n1*.6f);}
    // fields near the coast
    float fld=sm(.05f,.14f,fb(u,v,5,3,410))*sm(.315f,.325f,h)*(1-sm(.40f,.44f,h))*(1-sm(.10f,.18f,slope));if(fld>.4f&&Tr[o]<.6f){float a=.5f+floorf((ns(u*4,v*4,4,420)+.5f)*3)*.7f,ca=cosf(a),sa=sinf(a),X=(i*ca+j*sa)/46,Y=(-i*sa+j*ca)/30;unsigned n=hs((int)floorf(X),(int)floorf(Y),7);float ex=X-floorf(X),ey=Y-floorf(Y);float k=.7f+.6f*U(n);float t=U(n*3u);float w=(ex<.05f||ey<.07f)?.55f:1;c[0]=(.10f+.06f*t)*k*w;c[1]=(.105f+.02f*t)*k*w;c[2]=(.045f)*k*w;c[0]*=.92f+.16f*(((int)((-i*sa+j*ca)/3))&1);}
    float riv=0;float sun=fmaxf(0,nl)*Sh[o]*2.35f,sky=.62f*Ao[o];r=c[0]*(sun*1.02f+sky*.36f);g=c[1]*(sun*.70f+sky*.52f);b=c[2]*(sun*.40f+sky*.98f);
    float dp=sm(.305f,.19f,h),wr=.022f*(1-dp)+.008f*dp,wg=.062f*(1-dp)+.022f*dp,wb=.086f*(1-dp)+.046f*dp;float wav=1+fb(u,v,90,3,500)*.5f;float foam=sm(.0065f,.0f,fabsf(h-.3045f+n2*.004f))*.30f;if(h<.3055f){r=wr*wav;g=wg*wav;b=wb*wav;}if(riv>0){r=r*(1-riv)+.020f*riv;g=g*(1-riv)+.055f*riv;b=b*(1-riv)+.070f*riv;}r+=foam*.45f;g+=foam*.55f;b+=foam*.55f;
    // towns: streets and windows
    float tw=sm(.10f,.20f,fb(u,v,7,3,600))*sm(.309f,.316f,h)*(1-sm(.39f,.43f,h))*(1-sm(.10f,.2f,slope));if(tw>.05f&&Tr[o]<.6f){float a=.3f+floorf((ns(u*3,v*3,3,620)+.5f)*3)*.5f,ca=cosf(a),sa=sinf(a),X=(i*ca+j*sa)/15,Y=(-i*sa+j*ca)/11;int A=floorf(X),B=floorf(Y);float ex=X-A,ey=Y-B;unsigned n=hs(A,B,17);if(U(n)<tw){int road=ex<.16f||ey<.2f;if(road){r=r*.4f+.030f;g=g*.4f+.024f;b=b*.4f+.020f;}else{float k=.6f+.8f*U(n*5u);r=.075f*k*(.5f+sun*.4f);g=.062f*k*(.5f+sun*.38f);b=.058f*k*(.5f+sun*.36f);}}}
    float ex_=1.05f,R_=1-expf(-r*ex_),G_=1-expf(-g*ex_),B_=1-expf(-b*ex_);O[o*3]=powf(R_,.4545f)*255;O[o*3+1]=powf(G_,.4545f)*255;O[o*3+2]=powf(B_,.4545f)*255;}
  // lamps, over it all
  static float L[M*M];for(int k=0;k<90000;k++){float u=R(),v=R();float h=Hh[(int)(v*M)*M+(int)(u*M)];float tw=sm(.10f,.20f,fb(u,v,7,3,600))*sm(.309f,.316f,h)*(1-sm(.39f,.43f,h));if(R()>tw*.75f||Tr[(int)(v*M)*M+(int)(u*M)]>=.6f)continue;float i=u*M,j=v*M,a=.3f+floorf((ns(u*3,v*3,3,620)+.5f)*3)*.5f,ca=cosf(a),sa=sinf(a),X=(i*ca+j*sa)/15,Y=(-i*sa+j*ca)/11;if(R()<.7f)Y=floorf(Y)+.1f;else X=floorf(X)+.08f;X*=15;Y*=11;i=X*ca-Y*sa;j=X*sa+Y*ca;float p=.35f+.65f*R();for(int q=-7;q<8;q++)for(int r=-7;r<8;r++){float d=hypotf(q,r);L[Q((int)j+q)*M+Q((int)i+r)]+=p*(d<1?1.f:.17f*expf(-d*d*.05f));}}
  for(int o=0;o<M*M;o++){float k=L[o];if(k<=0)continue;O[o*3]=cl(O[o*3]+k*255,0,255);O[o*3+1]=cl(O[o*3+1]+k*176,0,255);O[o*3+2]=cl(O[o*3+2]+k*92,0,255);}
  fwrite(O,1,sizeof O,stdout);return 0;}
