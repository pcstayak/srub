import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHARACTER_GRAPH,STARTER_IDS,ALL_CHARACTER_IDS,initialProgress} from '../public/creatures/progression.js';
import {STARTER_CREATURES,CREATURES} from '../public/creatures/catalog.js';
import {layoutCharacterTree,TREE_NODE} from '../public/ui/tree-layout.js';
import {renderCharacterTree} from '../public/ui/character-tree.js';
import {createLobby} from '../public/room-flow.js';

test('current tree has ten playable characters and real crown/root dependencies',()=>{
 const layout=layoutCharacterTree(CHARACTER_GRAPH);
 assert.deepEqual(STARTER_IDS,['domovoy','leshy']);
 assert.deepEqual(STARTER_CREATURES,STARTER_IDS);
 assert.deepEqual(createLobby('A').players[0].unlocked,ALL_CHARACTER_IDS);
 assert.deepEqual(createLobby('A',0,{profile:{id:'a',...initialProgress()}}).players[0].unlocked,STARTER_IDS);
 assert.deepEqual(new Set(layout.nodes.map(n=>n.id)),new Set(ALL_CHARACTER_IDS));
 assert(layout.nodes.every(n=>Object.hasOwn(CREATURES,n.id)));
 assert.equal(layout.edges.length,8);
 assert(layout.nodes.some(p=>p.region==='crown'&&p.y<layout.centerY));
 assert(layout.nodes.some(p=>p.region==='roots'&&p.y>layout.centerY));
 assert(layout.structure.some(p=>p.region==='trunk'));
 const ru=renderCharacterTree(STARTER_IDS,'ru'),en=renderCharacterTree(STARTER_IDS,'en');
 assert.equal((ru.match(/data-card=/g)||[]).length,10);
 assert.match(ru,/Домовой/);assert.match(ru,/Леший/);assert.match(en,/Crown/);assert.match(en,/Roots/);
 assert.match(en,/Unlocked/);
 assert.match(en,/Locked/);
 assert.doesNotMatch(en,/Wolf stride|Giant craft|Porcini|Fly agaric|Rusalka’s call|Night cry|Borrowed form|Whirlpool/);
 const trunk=layout.nodes.filter(n=>n.region==='trunk');assert.equal(trunk[0].x,trunk[1].x);assert(trunk[0].y<trunk[1].y);
 assert.match(renderCharacterTree(['domovoy'],'en'),/Locked/);
});

test('adding tiers, branching, convergence and cross-region prerequisites grows the graph automatically',()=>{
 const def=[...CHARACTER_GRAPH,
   {id:'a',region:'crown',requires:['domovoy']},
   {id:'b',region:'crown',requires:['domovoy']},
   {id:'c',region:'crown',requires:['leshy']},
   {id:'d',region:'crown',requires:['a','b','c']},
   {id:'e',region:'roots',requires:['leshy']},
   {id:'f',region:'roots',requires:['e','a']},
   {id:'g',region:'roots',requires:['f']},
 ];
 const l=layoutCharacterTree(def),map=new Map(l.nodes.map(n=>[n.id,n]));
 assert.equal(l.nodes.length,def.length);
 assert.equal(l.edges.length,def.reduce((sum,n)=>sum+n.requires.length,0));
 assert.equal(map.get('d').tier,2);
 assert.equal(map.get('f').tier,2);
 assert.equal(map.get('g').tier,3);
 assert(map.get('d').y<map.get('a').y&&map.get('g').y>map.get('f').y);
 assert.equal(l.tips.length,0);
 assert(l.height>=layoutCharacterTree(CHARACTER_GRAPH).height);
 assert(l.minWidth>=3*TREE_NODE.width);
 for(const n of l.nodes){
  assert(n.x/l.width*l.minWidth>=TREE_NODE.width/2);
  assert((l.width-n.x)/l.width*l.minWidth>=TREE_NODE.width/2);
  assert(n.y>=TREE_NODE.height/2&&l.height-n.y>=TREE_NODE.height/2);
 }
 for(const a of l.nodes)for(const b of l.nodes)if(a.id!==b.id&&a.y===b.y)assert(Math.abs(a.x-b.x)/l.width*l.minWidth>=TREE_NODE.width);
 assert.deepEqual(layoutCharacterTree(def),l);
 // Input order need not put prerequisites before descendants.
 assert.equal(layoutCharacterTree([...def].reverse()).edges.length,l.edges.length);
 const onlyCrown=layoutCharacterTree(def.filter(n=>n.region!=='roots'));
 assert(onlyCrown.tips.every(p=>p.region==='roots'));
});

test('bad or cyclic prerequisite definitions fail instead of rendering broken graphs',()=>{
 const add=(...nodes)=>layoutCharacterTree([...CHARACTER_GRAPH,...nodes]);
 assert.throws(()=>add({id:'bad',region:'crown',requires:[]}),/needs a prerequisite/);
 assert.throws(()=>add({id:'bad',region:'roots',requires:['missing']}),/Unknown prerequisite/);
 assert.throws(()=>add({id:'a',region:'crown',requires:['b']},{id:'b',region:'roots',requires:['a']}),/Cyclic/);
 assert.throws(()=>add({id:'domovoy',region:'crown',requires:['leshy']}),/Invalid/);
 assert.throws(()=>add({id:'a',region:'crown',requires:['leshy','leshy']}),/Duplicate prerequisite/);
});

test('organic limbs and crown leaves are generated from graph edges, with no extra selectable nodes',()=>{
 const l=layoutCharacterTree(CHARACTER_GRAPH);
 assert(l.edges.every(e=>e.shape.startsWith('M')&&e.shape.endsWith(' Z')&&!e.shape.includes('NaN')));
 assert(l.structure.filter(p=>p.region==='roots').length>2);
 assert(l.leaves.length>0);
 const tree=renderCharacterTree(STARTER_IDS,'en',{life:1,death:0});
 assert.match(tree,/tree-limb/);assert.match(tree,/tree-leaf/);
 assert.equal((tree.match(/data-card=/g)||[]).length,10);
 assert.equal((tree.match(/tree-node [^"]*unlockable/g)||[]).length,2);
});
