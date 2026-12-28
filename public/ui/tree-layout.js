// Deterministic tree geometry. Trunk nodes run vertically; prerequisite
// edges grow outward from them. Extra tiers expand the view automatically.
export const TREE_NODE={width:112,height:108};
const REGIONS=['trunk','crown','roots'];
const round=n=>Math.round(n*100)/100;
const pt=(x,y)=>({x:round(x),y:round(y)});
// Taper each curved limb into an irregular, solid wood silhouette. Grain
// follows the same curve, so it remains legible even at mobile widths.
function limb(a,b,weight,region,endWidth=1.2){
  const dx=b.x-a.x,dy=b.y-a.y;
  const p1=pt(a.x+dx*.15+(region==='trunk'?-7:0),a.y+dy*.46);
  const p2=pt(b.x-dx*.28,b.y-dy*.13);
  const sample=t=>{const u=1-t;return pt(u*u*u*a.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*b.x,u*u*u*a.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*b.y);};
  const points=Array.from({length:21},(_,i)=>sample(i/20)),left=[],right=[];
  for(let i=0;i<points.length;i++){
    const p=points[i],lo=points[Math.max(0,i-1)],hi=points[Math.min(points.length-1,i+1)];
    const vx=hi.x-lo.x,vy=hi.y-lo.y,len=Math.hypot(vx,vy)||1,t=i/(points.length-1);
    const half=(endWidth+(weight-endWidth)*(1-t)**.72)/2;
    const rag=.8*Math.sin(i*1.71+.5)*Math.sin(Math.PI*t);
    left.push(pt(p.x-vy/len*(half+rag),p.y+vx/len*(half+rag)));
    right.push(pt(p.x+vy/len*(half-rag*.7),p.y-vx/len*(half-rag*.7)));
  }
  const shape='M'+[...left,...right.reverse()].map(p=>p.x+' '+p.y).join(' L')+' Z';
  return {region,weight,d:`M${a.x} ${a.y} C${p1.x} ${p1.y} ${p2.x} ${p2.y} ${b.x} ${b.y}`,shape,mid:sample(.50)};
}
export function layoutCharacterTree(definition){
  const byId=new Map();
  for(const n of definition){
    if(!n.id||byId.has(n.id)||!REGIONS.includes(n.region)||!Array.isArray(n.requires))throw Error('Invalid progression node');
    if(new Set(n.requires).size!==n.requires.length)throw Error('Duplicate prerequisite: '+n.id);
    if(n.region==='trunk'&&n.requires.length)throw Error('Starter cannot have prerequisites: '+n.id);
    if(n.region!=='trunk'&&!n.requires.length)throw Error('Non-starter needs a prerequisite: '+n.id);
    byId.set(n.id,n);
  }
  const trunk=definition.filter(n=>n.region==='trunk').sort((a,b)=>(a.affinity==='life'?-1:1)-(b.affinity==='life'?-1:1));
  if(!trunk.length)throw Error('Progression graph needs a starter');
  const depths=new Map(),visiting=new Set();
  function depth(id){
    if(depths.has(id))return depths.get(id);
    const n=byId.get(id);if(!n)throw Error('Unknown prerequisite: '+id);
    if(visiting.has(id))throw Error('Cyclic progression graph: '+id);
    visiting.add(id);const d=n.region==='trunk'?0:1+Math.max(...n.requires.map(depth));visiting.delete(id);depths.set(id,d);return d;
  }
  const rows=new Map();
  for(const n of definition.filter(n=>n.region!=='trunk')){
    const key=n.region+':'+depth(n.id);if(!rows.has(key))rows.set(key,[]);rows.get(key).push(n);
  }
  const extent=region=>Math.max(1,...definition.filter(n=>n.region===region).map(n=>depth(n.id)));
  const maxRow=Math.max(2,...[...rows.values()].map(r=>r.length));
  const minWidth=Math.max(336,Math.ceil(maxRow*(TREE_NODE.width+16)/.72));
  const width=Math.max(600,minWidth+64),cx=width/2,pitch=126,margin=86;
  const trunkHalf=Math.max(0,(trunk.length-1)*57);
  const centerY=margin+extent('crown')*pitch+trunkHalf;
  const height=centerY+trunkHalf+extent('roots')*pitch+margin;
  const nodes=trunk.map((n,i)=>({...n,tier:0,x:cx,y:centerY+(i-(trunk.length-1)/2)*114}));
  for(const row of rows.values()){
    row.forEach((n,i)=>{
      const tier=depth(n.id),sign=n.region==='crown'?-1:1;
      // Fan outward for deeper generations and retain generous tap spacing.
      const spread=Math.min(.89,.88+(tier-1)*.01);
      const x=cx+width*spread*((i+.5)/row.length-.5);
      nodes.push({...n,tier,...pt(x,centerY+sign*(trunkHalf+tier*pitch))});
    });
  }
  const positions=new Map(nodes.map(n=>[n.id,n]));
  const edges=nodes.flatMap(n=>n.requires.map(id=>({...limb(positions.get(id),n,Math.max(8,19-n.tier*3),n.region,5),from:id,to:n.id})));
  const structure=[limb(pt(cx,centerY+trunkHalf+29),pt(cx-2,centerY-trunkHalf-29),25,'trunk',14)];
  const tips=[],leaves=[];
  const clampX=x=>Math.max(23,Math.min(width-23,x));
  const clampY=y=>Math.max(17,Math.min(height-17,y));
  // Lateral forks emerge from the actual dependencies. Leaf silhouettes
  // are ambient ornament, not nodes; roots branch differently from crown.
  for(const e of edges){
    const n=positions.get(e.to),sign=e.region==='crown'?-1:1,side=n.x<cx?-1:1;
    const mid=e.mid;
    const tw=pt(clampX(mid.x+side*width*.17),clampY(mid.y+sign*24));
    structure.push(limb(mid,tw,7,e.region));
    const fork=pt(clampX(tw.x+side*width*.055),clampY(tw.y+sign*34));
    structure.push(limb(pt((tw.x+mid.x)/2,(tw.y+mid.y)/2),fork,3,e.region));
    if(sign<0)leaves.push({...tw,angle:side*55,shade:0},{...fork,angle:side*20,shade:1});
  }
  for(const n of nodes.filter(n=>n.region!=='trunk'&&!edges.some(e=>e.from===n.id&&e.region===n.region))){
    const sign=n.region==='crown'?-1:1,side=n.x<cx?-1:1;
    const outer=pt(clampX(n.x+side*width*.13),clampY(n.y+sign*62));
    const inner=pt(clampX(n.x-side*width*.08),clampY(n.y+sign*61));
    structure.push(limb(n,outer,6,n.region),limb(n,inner,4.2,n.region));
    const elbow=pt((n.x+outer.x)/2,(n.y+outer.y)/2);
    const fork=pt(clampX(outer.x+side*width*.045),clampY(outer.y-sign*21));
    structure.push(limb(elbow,fork,3.6,n.region));
    if(sign<0)leaves.push({...outer,angle:side*52,shade:1},{...inner,angle:-side*34,shade:0},{...fork,angle:side*85,shade:2});
  }
  // An empty side retains two small branches, rather than fake nodes.
  for(const region of ['crown','roots']){
    if(nodes.some(n=>n.region===region))continue;
    const sign=region==='crown'?-1:1,origin=pt(cx,centerY+sign*trunkHalf);
    for(const side of [-1,1]){
      const tip=pt(cx+side*width*.24,origin.y+sign*123);
      structure.push(limb(origin,tip,7,region));tips.push({region,...tip});
    }
  }
  return {width,height,minWidth,centerY,nodes,edges,structure,tips,leaves};
}
