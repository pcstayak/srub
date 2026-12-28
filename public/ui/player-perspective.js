// Presentation only: own seat first in lobby, own tablet below the board.
export function playerOrder(viewerSeat=0,count=2) {
  const own=Number.isInteger(viewerSeat)&&viewerSeat>=0&&viewerSeat<count?viewerSeat:0;
  return [own,...Array.from({length:count},(_,i)=>i).filter(i=>i!==own)];
}
export function matchPerspective(state,viewerSeat=0,local=false){
  const [ownSeat,...opponents]=playerOrder(local?state.turn:viewerSeat,state.players.length);
  return {ownSeat,opponents};
}
