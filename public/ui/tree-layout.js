// Deterministic, data-driven crown/root graph layout. The same definition
// supports branching and convergence (multiple prerequisites), with no
// hardcoded positions for individual creatures. Coordinates are view units.
export const TREE_NODE={width:112,height:108};
const REGIONS=['trunk','crown','roots'];
const ROUND=n=>Math.round(n*100)/100;
const pt=(x,y)=>({x:ROUND(x),y:ROUND(y)});
const path=(a,b)=>{
  const dy=b.y-a.y;
  return 'M'+a.x+' '+a.y+' C'+a.x+' '+ROUND(a.y+dy*.57)+' '+b.x+' '+ROUND(b.y-dy*.45)+' '+b.x+' '+b.y;
};

export function layoutCharacterTree(definition){
  const byId=new Map();
  for(const node of definition){
    if(typeof node.id!=='string'||!node.id||byId.has(node.id)||!REGIONS.includes(node.region)||!Array.isArray(node.requires))throw Error('Invalid progression node');
    if(new Set(node.requires).size!==node.requires.length)throw Error('Duplicate prerequisite: '+node.id);
    if(node.region==='trunk'&&node.requires.length)throw Error('Starter cannot have prerequisites: '+node.id);
    if(node.region!=='trunk'&&!node.requires.length)throw Error('Non-starter needs a prerequisite: '+node.id);
    byId.set(node.id,node);
  }
  if(!definition.some(n=>n.region==='trunk'))throw Error('Progression graph needs a starter');
  const depths=new Map(),visiting=new Set();
  function depth(id){
    if(depths.has(id))return depths.get(id);
    const node=byId.get(id);
    if(!node)throw Error('Unknown prerequisite: '+id);
    if(visiting.has(id))throw Error('Cyclic progression graph: '+id);
    visiting.add(id);
    const value=node.region==='trunk'?0:1+Math.max(...node.requires.map(depth));
    visiting.delete(id);depths.set(id,value);return value;
  }
  const rows=new Map();
  for(const node of definition){
    const tier=depth(node.id),key=node.region+':'+tier;
    if(!rows.has(key))rows.set(key,[]);
    rows.get(key).push(node);
  }
  const extent=region=>Math.max(1,...definition.filter(n=>n.region===region).map(n=>depth(n.id)));
  const crownDepth=extent('crown'),rootDepth=extent('roots');
  const maxRow=Math.max(...[...rows.values()].map(r=>r.length));
  // Labels sit outside the node rows. On narrow screens preserve tap target
  // sizes; larger generations scroll within the graph instead of shrinking.
  const minWidth=Math.max(288,Math.ceil(maxRow*(TREE_NODE.width+15)/.88));
  const width=Math.max(600,minWidth+64);
  const pitch=144,margin=104,centerY=margin+crownDepth*pitch;
  const height=centerY+rootDepth*pitch+margin,cx=width/2;
  const nodes=[],positions=new Map();
  for(const row of rows.values()){
    row.forEach((node,i)=>{
      const tier=depth(node.id),sign=node.region==='crown'?-1:node.region==='roots'?1:0;
      const position=pt(cx+width*.88*((i+.5)/row.length-.5),centerY+sign*tier*pitch);
      const item={...node,tier,...position};
      nodes.push(item);positions.set(node.id,item);
    });
  }
  const edges=nodes.flatMap(n=>n.requires.map(id=>({from:id,to:n.id,region:n.region,d:path(positions.get(id),n)})));
  const structure=[
    {region:'trunk',weight:8,d:'M'+cx+' '+(centerY-70)+' Q'+(cx-4)+' '+centerY+' '+cx+' '+(centerY+70)},
    ...nodes.filter(n=>n.region==='trunk').map(n=>({region:'trunk',weight:4,d:'M'+cx+' '+centerY+' Q'+ROUND((cx+n.x)/2)+' '+(centerY-12)+' '+n.x+' '+n.y}))
  ];
  const tips=[];
  // Until a side has approved nodes, draw only unassigned branch ends. These
  // are decorative structure, NOT placeholder characters or prerequisite edges.
  function emptyBranches(region,sign){
    if(nodes.some(n=>n.region===region))return;
    const y=delta=>centerY+sign*delta;
    const origin=pt(cx,y(61)),middle=pt(cx,y(102));
    const sideA=pt(cx-width*.17,y(109)),sideB=pt(cx+width*.17,y(113));
    const endpoints=sign<0
      ?[pt(cx-width*.36,y(146)),pt(cx-width*.20,y(165)),pt(cx,y(166)),pt(cx+width*.19,y(163)),pt(cx+width*.36,y(144))]
      :[pt(cx-width*.37,y(134)),pt(cx-width*.21,y(165)),pt(cx-width*.015,y(168)),pt(cx+width*.19,y(160)),pt(cx+width*.37,y(138))];
    for(const [a,b,weight] of [[origin,middle,5],[origin,sideA,4],[origin,sideB,4],[sideA,endpoints[0],2.5],[sideA,endpoints[1],2.5],[middle,endpoints[2],2.5],[sideB,endpoints[3],2.5],[sideB,endpoints[4],2.5]])structure.push({region,weight,d:path(a,b)});
    for(const p of endpoints)tips.push({region,...p});
  }
  emptyBranches('crown',-1);emptyBranches('roots',1);
  return {width,height,minWidth,centerY,nodes,edges,structure,tips};
}
