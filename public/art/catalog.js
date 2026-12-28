// Presentation only: all original illustrations are replaceable without rule changes.
export const ART = Object.freeze({
  preview: '/assets/board-preview.webp',
  pawn: Object.freeze({domovoy:'/assets/domovoy.webp',leshy:'/assets/leshy.webp'}),
  avatar: Object.freeze({domovoy:'/assets/avatar-domovoy.webp',leshy:'/assets/avatar-leshy.webp'}),
  portrait: Object.freeze({domovoy:'/assets/portrait-domovoy.webp',leshy:'/assets/portrait-leshy.webp'}),
  building: Object.freeze({1:'/assets/tier-1.webp',2:'/assets/tier-2.webp',3:'/assets/house.webp',roof:'/assets/ruin.webp'}),
  effect: Object.freeze({ward:'/assets/ward.webp',windfall:'/assets/windfall.webp'}),
  powerToken: Object.freeze({obereg:'/assets/ward.webp',burelom:'/assets/windfall.webp'}),
  lastAction: Object.freeze({build:'/assets/last-build.webp',fire:'/assets/last-fire.webp'}),
});


// The engine's original height and roof fields are retained for saved/online
// matches. Here "roof" is presented as a permanently ruined house.
export function buildingLabel(cell){
  if(cell.roof)return 'Сгоревшая изба — руины';
  return ['Земля','Сруб — ярус 1','Сруб — ярус 2','Готовая изба — уровень 3'][cell.height];
}
export function constructionLabel(cell){
  return cell.height===3?'Разрушить избу':cell.height===2?'Достроить избу':'Надстроить ярус';
}

// A completed house is destroyed, not built upon.
export function constructionArt(kind){return ART.lastAction[kind==='roof'?'fire':'build'];}
