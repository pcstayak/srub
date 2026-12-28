// Presentation only: highlight a pawn if the rules permit it to act now.
// Use the complete action list, independent of the selected construction mode.
import {legalMoves,legalBuilds} from '../rules.js';

export function actionablePawnTiles(state,canAct,buildActions){
  if(!canAct||state.status!=='playing')return new Set();
  if(state.phase==='move'){
    return new Set(state.positions[state.turn].filter((id,figure)=>legalMoves(state,state.turn,figure).length>0));
  }
  if(state.phase==='build'&&state.pendingMove&&(buildActions??legalBuilds(state)).length){
    return new Set([state.pendingMove.move]);
  }
  return new Set();
}
