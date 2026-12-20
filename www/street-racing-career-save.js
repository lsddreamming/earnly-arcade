// Offline rehearsal only. Replay checks internal consistency, not provenance.
// No account, pose, activity, quotes or live simulation handles are persisted.
import {harbor,price,rewardQuote,pierReward,pierAwards,walletView} from './street-racing-career-wallet.js';

// V1 supports 7 first credits, 8 paid repeats, up to 3 podium credits and 1 sale.
// Previous V1 journals remain byte-for-byte compatible.
const maxRows = 19, maxLength = 4096;
function invalid() {
  throw new TypeError('Invalid or incompatible offline career save');
}

export function encodeCareerSave(selectedCar,firstFourthAfter,ledger) {
  return JSON.stringify({schema:'earnly.offline-career',version:1,currency:'TEST SC',
    selectedCar,firstFourthAfter,ledger});
}

export function restoreCareerSave(raw,jobs,pier) {
  if (typeof raw !== 'string' || raw.length > maxLength) invalid();
  let data;
  try { data = JSON.parse(raw); } catch { invalid(); }
  if (!Array.isArray(data?.ledger) || data.ledger.length > maxRows) invalid();
  const {selectedCar,firstFourthAfter} = data;
  if (firstFourthAfter !== null && (!Number.isInteger(firstFourthAfter) ||
      firstFourthAfter < 1 || firstFourthAfter > data.ledger.length)) invalid();

  const completed = new Set(), ledger = [];
  let balance = 0, purchased = false, bestPlace = null;
  const unlocked = activity => activity.prerequisites.every(id => completed.has(id));
  for (const row of data.ledger) {
    const id = ledger.length+1;
    let expected;
    if (row?.kind === 'purchase') {
      if (purchased || balance < price) invalid();
      purchased = true;
      balance -= price;
      expected = {id,kind:'purchase',carId:harbor,delta:-price,balance};
    } else if (row?.kind === 'contract') {
      const job = jobs.find(j => j.id === row.contractId);
      if (!job || !unlocked(job)) invalid();
      const {reward:delta} = rewardQuote(job,ledger);
      if (!delta) invalid();
      completed.add(job.id);
      balance += delta;
      expected = {id,kind:'contract',contractId:job.id,delta,balance};
    } else if (row?.kind === 'race') {
      const {place} = row;
      const delta = pierReward(ledger,place);
      if (!unlocked(pier) || !delta) invalid();
      bestPlace = place; // Only strictly better podium finishes pay.
      completed.add(pier.id);
      balance += delta;
      expected = {id,kind:'race',contractId:pier.id,delta,balance,place};
    } else invalid();
    ledger.push(Object.freeze(expected));

    // First finish in fourth completes the race but adds no money row.
    // Mark its exact position among the credits to retain completion order.
    if (firstFourthAfter === id) {
      if (!unlocked(pier) || bestPlace !== null) invalid();
      bestPlace = pierAwards.length;
      completed.add(pier.id);
    }
  }
  const wallet = walletView(ledger);
  // Require the exact V1 serialization of the recomputed rows. This also
  // rejects extra/missing/duplicate fields and noncanonical number spellings.
  if (!wallet.owned.includes(selectedCar) ||
      encodeCareerSave(selectedCar,firstFourthAfter,ledger) !== raw) invalid();
  return {selectedCar,firstFourthAfter,wallet,completed,bestPlace};
}
