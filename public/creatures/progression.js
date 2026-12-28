// The progression graph is a separate catalog. A node's region describes
// where it grows; requires lists its incoming prerequisite edges.
// No unlock costs or reward policy are inferred from the diagram.
export const CHARACTER_GRAPH=Object.freeze([
  Object.freeze({id:'domovoy',region:'trunk',requires:Object.freeze([])}),
  Object.freeze({id:'leshy',region:'trunk',requires:Object.freeze([])}),
  Object.freeze({id:'wolf',region:'roots',requires:Object.freeze(['leshy'])}),
  Object.freeze({id:'giant',region:'crown',requires:Object.freeze(['domovoy'])}),
  Object.freeze({id:'healer',region:'crown',requires:Object.freeze(['domovoy'])}),
  Object.freeze({id:'witch',region:'roots',requires:Object.freeze(['leshy'])}),
]);
export const STARTER_IDS=Object.freeze(CHARACTER_GRAPH.map(n=>n.id));
