// The progression graph is a separate catalog. A node's region describes
// where it grows; requires lists its incoming prerequisite edges.
// No unlock costs or reward policy are inferred from the diagram.
export const CHARACTER_GRAPH=Object.freeze([
  Object.freeze({id:'domovoy',region:'trunk',requires:Object.freeze([])}),
  Object.freeze({id:'leshy',region:'trunk',requires:Object.freeze([])}),
]);
export const STARTER_IDS=Object.freeze(CHARACTER_GRAPH.filter(n=>n.region==='trunk').map(n=>n.id));
