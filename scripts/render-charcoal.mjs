// Original procedural dry-charcoal stamps for the readiness outlines.
// Generate reproducibly at high resolution; only opacity is retained.
// CSS colors the static stamps; the visible pressure variation is drawn into them.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';

const out = fileURLToPath(new URL('../public/assets/', import.meta.url));
mkdirSync(out, {recursive:true});
const clamp = (v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const smooth = (a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
function hash(x,y,seed){
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1442695041);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y,scale,seed,stretch=1){
  x*=scale;y*=scale*stretch;
  const ix=Math.floor(x),iy=Math.floor(y),u=smooth(0,1,x-ix),v=smooth(0,1,y-iy);
  const a=hash(ix,iy,seed)*(1-u)+hash(ix+1,iy,seed)*u;
  const b=hash(ix,iy+1,seed)*(1-u)+hash(ix+1,iy+1,seed)*u;
  return a*(1-v)+b*v;
}
const hexHeight=1.15;
const hex=[[.5,0],[1,hexHeight*.25],[1,hexHeight*.75],[.5,hexHeight],[0,hexHeight*.75],[0,hexHeight*.25]];
function hexDistance(x,y){
  let distance=Infinity;
  for(let i=0;i<6;i++){
    const [ax,ay]=hex[i],[bx,by]=hex[(i+1)%6],dx=bx-ax,dy=by-ay;
    distance=Math.min(distance,(dx*(y-ay)-dy*(x-ax))/Math.hypot(dx,dy));
  }
  return distance;
}
function stamp(name,w,h,isRing,seed){
  const pixels=Buffer.alloc(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)/w,y=(j+.5)/w;
    // A single hand-drawn contour made from overlapping, uneven passes.
    // Low-frequency drift is larger than the fine broken graphite edges.
    const drift=(noise(x,y,6.8,seed)-.5)*.031+(noise(x,y,23,seed+1)-.5)*.013;
    const pressure=noise(x,y,5.1,seed+2);
    const width=(isRing?.049:.028)+(pressure-.5)*(isRing?.071:.049);
    const center=isRing?.418:.036;
    const d=isRing?Math.hypot(x-.5,y-.5):hexDistance(x,y);
    const signed=d-center-drift;
    const fray=(noise(x,y,112,seed+3)-.5)*(isRing?.023:.014);
    const primary=smooth(-.004,.006,width-Math.abs(signed)+fray);
    // Partial second strokes, like an artist lifting and reapplying the coal.
    const doubled=noise(x,y,7.2,seed+11);
    const secondary=smooth(-.002,.004,(isRing?.013:.007)-Math.abs(signed-(isRing?.068:.045)+(noise(x,y,15,seed+12)-.5)*.013))
      *smooth(.42,.77,doubled)*.72;
    // Faint broken charcoal dust just outside the confident stroke.
    const dust=smooth(-.003,.009,width+.015-Math.abs(signed))*smooth(.58,.83,noise(x,y,85,seed+13))*.31;
    const shape=Math.max(primary,secondary,dust);
    if(shape<=0)continue;
    const coarse=noise(x,y,isRing?42:58,seed+4);
    const fine=noise(x,y,isRing?123:158,seed+5);
    const flecks=hash(i,j,seed+6);
    const pores=smooth(.22,.59,coarse*.65+fine*.35);
    const tooth=.84+.16*noise(x,y,245,seed+7,.64);
    const abrasion=smooth(.14,.58,noise(x,y,13,seed+8));
    const pinholes=flecks<.045?flecks/.045*.26:1;
    const core=1-smooth(.55,1,Math.abs(signed)/Math.max(width,.004));
    const a=shape*(.26+.74*pores)*tooth*(.49+.51*abrasion)*pinholes*(.76+.24*core);
    pixels[j*w+i]=Math.round(clamp(a)*255);
  }
  execFileSync('magick',[
    '-size',w+'x'+h,'xc:black','-size',w+'x'+h,'-depth','8','gray:-',
    '-compose','CopyOpacity','-composite','-define','webp:lossless=true',
    join(out,name+'.webp')
  ],{input:pixels});
}
stamp('charcoal-hex',420,483,false,173);
stamp('charcoal-ring',320,320,true,731);
