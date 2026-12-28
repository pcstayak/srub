// Compare authoritative snapshots, not local selection or optimistic previews.
// Use the recorded route when polling coalesces multiple steps or undos.
export function remotePawnMoves(before,after,viewerSeat){
  if(before?.status!=='playing'||after?.status!=='playing'||before.turn===viewerSeat)return [];
  const routes=[after.pendingMove,after.last,before.pendingMove,before.last];
  const motions=[];
  before.positions.forEach((pawns,seat)=>pawns.forEach((from,figure)=>{
    const to=after.positions[seat]?.[figure];
    if(!to||from===to)return;
    const record=routes.find(r=>r&&(r.pawnSeat??r.seat)===seat&&(r.pawnFigure??r.figure)===figure&&(r.trail??r.path)?.includes(from)&&(r.trail??r.path).includes(to));
    let path=[from,to];
    if(record){const trail=record.trail??record.path,a=trail.indexOf(from),b=trail.indexOf(to);path=trail.slice(Math.min(a,b),Math.max(a,b)+1);if(a>b)path.reverse();}
    motions.push({seat,figure,from,to,path});
  }));
  return motions;
}

export function createRemoteMotion(root){
  const flights=new Set();
  const tile=id=>root.querySelector('[data-cell="'+id+'"]');
  const pawn=id=>tile(id)?.querySelector('.pawn');
  const center=r=>({x:r.left+r.width/2,y:r.top+r.height/2});
  function clear(){for(const f of [...flights])f.animation.cancel();flights.clear();}
  function capture(before,after,viewerSeat){
    if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return [];
    return remotePawnMoves(before,after,viewerSeat).flatMap(move=>{
      const source=pawn(move.from);if(!source)return [];
      const bounds=source.getBoundingClientRect();return bounds.width&&bounds.height?[{...move,bounds}]:[];
    });
  }
  function play(motions){
    for(const move of motions){
      const destination=pawn(move.to);if(!destination?.animate)continue;
      const bounds=destination.getBoundingClientRect();if(!bounds.width||!bounds.height)continue;
      const start=center(move.bounds),end=center(bounds);
      const ghost=destination.cloneNode(true);
      ghost.classList.add('remote-pawn-ghost');
      Object.assign(ghost.style,{left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px'});
      root.append(ghost);destination.classList.add('remote-in-flight');
      const transform=(point,scale)=>'translate('+ (point.x-end.x)+'px,'+(point.y-end.y)+'px) scale('+scale+')';
      const scale=move.bounds.height/bounds.height;
      const points=move.path.slice(1,-1).map(id=>tile(id)?.getBoundingClientRect()).filter(Boolean).map(r=>({x:center(r).x,y:center(r).y+end.y-center(tile(move.to).getBoundingClientRect()).y}));
      const frames=[{transform:transform(start,scale),offset:0},{transform:transform(start,scale*1.18),offset:.18},
        ...points.map((point,i)=>({transform:transform(point,1.18),offset:.18+.62*(i+1)/(points.length+1)})),
        {transform:transform(end,1.18),offset:.8},{transform:transform(end,1),offset:1}];
      const animation=ghost.animate(frames,{duration:360+points.length*120,easing:'ease-in-out',fill:'both'});
      const flight={animation};flights.add(flight);
      const finish=()=>{ghost.remove();destination.classList.remove('remote-in-flight');flights.delete(flight);};
      animation.onfinish=finish;animation.oncancel=finish;
    }
  }
  return {capture,play,clear};
}
