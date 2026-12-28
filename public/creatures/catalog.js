// Presentation and association only. Reassign a power by changing powerId.
import {STARTER_IDS} from './progression.js';
export const CREATURES = Object.freeze({
  domovoy:{name:'Домовой',symbol:'⌂',color:'amber',title:'Дух дома',detail:'Хранитель старого хутора.',powerId:'obereg'},
  wolf:{name:'Волколак',symbol:'◈',color:'charcoal',title:'Оборотень',detail:'Быстрый путник среди деревьев.',powerId:'wolfStride'},
  giant:{name:'Волат',symbol:'⚒',color:'redwood',title:'Исполин',detail:'Сильный мастер срубов.',powerId:'giantCraft'},
  healer:{name:'Знахарка',symbol:'✿',color:'honey',title:'Травница',detail:'Знает тайны лесных грибов.',powerId:'boletus'},
  witch:{name:'Ведьма',symbol:'☾',color:'redwood',title:'Чародейка',detail:'Наводит морок на путников.',powerId:'amanita'},
  mara:{name:'Мара',symbol:'◈',color:'charcoal',title:'Дух наваждения',detail:'Заимствует чужие чары.',powerId:'mimic'},
  vodyanoi:{name:'Водяной',symbol:'≈',color:'teal',title:'Хозяин воды',detail:'Соединяет водоёмы тайной тропой.',powerId:'water'},
  rusalka:{name:'Русалка',symbol:'≈',color:'teal',title:'Дух воды и берёз',detail:'Зовёт духов с берега.',powerId:'sirenCall'},
  nochnitsa:{name:'Ночница',symbol:'✸',color:'charcoal',title:'Ночной дух',detail:'Её крик разгоняет духов.',powerId:'nightCry'},
  leshy:{name:'Леший',symbol:'♣',color:'teal',title:'Дух леса',detail:'Хозяин леса, подступившего к покинутому хутору.',powerId:'burelom'},
});
export const STARTER_CREATURES=STARTER_IDS;
export function otherStarter(id){return STARTER_CREATURES.find(key=>key!==id);}
