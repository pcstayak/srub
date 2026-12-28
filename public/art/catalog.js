// Presentation only: all original illustrations are replaceable without rule changes.
export const ART = Object.freeze({
  preview: '/assets/board-preview.webp',
  pawn: Object.freeze({mara:'/assets/mara.webp',vodyanoi:'/assets/vodyanoi.webp',rusalka:'/assets/rusalka.webp',nochnitsa:'/assets/nochnitsa.webp',neutral:'/assets/neutral.webp',wolf:'/assets/wolf.webp',giant:'/assets/giant.webp',healer:'/assets/healer.webp',witch:'/assets/witch.webp',domovoy:'/assets/domovoy.webp',leshy:'/assets/leshy.webp'}),
  avatar: Object.freeze({mara:'/assets/avatar-mara.webp',vodyanoi:'/assets/avatar-vodyanoi.webp',rusalka:'/assets/avatar-rusalka.webp',nochnitsa:'/assets/avatar-nochnitsa.webp',wolf:'/assets/avatar-wolf.webp',giant:'/assets/avatar-giant.webp',healer:'/assets/avatar-healer.webp',witch:'/assets/avatar-witch.webp',domovoy:'/assets/avatar-domovoy.webp',leshy:'/assets/avatar-leshy.webp'}),
  portrait: Object.freeze({mara:'/assets/portrait-mara.webp',vodyanoi:'/assets/portrait-vodyanoi.webp',rusalka:'/assets/portrait-rusalka.webp',nochnitsa:'/assets/portrait-nochnitsa.webp',wolf:'/assets/portrait-wolf.webp',giant:'/assets/portrait-giant.webp',healer:'/assets/portrait-healer.webp',witch:'/assets/portrait-witch.webp',domovoy:'/assets/portrait-domovoy.webp',leshy:'/assets/portrait-leshy.webp'}),
  building: Object.freeze({1:'/assets/tier-1.webp',2:'/assets/tier-2.webp',3:'/assets/house.webp',roof:'/assets/ruin.webp'}),
  effect: Object.freeze({water:'/assets/water.webp',boletus:'/assets/boletus.webp',amanita:'/assets/amanita.webp',ward:'/assets/ward.webp',windfall:'/assets/windfall.webp'}),
  status: Object.freeze({immunity:'/assets/boletus.webp',possession:'/assets/amanita.webp'}),
  powerToken: Object.freeze({mimic:'/assets/power-mimic.webp',water:'/assets/power-water.webp',sirenCall:'/assets/power-sirencall.webp',nightCry:'/assets/power-nightcry.webp',wolfStride:'/assets/power-wolfstride.webp',giantCraft:'/assets/power-giantcraft.webp',boletus:'/assets/boletus.webp',amanita:'/assets/amanita.webp',obereg:'/assets/ward.webp',burelom:'/assets/windfall.webp'}),
  lastAction: Object.freeze({build:'/assets/last-build.webp',fire:'/assets/last-fire.webp'}),
});


// Reusable opponent plaques follow the wooden doll's palette, not the seat.
export const OPPONENT_TABLET_MATERIALS=Object.freeze({
  amber:'clay',honey:'clay',teal:'slate',charcoal:'ash',redwood:'redwood',
});
export function opponentTabletMaterial(pawnColor){
  return Object.hasOwn(OPPONENT_TABLET_MATERIALS,pawnColor)?OPPONENT_TABLET_MATERIALS[pawnColor]:'ash';
}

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
