import {adjacent} from '../engine/board.js';
export function movementPath(record){
  if(!record)return [];
  if(Array.isArray(record.trail)&&record.trail.length>=2)return record.trail;
  if(Array.isArray(record.path)&&record.path.length>=2)return record.path;
  return record.from&&record.move?[record.from,record.move]:[];
}
export function arrowAngle(from,to){
  const [q,r]=from.split(',').map(Number),[n,s]=to.split(',').map(Number);
  const dq=n-q,dr=s-r;
  if(!Number.isFinite(dq)||!Number.isFinite(dr)||(!dq&&!dr))return null;
  return (Math.round(Math.atan2(dr*Math.sqrt(3)/2,dq+dr/2)*180/Math.PI)+360)%360;
}
export function cellCenter(id){
  const [q,r]=id.split(',').map(Number);
  return {x:50+(q+r/2)*18,y:50+r*16.84};
}
// Each traversed edge is rendered once at the actual common border of two cells.
// This also supports a future route that visits more than two cells or retraces an edge.
export function routeEdges(record){
  const path=movementPath(record),edges=[],seen=new Set();
  for(let i=0;i<path.length-1;i++){
    const from=path[i],to=path[i+1];
    if(!adjacent(from,to))continue;
    const key=[from,to].sort().join('|');if(seen.has(key))continue;seen.add(key);
    const a=cellCenter(from),b=cellCenter(to);
    edges.push({from,to,x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:(arrowAngle(from,to)+90)%180});
  }
  return edges;
}
// Construction remains independent from the border. Power-only actions get their
// existing status art rather than a misleading hammer.
export function routeMarkers(record){
  const map=new Map();
  for(const action of record?.actions??(record?.action?[record.action]:[]))if(action.kind!=='power')map.set(action.target,[{kind:action.kind==='roof'?'fire':'build'}]);
  return map;
}
