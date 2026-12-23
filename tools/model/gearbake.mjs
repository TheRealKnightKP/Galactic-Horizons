import {p,b,go} from './page2.mjs'; import fs from 'fs'; fs.rmSync('gr',{recursive:true,force:true}); fs.mkdirSync('gr'); const TAU=2*Math.PI, SUN=Math.atan2(-.78,-.62);
// name: frames, lights, w, h, units shown across, middle
const L={light:[1,8,96,48,2,0],heavy:[1,8,160,104,1.8,.3],flak:[1,8,112,80,1.5,.15],mortar:[1,8,96,96,1.24,0],rack:[1,8,64,46,1.42,0],boneRack:[1,8,176,126,1.42,0],eye:[1,4,256,256,1.16,0],missile:[1,8,96,48,1.5,.03],foemissile:[1,8,96,48,1.5,.03],nuke:[1,8,128,72,1.34,-.05],claw:[2,8,72,48,1.3,.12],mine:[8,1,48,48,1.24,0],beacon:[6,1,64,64,1.1,0],cache:[1,1,80,80,1.12,0]};
for(const n in L){ const [f,l,w,h,span,cx]=L[n]; for(let i=0;i<f;i++) for(let a=0;a<l;a++) await go(`gr/${n}_${i}_${a}`,w*4,h*4,{n,f:i,phi:l>1?a*TAU/l:SUN,span,cx}) }
await go('gr/gate',1920,1920,{n:'gate',phi:SUN,span:2.4}); await go('gr/tower',1280,960,{n:'tower',phi:SUN+Math.PI,span:6.4,elev:9}); fs.writeFileSync('gr/list.json',JSON.stringify(L)); await b.close();
