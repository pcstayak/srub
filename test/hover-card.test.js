import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HOLD_MS,movedBeyondHold,placeHoverCard,createHoverCard} from '../public/ui/hover-card.js';
test('touch cards use 200ms hold and share drag motion threshold',()=>{
 assert.equal(HOLD_MS,200);assert(!movedBeyondHold({x:0,y:0},{x:3,y:4}));assert(movedBeyondHold({x:0,y:0},{x:7,y:0}));
});
test('hover card fits above its token, falling below only at top edge',()=>{
 const card={width:200,height:100},view={width:500,height:400};
 assert.deepEqual(placeHoverCard({left:200,width:40,top:260,bottom:300},card,view),{x:120,y:151});
 assert.deepEqual(placeHoverCard({left:0,width:40,top:5,bottom:45},card,view),{x:8,y:54});
 assert.deepEqual(placeHoverCard({left:480,width:20,top:260,bottom:280},card,view),{x:292,y:151});
});

test('pointerout from a non-tooltip tile after rerender does not dereference a missing anchor',()=>{
 const listeners={};
 const root={addEventListener(type,cb){listeners[type]=cb;}};
 const doc={addEventListener(){},defaultView:{addEventListener(){}}};
 const card=createHoverCard({root,doc,contentFor:()=>''});
 card.reset();
 assert.doesNotThrow(()=>listeners.pointerout({pointerType:'mouse',target:{closest:()=>null},relatedTarget:null}));
});
