// Presentation and association only. Reassign a power by changing powerId.
import {STARTER_IDS} from './progression.js';
export const CREATURES = Object.freeze({
  domovoy:{name:'Домовые',symbol:'⌂',color:'amber',title:'Духи дома',detail:'Хранители старого хутора.',powerId:'obereg'},
  wolf:{name:'Волколаки',symbol:'◈',color:'charcoal',title:'Оборотни',detail:'Быстрые путники среди деревьев.',powerId:'wolfStride'},
  giant:{name:'Волаты',symbol:'⚒',color:'redwood',title:'Исполины',detail:'Сильные мастера срубов.',powerId:'giantCraft'},
  healer:{name:'Знахарки',symbol:'✿',color:'honey',title:'Травницы',detail:'Знают тайны лесных грибов.',powerId:'boletus'},
  witch:{name:'Ведьмы',symbol:'☾',color:'redwood',title:'Чародейки',detail:'Наводят морок на путников.',powerId:'amanita'},
  leshy:{name:'Лешие',symbol:'♣',color:'teal',title:'Духи леса',detail:'Хозяева леса, подступившего к покинутому хутору.',powerId:'burelom'},
});
export const STARTER_CREATURES=STARTER_IDS;
export function otherStarter(id){return STARTER_CREATURES.find(key=>key!==id);}
