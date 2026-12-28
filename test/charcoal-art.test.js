import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('both charcoal outlines are distinct, lossless transparent WebP stamps',async()=>{
 const masks=await Promise.all(['hex','ring'].map(shape=>readFile(new URL('../public/assets/charcoal-'+shape+'.webp',import.meta.url))));
 for(const mask of masks){
   assert.equal(mask.toString('ascii',0,4),'RIFF');
   assert.equal(mask.toString('ascii',8,12),'WEBP');
   assert.equal(mask.toString('ascii',12,16),'VP8L');
   // WebP lossless flags: alpha is bit 28 of the 4-byte dimension field.
   assert.equal(mask[20],0x2f);
   assert.ok(mask.readUInt32LE(21)&(1<<28),'stamp must preserve transparent pores');
 }
 assert.notDeepEqual(masks[0],masks[1]);
});

test('charcoal readiness marks are static rather than running or pulsing',async()=>{
 const css=await readFile(new URL('../public/style.css',import.meta.url),'utf8');
 const section=css.slice(css.indexOf('/* Repeated dry-brush'),css.indexOf('.tile.legal::before'));
 assert.match(section,/mask:var\(--charcoal-stamp\)/);
 assert.doesNotMatch(section,/animation:|@keyframes|repeating-conic-gradient/);
});
