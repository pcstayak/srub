import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const file=path=>readFile(new URL('../public/'+path,import.meta.url));

test('illustrated settings token and locally hosted fonts are included',async()=>{
 const css=(await file('style.css')).toString();
 const js=(await file('app.js')).toString();
 const src='assets/match-settings.webp';
 assert.equal((await file(src)).toString('ascii',8,12),'WEBP');
 assert.ok(js.includes('/'+src));
 for(const font of ['lora-regular','lora-bold','cormorant-bold']){
  const src='fonts/'+font+'.woff';
  assert.equal((await file(src)).toString('ascii',0,4),'wOFF');
  assert.ok(css.includes('/'+src));
 }
 for(const license of ['OFL-Cormorant.txt','OFL-Lora.txt']){
  assert.match((await file('fonts/'+license)).toString(),/SIL OPEN FONT LICENSE/i);
 }
});
test('match administration is in the persistent settings dialog, not between the tablets and grid',async()=>{
 const js=(await file('app.js')).toString(),html=(await file('index.html')).toString(),css=(await file('style.css')).toString();
 const match=js.slice(js.indexOf('function renderGame()'),js.indexOf('function syncMatchSettings()'));
 assert.doesNotMatch(match,/match-toolbar|match-aux|data-match-language|id="resign"|id="matchFullscreen"|id="matchRules"/);
 const menu=html.slice(html.indexOf('<dialog id="matchSettingsDialog"'),html.indexOf('<dialog id="abilityDialog"'));
 for(const id of ['matchRules','matchFullscreen','resign','matchSettingsStatus'])assert.ok(menu.includes('id="'+id+'"'));
 assert.ok(html.indexOf('<main id="matchRoot"')<html.indexOf('<dialog id="matchSettingsDialog"'));
 assert.match(js,/position==='bottom'\?\`<button type="button" id="matchSettings"/);
 assert.match(css,/body:has\(\.lobby\) \.header-actions \.language-switch\{display:flex\}/);
});
