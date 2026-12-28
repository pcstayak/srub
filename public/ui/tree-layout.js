// Deterministic tree geometry. Trunk nodes run vertically; prerequisite
// edges grow outward from them. Extra tiers expand the view automatically.
export const TREE_NODE={width:112,height:108};
const REGIONS=['trunk','crown','roots'];
const round=n=>Math.round(n*100)/100;
const pt=(x,y)=>({x:round(x),y:round(y)});
const path=(a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y;
  return `M${a.x} ${a.y} C${round(a.x+dx*.06)} ${round(a.y+dy*.52)} ${round(b.x-dx*.20)} ${round(b.y-dy*.22)} ${b.x} ${b.y}`;
};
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
  const width=Math.max(600,minWidth+64),cx=width/2,pitch=142,margin=117;
  const trunkHalf=Math.max(0,(trunk.length-1)*57);
  const centerY=margin+extent('crown')*pitch+trunkHalf;
  const height=centerY+trunkHalf+extent('roots')*pitch+margin;
  const nodes=trunk.map((n,i)=>({...n,tier:0,x:cx,y:centerY+(i-(trunk.length-1)/2)*114}));
  for(const row of rows.values()){
    row.forEach((n,i)=>{
      const tier=depth(n.id),sign=n.region==='crown'?-1:1;
      // Fan outward for deeper generations and retain generous tap spacing.
      const spread=Math.min(.88,.72+(tier-1)*.08);
      const x=cx+width*spread*((i+.5)/row.length-.5);
      nodes.push({...n,tier,...pt(x,centerY+sign*(trunkHalf+tier*pitch))});
    });
  }
  const positions=new Map(nodes.map(n=>[n.id,n]));
  const edges=nodes.flatMap(n=>n.requires.map(id=>({from:id,to:n.id,region:n.region,d:path(positions.get(id),n),weight:Math.max(4,10-n.tier*2)})));
  const structure=[{region:'trunk',weight:21,d:`M${cx} ${centerY-trunkHalf-35} Q${cx-7} ${centerY} ${cx+3} ${centerY+trunkHalf+35}`}];
  const tips=[];
  // Short, noninteractive twigs and root tendrils make the silhouette a
  // tree without inventing extra prerequisites or phantom characters.
  for(const n of nodes.filter(n=>n.region!=='trunk'&&!edges.some(e=>e.from===n.id&&e.region===n.region))){
    const sign=n.region==='crown'?-1:1,side=n.x<cx?-1:1;
    const end=pt(Math.max(28,Math.min(width-28,n.x+side*width*.105)),n.y+sign*70);
    const inner=pt(n.x-side*width*.07,n.y+sign*59);
    structure.push({region:n.region,weight:3.4,d:path(n,end)},{region:n.region,weight:2.2,d:path(n,inner)});
  }
  // An empty side retains two small branches, rather than fake nodes.
  for(const region of ['crown','roots']){
    if(nodes.some(n=>n.region===region))continue;
    const sign=region==='crown'?-1:1,origin=pt(cx,centerY+sign*trunkHalf);
    for(const side of [-1,1]){
      const tip=pt(cx+side*width*.24,origin.y+sign*123);
      structure.push({region,weight:5,d:path(origin,tip)});tips.push({region,...tip});
    }
  }
  return {width,height,minWidth,centerY,nodes,edges,structure,tips};
}
