import {wolfStride,giantCraft} from './extra-actions.js';
import {boletus,amanita} from './mushroom-powers.js';
import {obereg} from './obereg.js';
import {burelom} from './burelom.js';
import {sirenCall,nightCry} from './radial-powers.js';
import {mimic} from './mimic.js';
import {water} from './water.js';
export const POWERS=Object.freeze(Object.fromEntries([obereg,burelom,wolfStride,giantCraft,boletus,amanita,sirenCall,nightCry,mimic,water].map(p=>[p.id,p])));
