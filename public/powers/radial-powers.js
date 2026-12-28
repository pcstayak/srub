import {forcedMovementPlan,applyForcedMovement} from '../engine/forced-movement.js';
const radial=(id,name,icon,mode,range,description,instructions,actionLabel,lastAction)=>({
  id,name,icon,maxUses:2,targetSelf:true,description,instructions,actionLabel,lastAction,
  // Drop/select a token on the casting doll itself, never pick an enemy or a
  // destination. The server computes every displacement from board geometry.
  actions({state,seat,position}){
    return forcedMovementPlan(state,seat,position,mode,range).length?
      [{kind:'power',target:position,powerId:id}]:[];
  },
  apply({state,seat,action}){
    applyForcedMovement(state,seat,action.anchor,mode,range);
  }
});
export const sirenCall=radial('sirenCall','Зов русалки','↘','pull',2,
  'Дважды за партию активируйте жетон на своём доступном духе до или после перехода. Все вражеские духи в радиусе двух клеток смещаются на один шаг к нему по ближайшему направлению. Занятые, закрытые клетки, руины и слишком высокие ярусы блокируют смещение. Соседний дух и защищённый боровиком дух остаются на месте. Принудительный переход не приносит победу.',
  'Выберите своего подсвеченного духа: остальные сместятся автоматически.',
  'Позвать духов','позвал(а) духов');
export const nightCry=radial('nightCry','Ночной крик','✸','push',1,
  'Дважды за партию активируйте жетон на своём доступном духе до или после перехода. Все соседние вражеские духи отступают на один шаг прямо от него. Если клетка за духом отсутствует, занята, закрыта, сожжена или слишком высока, он остаётся на месте. Боровик защищает от крика. Принудительный переход не приносит победу.',
  'Выберите своего подсвеченного духа: остальные сместятся автоматически.',
  'Отпугнуть духов','отпугнул(а) духов');
