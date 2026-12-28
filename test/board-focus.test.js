import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBoardFocus} from '../public/ui/board-focus.js';
function fixture(mode){
 const classes=new Set(),callbacks=[];
 const doc={fullscreenElement:null,fullscreenEnabled:mode!=='unsupported',addEventListener(type,fn){this.changed=fn;},async exitFullscreen(){this.fullscreenElement=null;this.changed();}};
 const root={classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)}};
 if(mode!=='unsupported')root.requestFullscreen=async()=>{
   if(mode==='denied')throw Error('NotAllowedError');
   doc.fullscreenElement=root;doc.changed();
 };
 const focus=createBoardFocus(root,doc,on=>callbacks.push(on));
 return {root,doc,classes,callbacks,focus};
}
test('native fullscreen targets the persistent board root and exits cleanly',async()=>{
 const {root,doc,classes,focus}=fixture('native');
 await focus.toggle();
 assert.equal(doc.fullscreenElement,root);assert(focus.active());assert(!classes.has('is-board-focus'));
 await focus.toggle();
 assert.equal(doc.fullscreenElement,null);assert(!focus.active());
});
test('unavailable or rejected fullscreen falls back to focus mode',async()=>{
 for(const mode of ['unsupported','denied']){
  const {classes,focus}=fixture(mode);
  await focus.toggle();
  assert(focus.active());assert(focus.isFallback());assert(classes.has('is-board-focus'));
  focus.leaveMatch();assert(!focus.active());assert(!classes.has('is-board-focus'));
 }
});
test('native browser exit and leaving a match update the mode, without replacing the root',async()=>{
 const {root,doc,callbacks,focus}=fixture('native');
 await focus.toggle();
 await doc.exitFullscreen();assert(!focus.active());assert.equal(callbacks.at(-1),false);
 await focus.toggle();
 focus.leaveMatch();assert.equal(doc.fullscreenElement,null);assert(!focus.active());
 assert.equal(root.classList.toggle instanceof Function,true);
});
