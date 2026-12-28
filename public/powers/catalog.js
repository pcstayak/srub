import {wolfStride,giantCraft} from './extra-actions.js';
import {boletus,amanita} from './mushroom-powers.js';
import {obereg} from './obereg.js';
import {burelom} from './burelom.js';
export const POWERS=Object.freeze(Object.fromEntries([obereg,burelom,wolfStride,giantCraft,boletus,amanita].map(p=>[p.id,p])));
