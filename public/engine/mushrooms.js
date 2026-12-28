import {occupiedBy} from './board.js';
import {neutralSeat,nextActiveSeat} from './pawns.js';
export const MUSHROOMS={
  boletus:{kind:'immunity',label:'Защита боровика',description:'Игнорирует ограничения клеток до конца следующего хода владельца.'},
  amanita:{kind:'possession',label:'Морок мухомора',description:'Этим духом управляет другой игрок в течение одного хода.'},
};
export function plantMushroom(state,seat,target,kind){
  state.effects.push({kind,owner:seat,target,label:kind==='boletus'?'Боровик':'Мухомор',expiresAtTurn:null});
  const pawn=occupiedBy(state,target);if(pawn)consumeMushroom(state,pawn,target,seat);
}
export function consumeMushroom(state,pawn,target,actor){
  const mushroom=state.effects.find(e=>e.target===target&&MUSHROOMS[e.kind]);if(!mushroom)return;
  if(mushroom.kind==='amanita'&&(state.pawnEffects??[]).some(e=>e.kind==='immunity'&&e.seat===pawn.seat&&e.figure===pawn.figure))return;
  state.effects=state.effects.filter(e=>e!==mushroom);
  const owner=pawn.seat===neutralSeat(state)?actor:pawn.seat;
  const def=MUSHROOMS[mushroom.kind],controller=def.kind==='possession'?nextActiveSeat(state,owner):null;
  state.pawnEffects=(state.pawnEffects??[]).filter(e=>!(e.seat===pawn.seat&&e.figure===pawn.figure&&e.kind===def.kind));
  state.pawnEffects.push({...def,seat:pawn.seat,figure:pawn.figure,controller,expiresOnSeat:owner,createdTurn:state.turnNumber});
}
export function beginPawnTurn(state,seat){
  // A self-planted mushroom must protect the next actual move, too.
  for(const e of state.pawnEffects??[])if(e.kind==='immunity'&&e.expiresOnSeat===seat&&e.createdTurn!==state.turnNumber)e.expireAfterTurn=state.turnNumber;
}
export function endPawnTurn(state,seat){
  state.pawnEffects=(state.pawnEffects??[]).filter(e=>!(e.kind==='possession'&&e.controller===seat&&e.createdTurn!==state.turnNumber)&&!(e.kind==='immunity'&&e.expiresOnSeat===seat&&e.expireAfterTurn===state.turnNumber));
}
