import {activeSeats,neutralSeat,pawnCount} from '../engine/pawns.js';
import {canCommit} from '../rules.js';

// Same authoritative actor and phase for every viewer, regardless of seat.
export function matchStatus(state,t=x=>x){
  if(state.status==='ended')return {stage:t('Партия завершена'),name:'',action:''};
  const name=state.players[state.turn].name;
  if(state.status==='placing'){
    const seats=activeSeats(state),shared=neutralSeat(state)!=null;
    const total=seats.reduce((n,seat)=>n+pawnCount(state,seat),shared?1:0);
    const placed=state.positions.flat().length;
    const charcoal=shared&&seats.every(seat=>state.positions[seat].length>=pawnCount(state,seat));
    return {stage:t('Расстановка ')+Math.min(placed+1,total)+'/'+total,name,action:t(charcoal?'Ставит угольного духа':'Ставит духа')};
  }
  const action=state.borrowedPower?.pending?'Применяет чужую способность':state.pendingWinner!=null?'Подтверждение победы':state.phase==='commit'?'Завершение хода':state.phase==='build'?(canCommit(state)?'Стройка или завершение':'Строительство'):state.pendingMove?'Переход или стройка':'Переход';
  return {stage:t('Ход ')+state.turnNumber,name,action:t(action)};
}

export function resultPresentation(room,seat,local,t=x=>x){
  const player=room.players[room.result.winner];
  const votes=room.players.filter(p=>p.rematch).length;
  const voted=!local&&!!room.players[seat]?.rematch;
  return {player,title:player.name+t(' — победа!'),votes,total:room.players.length,voted,button:t(voted?'Отменить голос':'Реванш')};
}
