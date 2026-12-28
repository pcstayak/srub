// Display status records independently of the faction using them. A future
// effect can add a label and description without changing the tablet UI.
export function pawnEffectsAt(state,seat,figure){
  return (state.pawnEffects??[]).filter(e=>e.seat===seat&&e.figure===figure);
}
export function playerEffectsAt(state,seat){
  return (state.playerEffects??[]).filter(e=>e.seat===seat);
}
export function pawnUnavailable(state,seat,figure){
  return pawnEffectsAt(state,seat,figure).some(e=>e.kind==='unavailable'||(e.controller!=null&&e.controller!==seat));
}
