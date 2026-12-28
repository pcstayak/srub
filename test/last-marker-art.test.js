import {test} from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {ART,constructionArt} from '../public/art/catalog.js';
import {routeEdges,routeMarkers,movementPath,cellCenter} from '../public/art/route-markers.js';
import {newGame,applyPlacement,applyMove,applyBuild} from '../public/rules.js';
test('shared edge geometry is centered between both hexes for all six directions',()=>{
 for(const [to,angle] of [['1,0',90],['1,-1',30],['0,-1',150],['-1,0',90],['-1,1',30],['0,1',150]]){
   const [edge]=routeEdges({from:'0,0',move:to});
   const a=cellCenter('0,0'),b=cellCenter(to);
   assert.equal(edge.angle,angle,to);assert.equal(edge.x,(a.x+b.x)/2);assert.equal(edge.y,(a.y+b.y)/2);
 }
 assert.deepEqual(routeEdges({from:'0,0',move:'2,0'}),[]);
});
test('ordinary construction keeps its independent hammer, power-only marks do not imply construction',async()=>{
 const record={from:'0,0',move:'-1,0',action:{kind:'build',target:'0,0'}};
 assert.equal(routeEdges(record).length,1);
 assert.deepEqual(routeMarkers(record).get('0,0'),[{kind:'build'}]);
 assert(!routeMarkers(record).has('-1,0'));
 assert.equal(routeMarkers({...record,action:{kind:'power',target:'0,0'}}).size,0);
 assert.deepEqual(Object.keys(ART.lastAction),['build','fire']);
 await access(new URL('../public'+ART.lastAction.build,import.meta.url));
 await access(new URL('../public'+ART.lastAction.fire,import.meta.url));
 assert.notEqual(constructionArt('roof'),constructionArt('build'));
 assert.deepEqual(routeMarkers({...record,action:{kind:'roof',target:'0,0'}}).get('0,0'),[{kind:'fire'}]);
});
test('multistep route shows every shared border once including retraced edges',()=>{
 const record={path:['-2,0','-1,0','0,-1','-1,0'],action:{kind:'build',target:'-1,0'}};
 assert.deepEqual(routeEdges(record).map(e=>[e.from,e.to]),[['-2,0','-1,0'],['-1,0','0,-1']]);
 assert.deepEqual(routeMarkers(record).get('-1,0'),[{kind:'build'}]);
});
test('pending and committed movement paths retain the same shared edge',()=>{
 let s=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}],0);
 for(const id of ['-2,0','2,0','-1,-1','1,1'])s=applyPlacement(s,s.turn,id);
 s=applyMove(s,0,0,'-1,0');const edges=routeEdges(s.pendingMove);
 assert.deepEqual(movementPath(s.pendingMove),['-2,0','-1,0']);
 s=applyBuild(s,0,'-2,0');
 assert.deepEqual(routeEdges(s.last),edges);
 assert.deepEqual(routeMarkers(s.last).get('-2,0'),[{kind:'build'}]);
});
