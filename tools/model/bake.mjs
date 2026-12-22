import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs'; import fs from 'fs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>m.type()==='error'&&!/ERR_FAILED/.test(m.text())&&console.log(m.text()));
await p.route('**/*',r=>{const u=new URL(r.request().url()); if(u.hostname==='x.test'){const f='.'+u.pathname; return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('js')?'text/javascript':'text/html'}):r.fulfill({status:404})} const m=u.pathname.match(/three@0.170.0\/(.*)/); return m?r.fulfill({body:fs.readFileSync('node_modules/three/'+m[1]),contentType:'text/javascript'}):r.abort()});
await p.goto('http://x.test/bake.html'); await p.waitForFunction('self.ready',{timeout:60000}); fs.rmSync('fr',{recursive:true,force:true}); fs.mkdirSync('fr');
const go=async(n,w,h,o)=>fs.writeFileSync(`fr/${n}.png`,Buffer.from(await p.evaluate(([w,h,o])=>shot(w,h,o),[w,h,o]),'base64')), TAU=2*Math.PI, t0=Date.now(); let k=0;
for(let f=0;f<3;f++) for(let l=0;l<9;l++) for(let a=0;a<6;a++){ await go(`c_${f}_${l}_${a}`,640,544,{fold:f/2,lean:(l-4)/4,phi:a*TAU/6}); k++ }
for(let f=0;f<2;f++) for(let l=0;l<7;l++) for(let a=0;a<6;a++){ await go(`b_${f}_${l}_${a}`,512,436,{fold:f,lean:(l-3)/3,phi:a*TAU/6,paint:1}); k++ }
const phiHome=Math.atan2(.78,.62); for(let f=0;f<2;f++) for(let l=0;l<9;l++){ await go(`h_${f}_${l}`,1260,1068,{fold:f,lean:(l-4)/4,phi:phiHome}); k++ }      // for the menus and the film: big, light from above on the left when it flies to the right
for(let m=0;m<6;m++) for(let a=0;a<4;a++) for(let s=0;s<(m===3?3:1);s++){ await go(`t_${m}_${a}_${s}`,640,240,{tool:m,phi:a*TAU/4,spin:s*Math.PI/9,box:[-2.4,-.8,-.3,.3]}); k++ }
console.log(k,'pictures',(Date.now()-t0)/1000|0,'s'); await b.close();
