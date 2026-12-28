// Radial movement is deliberately separate from normal turns. Only equally
// aligned radial steps are candidates (never a detour around a blocker).
import {DIRS,key,occupiedBy} from './board.js';
import {pawnController,neutralSeat} from './pawns.js';
import {isBlockedByEffect,hasImmunity} from './status-effects.js';
import {consumeMushroom} from './mushrooms.js';
import {waterArrival} from '../powers/water.js';

export function hexDistance(a,b){
  const [aq,ar]=a.split(',').map(Number),[bq,br]=b.split(',').map(Number);
  const q=aq-bq,r=ar-br;
  return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
}
// Twice the Cartesian dot product in axial coordinates. All six directions
// have the same length, so the largest value is the closest radial step.
// A bisector has two exactly equal choices; DIRS provides their stable order.
function radialSteps(from,anchor,mode){
  const [q,r]=from.split(',').map(Number),[aq,ar]=anchor.split(',').map(Number);
  const sign=mode==='pull'?1:-1,dq=(aq-q)*sign,dr=(ar-r)*sign;
  const scores=DIRS.map(([u,v])=>2*(dq*u+dr*v)+dq*v+dr*u);
  const best=Math.max(...scores);
  return DIRS.flatMap(([u,v],i)=>scores[i]===best?[key(q+u,r+v)]:[]);
}
function legalLanding(state,victim,dest){
  const tile=state.board[dest];
  return tile&&!tile.roof&&!occupiedBy(state,dest)&&
    tile.height<=state.board[victim.from].height+1&&
    !isBlockedByEffect(state,victim.controller,dest,'move',victim);
}
// Take a snapshot of the entire affected area. Occupied destinations are
// blocked even if their occupant will also move. For bisector ties, choose
// a maximum matching of legal equally aligned destinations; with at most
// three enemy dolls this search is tiny. Tie order is canonical board order,
// independent of owner seat or client click order.
export function forcedMovementPlan(state,seat,anchor,mode,range){
  if(!state.board[anchor]||!['pull','push'].includes(mode))return [];
  const victims=[];
  for(let owner=0;owner<state.positions.length;owner++){
    if(owner===seat||owner===neutralSeat(state)||state.eliminated?.includes(owner))continue;
    for(let figure=0;figure<state.positions[owner].length;figure++){
      const from=state.positions[owner][figure],controller=pawnController(state,owner,figure);
      if(!from||controller===seat||hasImmunity(state,{seat:owner,figure}))continue;
      const distance=hexDistance(from,anchor);
      if(distance===0||distance>range)continue;
      const victim={seat:owner,figure,from,controller};
      const destinations=radialSteps(from,anchor,mode).filter(entry=>legalLanding(state,victim,entry)).map(entry=>({entry,to:waterArrival(state,controller,from,entry,victim)})).filter(d=>d.to!==null);
      if(destinations.length)victims.push({...victim,destinations});
    }
  }
  victims.sort((a,b)=>state.board[a.from].q-state.board[b.from].q||state.board[a.from].r-state.board[b.from].r);
  let best=[];
  function assign(i,used,plan){
    if(i===victims.length){if(plan.length>best.length)best=[...plan];return;}
    const {destinations,...victim}=victims[i];
    for(const {entry,to} of destinations){
      if(used.has(entry)||used.has(to))continue;
      used.add(entry);used.add(to);plan.push({...victim,to,...(entry!==to?{entry}:{})});assign(i+1,used,plan);plan.pop();used.delete(entry);used.delete(to);
    }
    assign(i+1,used,plan);
  }
  assign(0,new Set(),[]);
  return best;
}
// The victim does not take a turn, cannot win by a forced climb, and does
// not spend a move, build, or power. Landing on a mushroom still consumes it.
export function applyForcedMovement(state,seat,anchor,mode,range){
  const moves=forcedMovementPlan(state,seat,anchor,mode,range);
  for(const move of moves)state.positions[move.seat][move.figure]=move.to;
  for(const move of moves){
    if(move.entry)consumeMushroom(state,move,move.entry,move.controller);
    consumeMushroom(state,move,move.to,move.controller);
  }
  return moves;
}
