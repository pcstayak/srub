// Original procedural dry-charcoal stamps for the readiness outlines.
// Generate reproducibly at high resolution; only opacity is retained.
// CSS colors the stamps and moves a soft pressure wave around their perimeter.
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
    // A bent stroke center, pressure variation, and a rough, crumbling edge.
    const drift=(noise(x,y,11,seed)-.5)*.020+(noise(x,y,34,seed+1)-.5)*.010;
    const pressure=noise(x,y,8,seed+2);
    const width=(isRing?.067:.040)+(pressure-.5)*(isRing?.048:.044);
    const center=isRing?.416:.043;
    const d=isRing?Math.hypot(x-.5,y-.5):hexDistance(x,y);
    const edge=width-Math.abs(d-center-drift);
    const fray=(noise(x,y,105,seed+3)-.5)*(isRing?.026:.020);
    const shape=smooth(-.006,.010,edge+fray);
    if(shape<=0)continue;
    // Dry media is deposited into the tooth of the paper rather than
    // producing an even fill. The low-frequency pores survive downscaling.
    const coarse=noise(x,y,isRing?34:52,seed+4);
    const fine=noise(x,y,isRing?100:135,seed+5);
    const flecks=hash(i,j,seed+6);
    const pores=smooth(.20,.50,coarse*.70+fine*.30);
    const tooth=.82+.18*noise(x,y,240,seed+7,.68);
    const abrasion=smooth(.15,.48,noise(x,y,17,seed+8));
    const pinholes=flecks<.07?flecks/.07*.30:1;
    const a=shape*(.20+.80*pores)*tooth*(.52+.48*abrasion)*pinholes;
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
