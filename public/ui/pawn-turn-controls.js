// Only the acting client sees turn controls. Anchor them to the current
// (possibly optimistically moved) pawn, not a tablet or the last built tile.
import {canCommit,canFinishMove} from '../rules.js';

export function pawnTurnControlModel(state,displayState,viewerSeat,interactive,historyLength){
  if(!state?.manualCommit||state.status!=='playing'||state.turn!==viewerSeat)return null;
  const id=displayState?.pendingMove?.move??displayState?.pendingPower?.anchor,cell=displayState?.board[id];
  if(!cell)return null;
  const finishMove=canFinishMove(displayState,viewerSeat);
  return {id,height:cell.height,x:50+(cell.q+cell.r/2)*18,y:50+cell.r*16.84,
    undoEnabled:Boolean(interactive&&historyLength),
    commitEnabled:Boolean(interactive&&canCommit(state,viewerSeat)),
    finishMove,finishEnabled:Boolean(interactive&&canFinishMove(state,viewerSeat))};
}
