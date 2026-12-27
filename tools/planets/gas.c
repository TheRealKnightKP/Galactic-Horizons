// gas.c : the top of the clouds of a gas giant, 2048 x 2048, repeats without a seam. Towers with shadows, holes that go down, lightning in the deep. gcc -O3 -march=native -ffast-math -fopenmp -o gas gas.c -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define M 2048
static float H[M*M],K[M*M],Sh[M*M]; static unsigned char O[M*M*3]; static int SD=0;
static unsigned hs(int x,int y,int s){unsigned n=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)(s+SD)*1274126177u;n=(n^(n>>13))*1103515245u;n=(n^(n>>16))*2654435761u;return n^(n>>15);} static float U(unsigned h){return (h&0xffffff)/16777216.f;} static float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static float sm(float a,float b,float x){float t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static float ns(float x,float y,int P,int s){int X=floorf(x),Y=floorf(y);float u=x-X,v=y-Y,g[4];for(int i=0;i<4;i++){int a=i&1,b=i>>1;float t=U(hs(((X+a)%P+P)%P,((Y+b)%P+P)%P,s))*6.28318f;g[i]=cosf(t)*(u-a)+sinf(t)*(v-b);}float p=u*u*u*(u*(u*6-15)+10),q=v*v*v*(v*(v*6-15)+10);return((g[0]+(g[1]-g[0])*p)*(1-q)+(g[2]+(g[3]-g[2])*p)*q)*1.4f;}
static float fb(float x,float y,int P,int o,int s){float a=.5,r=0;for(int i=0;i<o;i++){r+=a*ns(x*P,y*P,P,s+i);a*=.5f;P*=2;}return r;}
static float bl(float x,float y,int P,int o,int s){float a=.5,r=0;for(int i=0;i<o;i++){r+=a*(1-fabsf(ns(x*P,y*P,P,s+i))*2.2f);a*=.48f;P*=2;}return r;}
static int Q(int i){return i&(M-1);}
int main(int c_,char**v_){SD=c_>1?atoi(v_[1]):0;
  #pragma omp parallel for
  for(int j=0;j<M;j++)for(int i=0;i<M;i++){float x=(i+.5f)/M,y=(j+.5f)/M;float a=fb(x,y,2,4,10),b=fb(x,y,2,4,20);float X=x+a*.20f,Y=y+b*.20f;float a2=fb(X,Y,4,4,30),b2=fb(X,Y,4,4,40);X+=a2*.055f;Y+=b2*.055f;float big=fb(X,Y,3,4,50);float pu=bl(X,Y,9,5,60);float h=.42f+big*.75f+pu*.17f*sm(-.35f,.35f,big+.12f);H[j*M+i]=h;K[j*M+i]=a2*1.3f+b*.7f;}
  #pragma omp parallel for
  for(int j=0;j<M;j++)for(int i=0;i<M;i++){float h=H[j*M+i],s=1;for(int t=2;t<230;t+=t<30?2:5){float n=H[Q(j-(int)(t*.73f))*M+Q(i-(int)(t*.68f))],need=h+t*.0021f;if(n>need)s=fminf(s,1-cl((n-need)*14,0,1));}Sh[j*M+i]=s;}
  #pragma omp parallel for
  for(int j=0;j<M;j++)for(int i=0;i<M;i++){int o=j*M+i;float h=H[o],gx=(H[j*M+Q(i+2)]-H[j*M+Q(i-2)])*34,gy=(H[Q(j+2)*M+i]-H[Q(j-2)*M+i])*34,l=sqrtf(gx*gx+gy*gy+1),nl=fmaxf(0,(gx*.55f+gy*.58f+.60f)/l);float k=sm(-.35f,.40f,K[o]),d=sm(.14f,.72f,h);
    float dp[3]={.020f,.024f,.050f},md[3]={.100f+.12f*k,.072f+.055f*k,.120f-.03f*k},tp[3]={.40f+.16f*k,.31f+.10f*k,.33f-.05f*k};float r[3];for(int q=0;q<3;q++){float c=d<.5f?dp[q]+(md[q]-dp[q])*d*2:md[q]+(tp[q]-md[q])*(d-.5f)*2;r[q]=c;}
    float sun=nl*Sh[o]*1.75f,sky=.50f;r[0]*=sun*1.05f+sky*.55f;r[1]*=sun*.80f+sky*.62f;r[2]*=sun*.62f+sky*1.05f;for(int q=0;q<3;q++)O[o*3+q]=powf(1-expf(-r[q]*1.15f),.4545f)*255;}
  fwrite(O,1,sizeof O,stdout);return 0;}
