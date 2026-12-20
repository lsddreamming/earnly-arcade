// Original, fixed paint palette; no arbitrary shader or asset input.
const finish=(id,name,price,rgb)=>Object.freeze({id,name,price,rgb:Object.freeze(rgb)});
export const paintStyles=Object.freeze([
  finish('factory','Factory',0,[0,0,0,0]),
  finish('midnight','Midnight Blue',0,[.08,.23,.64,1]),
  finish('electric','Electric Cyan',120,[.06,.73,.78,1]),
  finish('violet','Pulse Violet',180,[.48,.16,.76,1]),
  finish('pearl','Pearl White',200,[.78,.84,.88,1]),
]);
export const paintStyle=id=>paintStyles.find(p=>p.id===id)||paintStyles[0];

// Per-vehicle workshop accessories. Night road illumination only; these
// never change handling, horsepower, collision or ranked rewards.
const neon=(id,name,price,rgb)=>Object.freeze({id,name,price,rgb:Object.freeze(rgb)});
export const neonStyles=Object.freeze([
  neon('blue','Ice Blue',0,[.018,.43,.94]),
  neon('off','No lighting',0,[0,0,0]),
  neon('violet','Ultraviolet',100,[.57,.09,.92]),
  neon('red','Hot Crimson',100,[.98,.065,.11]),
  neon('green','Acid Green',120,[.09,.91,.29]),
]);
export const neonStyle=id=>neonStyles.find(p=>p.id===id)||neonStyles[0];
