// Read-only policy for the offline career. There is no public credit operation.
// The seven first completions and the Harbor price mirror the 1.0 draft.
// Provisional pacing: two paid repeats per repeatable job, then free replays.
// Maximum = 7 × 650 + 4 × 2 × 400 + 900 = 8,650 SESSION TEST SC.
export const starter = 'CAR-001';
export const harbor = 'CAR-002', price = 5500;

// The catalogue proposes 900 for a win. Other places are provisional.
// A better finish earns only the difference from earlier race credits.
export const pierAwards = Object.freeze([900,600,300,0]);
export function pierReward(ledger,place) {
  if (!Number.isInteger(place) || place<1 || place>pierAwards.length) return 0;
  const paid = ledger.reduce((total,row) => total+(row.kind==='race' ? row.delta : 0),0);
  return Math.max(0,pierAwards[place-1]-paid);
}

export function rewardQuote(job, ledger) {
  const credits = ledger.filter(row => row.contractId === job.id).length;
  const repeatLimit = job.repeatable ? 2 : 0;
  const paidRepeats = Math.max(credits-1,0);
  const reward = credits === 0 ? 650 : paidRepeats < repeatLimit ? 400 : 0;
  return {reward,paidRepeats,repeatLimit};
}

// Ownership and running balance are projections of one immutable journal.
// The free starter is implicit. Zero-credit replays never grow the journal.
export function walletView(ledger, receipt = null) {
  const owned = [starter];
  if (ledger.some(row => row.kind === 'purchase')) owned.push(harbor);
  return Object.freeze({label:'SESSION TEST SC',balance:ledger.at(-1)?.balance ?? 0,
    owned:Object.freeze(owned),ledger:Object.freeze(ledger),receipt});
}

export function dealerView(garage, state, career, wallet, quote) {
  const {id,name,x,z} = garage;
  const distance = Math.hypot(state.x-x,state.z-z);
  const nearby = distance <= 9;
  const owned = wallet.owned.includes(harbor);
  let explanation;
  if (!career || state.mission) explanation = 'Return to career free roam first.';
  else if (!nearby) explanation = 'Drive to '+name+'.';
  else if (state.collision || state.offroad) explanation = 'Pull onto clear road at '+name+'.';
  else if (state.speed !== 0) explanation = 'Stop at '+name+'.';
  const eligible = !explanation;
  const canBuy = eligible && !owned && wallet.balance >= price;
  if (eligible) explanation = owned ? 'Harbor owned.' : canBuy ?
    'Ready to buy.' : 'Need '+(price-wallet.balance)+' more TEST SC.';
  return Object.freeze({id,name,x,z,distance,nearby,eligible,explanation,
    carId:harbor,price,owned,canBuy,quote:canBuy ? quote : null});
}
