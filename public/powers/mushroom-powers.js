import {adjacent} from '../engine/board.js';
import {isBlockedByEffect} from '../engine/status-effects.js';
import {plantMushroom} from '../engine/mushrooms.js';
const mushroom=(id,name,kind,description)=>({
 id,name,icon:'♟',maxUses:2,description,
 instructions:'Выберите соседнюю клетку или клетку своего духа.',
 actionLabel:'Посадить '+name,lastAction:'посадил(а) '+name,
 actions({state,position,seat,pawn}){
  return Object.keys(state.board).filter(target=>(adjacent(position,target)||position===target)&&!state.board[target].roof&&!isBlockedByEffect(state,seat,target,'build',pawn)&&!state.effects.some(e=>e.target===target&&['boletus','amanita'].includes(e.kind))).map(target=>({kind:'power',target,powerId:id}));
 },
 apply({state,seat,action}){plantMushroom(state,seat,action.target,kind);}
});
export const boletus=mushroom('boletus','Боровик','boletus','Дважды за партию в любой момент своего хода дополнительно посадите боровик. Он исчезает в начале вашего следующего хода, если не съеден; съевший дух игнорирует ограничения клеток и вражеские способности до конца следующего хода владельца.');
export const amanita=mushroom('amanita','Мухомор','amanita','Дважды за партию в любой момент своего хода дополнительно посадите мухомор. Он исчезает в начале вашего следующего хода, если не съеден; вдвоём съевшим духом один ход управляет соперник, втроём или вчетвером — только тот, кто посадил гриб. Можно посадить под стоящим духом.');
