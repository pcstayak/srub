// Presentation and association only. Reassign a power by changing powerId.
import {STARTER_IDS} from './progression.js';
export const CREATURES = Object.freeze({
  domovoy:{name:'Домовой',symbol:'⌂',color:'amber',title:'Дух дома',detail:'Хранитель старого хутора.',powerId:'obereg'},
  wolf:{name:'Волколак',symbol:'◈',color:'charcoal',title:'Оборотень',detail:'Быстрый путник среди деревьев.',powerId:'wolfStride'},
  giant:{name:'Волат',symbol:'⚒',color:'redwood',title:'Исполин',detail:'Сильный мастер срубов.',powerId:'giantCraft'},
  healer:{name:'Знахарка',symbol:'✿',color:'honey',title:'Травница',detail:'Знает тайны лесных грибов.',powerId:'boletus'},
  witch:{name:'Ведьма',symbol:'☾',color:'redwood',title:'Чародейка',detail:'Наводит морок на путников.',powerId:'amanita'},
  leshy:{name:'Леший',symbol:'♣',color:'teal',title:'Дух леса',detail:'Хозяин леса, подступившего к покинутому хутору.',powerId:'burelom'},
});
export const STARTER_CREATURES=STARTER_IDS;
export function otherStarter(id){return STARTER_CREATURES.find(key=>key!==id);}
