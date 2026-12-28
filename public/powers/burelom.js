import {addEffect} from '../engine/status-effects.js';
export const burelom={
  id:'burelom',
  name:'Бурелом',
  icon:'╳',
  maxUses:2, // This can be changed independently of every other power.
  description:'Вместо строительства можно завалить соседнюю свободную клетку земли ветвями. До вашего следующего хода на неё нельзя перейти или строить на ней.',
  instructions:'Выберите подсвеченную клетку земли, чтобы завалить её ветвями.',
  actionLabel:'Создать бурелом вместо стройки',
  lastAction:'создал(а) бурелом',
  actions({state,normalBuilds}){
    return normalBuilds.filter(a=>a.kind==='build'&&state.board[a.target].height===0).map(a=>({kind:'power',target:a.target,powerId:this.id}));
  },
  apply({state,seat,action}){
    addEffect(state,seat,action.target,{kind:'windfall',label:this.name,icon:this.icon,durationTurns:2,restrict:{move:'all',build:'all'}});
  },
};
