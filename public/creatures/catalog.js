// Presentation and association only. Reassign a power by changing powerId.
import {STARTER_IDS} from './progression.js';
export const CREATURES = Object.freeze({
  domovoy:{name:'Домовые',symbol:'⌂',color:'amber',title:'Духи дома',detail:'Хранители старого хутора.',powerId:'obereg'},
  leshy:{name:'Лешие',symbol:'♣',color:'teal',title:'Духи леса',detail:'Хозяева леса, подступившего к покинутому хутору.',powerId:'burelom'},
});
export const STARTER_CREATURES=STARTER_IDS;
export function otherStarter(id){return STARTER_CREATURES.find(key=>key!==id);}
