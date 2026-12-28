import {addEffect,isBlockedByEffect} from '../engine/status-effects.js';
import {occupiedBy} from '../engine/board.js';
export const water={
 id:'water',name:'Водоворот',icon:'≈',maxUses:2,
 description:'За партию разместите два непреходящих водоёма на свободной соседней земле. Ваши духи могут входить в них и переходить из одного водоёма в другой вместо обычного перехода. Другие духи не могут входить, а строительство запрещено всем. Боровик снимает ограничения, но не даёт право на водный переход.',
 instructions:'Выберите свободную соседнюю клетку земли. После размещения двух водоёмов переходите между ними как обычным ходом.',
 actionLabel:'Создать водоём',lastAction:'создал(а) водоём',
 actions({state,seat,normalBuilds}){
   if(state.effects.filter(e=>e.kind==='water'&&e.owner===seat).length>=2)return [];
   return normalBuilds.filter(a=>state.board[a.target].height===0&&!state.effects.some(e=>e.target===a.target&&e.kind==='water')).map(a=>({kind:'power',target:a.target,powerId:'water'}));
 },
 apply({state,seat,action}){
   addEffect(state,seat,action.target,{kind:'water',label:'Водоём',durationTurns:null,restrict:{move:'opponent',build:'all'}});
 }
};
// A portal is a single normal action, only from one owned pool to the other.
// Check standard occupancy, height, and active tile restrictions at arrival.
export function waterDestinations(state,seat,from,pawn){
 const pools=state.effects.filter(e=>e.kind==='water'&&e.owner===seat);
 if(pools.length!==2||!pools.some(e=>e.target===from))return [];
 return pools.filter(e=>e.target!==from).map(e=>e.target).filter(to=>{
   const tile=state.board[to];return tile&&!tile.roof&&!occupiedBy(state,to)&&tile.height<=state.board[from].height+1&&!isBlockedByEffect(state,seat,to,'move',pawn);
 });
}
