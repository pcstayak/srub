// Serializable effects: restrictions and lifetimes are data, not creature checks.
// A duration of 2 turn transitions covers the opponent's whole turn and expires
// at the start of the effect owner's next turn.
export function effectsAt(state,target){
  return (state.effects??[]).filter(e=>e.target===target&&(e.expiresOnSeat!=null||e.expiresAtTurn==null||state.turnNumber<e.expiresAtTurn));
}
export function hasImmunity(state,pawn){return Boolean(pawn&&(state.pawnEffects??[]).some(e=>e.kind==='immunity'&&e.seat===pawn.seat&&e.figure===pawn.figure));}
export function isBlockedByEffect(state,seat,target,action,pawn=null){
  if(hasImmunity(state,pawn))return false;
  return effectsAt(state,target).some(e=>{
    const rule=e.restrict?.[action];
    return rule==='all'||(rule==='opponent'&&e.owner!==seat)||(rule==='owner'&&e.owner===seat);
  });
}
export function addEffect(state,owner,target,definition){
  const turns=definition.durationTurns??null;
  const effect={...definition,owner,target,expiresAtTurn:turns===null?null:state.turnNumber+state.players.length,expiresOnSeat:turns===null?null:owner};
  state.effects.push(effect);
  return effect;
}
export function expireEffects(state){
  state.effects=state.effects.filter(e=>e.expiresOnSeat!=null?e.expiresOnSeat!==state.turn:e.expiresAtTurn==null||state.turnNumber<e.expiresAtTurn);
}
