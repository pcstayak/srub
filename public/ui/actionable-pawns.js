// Presentation only: highlight a pawn if the rules permit it to act now.
// Use the complete action list, independent of the selected construction mode.
import {legalMoves,legalBuilds,controlledPawns} from '../rules.js';

export function actionablePawnTiles(state,canAct,buildActions){
  if(!canAct||state.status!=='playing')return new Set();
  if(state.phase==='move'){
    return new Set(controlledPawns(state,state.turn).filter(p=>legalMoves(state,state.turn,p.actionFigure).length>0).map(p=>p.id));
  }
  if(state.phase==='build'&&state.pendingMove&&(buildActions??legalBuilds(state)).length){
    return new Set([state.pendingMove.move]);
  }
  return new Set();
}
