import {addEffect} from '../engine/status-effects.js';
export const obereg={
  id:'obereg',
  name:'Оберег',
  icon:'✦',
  maxUses:2,
  description:"В любой момент своего хода дополнительно выберите соседнюю незанятую постройку — сруб или готовую избу. До начала вашего следующего хода ни один игрок не может перейти на эту клетку или строить на ней.",
  instructions:'Выберите подсвеченную постройку, чтобы временно закрыть её оберегом.',
  actionLabel:'Наложить оберег',
  lastAction:'наложил(а) оберег',
  actions({state,normalBuilds}){
    return normalBuilds.filter(a=>state.board[a.target].height>0).map(a=>({kind:'power',target:a.target,powerId:this.id}));
  },
  apply({state,seat,action}){
    addEffect(state,seat,action.target,{kind:'ward',label:this.name,icon:this.icon,durationTurns:2,restrict:{move:'all',build:'all'}});
  },
};
