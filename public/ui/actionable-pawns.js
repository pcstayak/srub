// Presentation only: highlight a pawn if the rules permit it to act now.
// Use the complete action list, independent of the selected construction mode.
import {legalMoves,legalBuilds,legalPowerActions,controlledPawns} from '../rules.js';

export function actionablePawnTiles(state,canAct,buildActions){
  if(!canAct||state.status!=='playing')return new Set();
  if(state.borrowedPower?.pending)return new Set(legalPowerActions(state).map(a=>a.anchor));
  if(state.phase==='move'){
    return new Set(controlledPawns(state,state.turn).filter(p=>legalMoves(state,state.turn,p.actionFigure).length>0||legalPowerActions(state,state.turn,p.actionFigure).length>0).map(p=>p.id));
  }
  if(state.pendingMove&&((state.phase==='build'&&(buildActions??legalBuilds(state)).length)||legalPowerActions(state,state.turn,state.pendingMove.figure).length)){
    return new Set([state.pendingMove.move]);
  }
  return new Set();
}
