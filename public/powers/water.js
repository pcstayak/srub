import {addEffect,isBlockedByEffect} from '../engine/status-effects.js';
import {occupiedBy} from '../engine/board.js';
export const water={
 id:'water',name:'Водоворот',icon:'≈',maxUses:2,
 description:'За партию разместите два непреходящих водоёма на свободной соседней земле. Если размещены оба водоёма, вход вашего духа в один немедленно переносит его в другой за один переход. Если выход недоступен, вход тоже закрыт. Другие духи не могут входить, а строительство запрещено всем. Боровик снимает ограничения, но не даёт право на водный переход.',
 instructions:'Выберите свободную соседнюю клетку земли. После размещения двух водоёмов войдите в один, чтобы сразу оказаться в другом.',
 actionLabel:'Создать водоём',lastAction:'создал(а) водоём',
 actions({state,seat,normalBuilds}){
   if(state.effects.filter(e=>e.kind==='water'&&e.owner===seat).length>=2)return [];
   return normalBuilds.filter(a=>state.board[a.target].height===0&&!state.effects.some(e=>e.target===a.target&&e.kind==='water')).map(a=>({kind:'power',target:a.target,powerId:'water'}));
 },
 apply({state,seat,action}){
   addEffect(state,seat,action.target,{kind:'water',label:'Водоём',durationTurns:null,restrict:{move:'opponent',build:'all'}});
 }
};
// Resolve one arrival, not an extra move. Only a pair belonging to the
// moving pawn's controller opens a passage. Never recursively re-enter the
// exit pool, and never enter a paired pool whose exit is unavailable.
export function waterArrival(state,seat,from,entry,pawn){
 const pools=state.effects.filter(e=>e.kind==='water'&&e.owner===seat);
 if(pools.length!==2||!pools.some(e=>e.target===entry))return entry;
 const exit=pools.find(e=>e.target!==entry)?.target,tile=state.board[exit];
 if(!tile||tile.roof||occupiedBy(state,exit)||tile.height>state.board[entry].height+1||
    tile.height>state.board[from].height+1||isBlockedByEffect(state,seat,exit,'move',pawn))return null;
 return exit;
}
