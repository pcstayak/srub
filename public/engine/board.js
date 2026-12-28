export const DIRS=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
export const key=(q,r)=>`${q},${r}`;
export function adjacent(a,b){
  if(typeof a!=='string'||typeof b!=='string')return false;
  const [q,r]=a.split(',').map(Number),[s,t]=b.split(',').map(Number);
  return DIRS.some(([dq,dr])=>s===q+dq&&t===r+dr);
}
export function createBoard(){
  const board={};
  for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++){
    if(Math.abs(q+r)>2)continue;
    board[key(q,r)]={q,r,height:0,roof:false};
  }
  return board;
}
export function occupiedBy(state,id){
  if(typeof id!=='string')return null;
  for(let seat=0;seat<state.positions.length;seat++){
    const figure=state.positions[seat].indexOf(id);
    if(figure!==-1)return {seat,figure};
  }
  return null;
}
export function heights(state,seat){return state.positions[seat].map(p=>state.board[p].height);}
export function actionAt(state,target){
  const c=state.board[target];if(!c||c.roof)return null;
  return {kind:c.height===3?'roof':'build',target};
}
export function applyStandardBuild(state,action){
  if(action.kind==='build')state.board[action.target].height++;
  else if(action.kind==='roof')state.board[action.target].roof=true;
  else throw Error('Неизвестный вид строительства.');
}
