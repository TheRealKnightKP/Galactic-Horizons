import {p,b,go} from './page.mjs'; import fs from 'fs';  const TAU=2*Math.PI, t0=Date.now(); let k=0; const g=async(n,...a)=>{await go('fr/'+n,...a); k++}, only=process.argv.slice(2), want=n=>!only.length||only.includes(n);
const hull=await p.evaluate(()=>names('venge').filter(n=>!/^Turret/.test(n)).concat('Strut')), W={comet:640,venge:736,retri:928}, H={comet:544,venge:624,retri:788};
// the flying ships: lean x wings x light
for(const [s,ln,only] of [['comet',9],['venge',9,hull],['retri',7]]) if(want(s)) for(let f=0;f<3;f++) for(let l=0;l<ln;l++) for(let a=0;a<6;a++) await g(`${s}_${f}_${l}_${a}`,W[s],H[s],{ship:s,fold:f/2,lean:2*l/(ln-1)-1,phi:a*TAU/6,only});
if(want('badger')) for(let f=0;f<2;f++) for(let l=0;l<7;l++) for(let a=0;a<6;a++) await g(`badger_${f}_${l}_${a}`,512,436,{fold:f,lean:(l-3)/3,phi:a*TAU/6,paint:1});
// big, for the menus and the film: light from above on the left when it flies to the right
const home=Math.atan2(.78,.62); for(const s of ['comet','venge','retri']) if(want('big')) for(let f=0;f<2;f++) for(let l=0;l<9;l++) await g(`big_${s}_${f}_${l}`,1260,1068,{ship:s,fold:f,lean:(l-4)/4,phi:home});
if(want('guns')) for(let m=0;m<6;m++) for(let a=0;a<4;a++) for(let s=0;s<(m===3?3:1);s++) await g(`t_${m}_${a}_${s}`,640,240,{tool:m,phi:a*TAU/4,spin:s*Math.PI/9,box:[-2.4,-.8,-.3,.3]});
// the Vengeance's turret alone, turned in the game. Its middle is the middle of the box
if(want('turret')){ const x=(1022/1440-.5)*4; for(let a=0;a<4;a++) await g(`tur_${a}`,480,240,{ship:'venge',phi:a*TAU/4,only:['Turret'],box:[x-.4,x+.4,-.2,.2]}) }
// the Retribution in layers, for when something is missing. The lower half is the upper one mirrored: lean and light change sign
const LY={frame:['Frame','Drive','Braces','Pipes'],wing:['WingTop'],eng:['EngTop','EngDTop','EngGTop','EngSTop'],thr:['ThrTop','ThrDTop','ThrGTop','ThrSTop'],jaw:['JawTop'],core:['Core','Muz']};
if(want('layers')) for(const n in LY) for(let f=0;f<2;f++) for(let l=0;l<7;l++) for(let a=0;a<4;a++) await g(`ly_${n}_${f}_${l}_${a}`,928,788,{ship:'retri',fold:f,lean:(l-3)/3,phi:a*TAU/4,only:LY[n]});
console.log(k,'pictures',(Date.now()-t0)/1000|0,'s'); await b.close();
