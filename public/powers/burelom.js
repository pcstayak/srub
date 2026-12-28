import {addEffect} from '../engine/status-effects.js';
export const burelom={
  id:'burelom',
  name:'Бурелом',
  icon:'╳',
  maxUses:2, // This can be changed independently of every other power.
  description:"В любой момент своего хода дополнительно выберите соседнюю незанятую клетку земли. Завалите её ветвями. До начала вашего следующего хода ни один игрок не может перейти на эту клетку или строить на ней.",
  instructions:'Выберите подсвеченную клетку земли, чтобы завалить её ветвями.',
  actionLabel:'Создать бурелом',
  lastAction:'создал(а) бурелом',
  actions({state,normalBuilds}){
    return normalBuilds.filter(a=>a.kind==='build'&&state.board[a.target].height===0).map(a=>({kind:'power',target:a.target,powerId:this.id}));
  },
  apply({state,seat,action}){
    addEffect(state,seat,action.target,{kind:'windfall',label:this.name,icon:this.icon,durationTurns:2,restrict:{move:'all',build:'all'}});
  },
};
