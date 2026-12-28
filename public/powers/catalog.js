import {obereg} from './obereg.js';
import {burelom} from './burelom.js';
export const POWERS=Object.freeze(Object.fromEntries([obereg,burelom].map(p=>[p.id,p])));
