// Pawn ownership is stable; action figures are controller-relative IDs.
// Neutral is a real board piece, but not a player or a scoring seat.
export function neutralSeat(state){return state.players.length===3?3:null;}
export function pawnCount(state,seat){return seat===neutralSeat(state)?1:state.players.length===2?2:1;}
export function activeSeats(state){return state.players.map((_,i)=>i).filter(i=>!state.eliminated?.includes(i));}
export function nextActiveSeat(state,seat){const seats=activeSeats(state);for(let i=1;i<=state.players.length;i++){const s=(seat+i)%state.players.length;if(seats.includes(s))return s;}return seat;}
export function pawnController(state,owner,figure){
  const possession=(state.pawnEffects??[]).find(e=>e.seat===owner&&e.figure===figure&&e.kind==='possession');
  return possession?.controller??(owner===neutralSeat(state)?state.turn:owner);
}
export function pawnRef(state,actor,actionFigure){
  if(!Number.isInteger(actionFigure)||actionFigure<0||(actionFigure>2&&actionFigure<10))return null;
  const owner=actionFigure<2?actor:actionFigure===2?neutralSeat(state):Math.floor((actionFigure-10)/2);
  const figure=actionFigure<2?actionFigure:actionFigure===2?0:(actionFigure-10)%2;
  if(owner==null||actionFigure>=10&&(owner===actor||owner===neutralSeat(state))||!state.positions[owner]?.[figure]||pawnController(state,owner,figure)!==actor||(state.pawnEffects??[]).some(e=>e.seat===owner&&e.figure===figure&&e.kind==='unavailable'))return null;
  return {seat:owner,figure,id:state.positions[owner][figure],actionFigure};
}
export function controlledPawns(state,actor){
  const refs=[];
  for(let owner=0;owner<state.positions.length;owner++)for(let figure=0;figure<state.positions[owner].length;figure++){
    const actionFigure=owner===actor?figure:owner===neutralSeat(state)?2:10+owner*2+figure;
    const ref=pawnRef(state,actor,actionFigure);if(ref)refs.push(ref);
  }
  return refs;
}
