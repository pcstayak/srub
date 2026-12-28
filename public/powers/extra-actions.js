export const wolfStride={id:'wolfStride',name:'Волчий шаг',icon:'↟',maxUses:null,maxMoves:2,
description:'За ход можно сделать до двух переходов одним духом, не возвращаясь на уже посещённую клетку, затем построить один раз.',
instructions:'Выберите любую доступную клетку в одном или двух шагах. Можно также пройти по одному шагу и перейти к строительству после первого.',
modifyMoves({state,moves}){return moves.filter(id=>!(state.pendingMove?.trail??state.pendingMove?.path)?.includes(id));},
actionLabel:'Второй переход',lastAction:'сделал(а) второй переход'};
export const giantCraft={id:'giantCraft',name:'Исполинская сила',icon:'⚒',maxUses:null,maxBuilds:2,
description:'После перехода можно построить до двух раз одним духом, на разных клетках.',
instructions:'После первого строительства можно строить ещё раз или завершить ход.',
modifyBuildActions({state,normalBuilds}){const used=new Set((state.pendingMove?.actions??[]).filter(a=>a.kind!=='power').map(a=>a.target));return normalBuilds.filter(a=>!used.has(a.target));},
actionLabel:'Второе строительство',lastAction:'построил(а) второй раз'};
