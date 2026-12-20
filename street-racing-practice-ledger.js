// Phase 1 / 1.0 test harness only. Do not import this fixture into the game.
// A fixture is a new make-believe player with a fixed deck of scripted outcomes.
// Object identity keeps test inputs distinct from gameplay claims. It does not
// authenticate anyone, verify driving, or establish a production trust boundary.
import draft from '../docs/design-inputs/Earnly-Street-Racing-Content-Catalog.json' with {type:'json'};

const scope = 'TEST SC · in-memory fixture only';
const requestLimit = 256; // Admitted requests incl. business rejections. Never evict a key.
const starter = 'CAR-001';
const cars = new Map(draft.vehicles.filter(v => v.release === '1.0')
  .map(v => [v.id, Object.freeze({tier:v.tier, price:v.price_sc})]));
if (draft.economy.starter_vehicle !== starter || cars.get(starter)?.price !== 0 ||
    cars.get(starter)?.tier !== 'F') throw Error('Review the starter fixture');

const events = [
  ...draft.missions.filter(m => m.release === '1.0').map(m => ({
    source:m.id, amount:m.proposed_first_completion_sc, requires:[...m.prerequisites]
  })),
  ...draft.racing_events.filter(r => r.release === '1.0' && r.eligible_vehicle_tiers.includes('F'))
    .map(r => ({source:r.id, amount:r.proposed_win_sc, requires:[...r.prerequisites]}))
];

// Fixed scripts only. No constructor accepts a time, position, reward, account,
// or client-provided run ID. Even a structurally identical copy is not a card.
function makeDeck() {
  const records = new Map();
  const cards = {};
  function add(name, event, outcome) {
    const card = Object.freeze({scope, scenario:name});
    records.set(card, {...event, run:'fixture/' + name, outcome});
    cards[name] = card;
  }
  for (const event of events) add(event.source, event, 'complete');
  const pier = events.find(e => e.source === 'RACE-HB-01');
  add('secondPierWin', pier, 'complete');
  add('abandonedPier', pier, 'abandoned');
  add('invalidPier', pier, 'invalid');
  return {cards:Object.freeze(cards), records};
}

// Read once and reject unknown fields (including nonenumerable ones), custom
// prototypes, and getters. This is input hygiene for tests, not an RPC parser.
function fields(request, keys) {
  try {
    if (!request || typeof request !== 'object' ||
        Object.getPrototypeOf(request) !== Object.prototype) return null;
    const descriptors = Object.getOwnPropertyDescriptors(request);
    if (Reflect.ownKeys(descriptors).length !== keys.length ||
        !keys.every(key => Object.hasOwn(descriptors, key) &&
          Object.hasOwn(descriptors[key], 'value'))) return null;
    const values = keys.map(key => descriptors[key].value);
    return typeof values[0] === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(values[0]) ? values : null;
  } catch {
    // Local test hygiene for throwing or revoked proxy objects; no authority.
    return null;
  }
}

function view(entries, owned) {
  return Object.freeze({scope, balanceSC:entries.at(-1).balanceSC,
    entries:Object.freeze(entries), owned:Object.freeze(owned)});
}

function denial(code) {
  return Object.freeze({scope, ok:false, code});
}

export function createPracticeLedgerFixture(...options) {
  if (options.length) throw TypeError('No fixture overrides');
  const {cards, records} = makeDeck();
  const first = Object.freeze({kind:'starter', requestId:'starter', source:starter,
    deltaSC:0, balanceSC:0});
  let current = view([first], [starter]);
  const attempts = new Map();

  function transact(kind, values) {
    if (!values) return denial('bad-request');
    const [requestId, item, confirm] = values;
    const prior = attempts.get(requestId);
    if (prior) {
      return prior.kind === kind && prior.item === item && prior.confirm === confirm
        ? prior.result : denial('request-conflict');
    }
    if (requestId === first.requestId) return denial('request-conflict');
    if (attempts.size >= requestLimit) return denial('fixture-limit');

    // All request parsing precedes this synchronous section. Store only known
    // cards and bounded strings. Failures retain no financial or ownership edits.
    function remember(result, next = current) {
      attempts.set(requestId, {kind, item, confirm, result});
      current = next;
      return result;
    }
    const reject = code => remember(denial(code));
    const {entries, owned, balanceSC} = current;
    let source, deltaSC, run;
    if (kind === 'purchase') {
      if (typeof item !== 'string' || item.length > 64 || typeof confirm !== 'boolean')
        return denial('bad-request');
      if (!confirm) return reject('cancelled');
      if (owned.includes(item)) return reject('already-owned');
      const car = cars.get(item);
      if (!Number.isSafeInteger(car?.price) || car.price <= 0) return reject('unknown-price');
      // Test driver stays at F. Later unlock rules and upgrades are out of scope.
      if (car.tier !== 'F') return reject('tier-locked');
      if (balanceSC < car.price) return reject('insufficient-funds');
      source = item;
      deltaSC = -car.price;
    } else {
      const completion = records.get(item);
      if (!completion) return denial('unknown-fixture');
      if (completion.outcome !== 'complete') return reject('ineligible');
      ({source, amount:deltaSC, run} = completion);
      if (!Number.isSafeInteger(deltaSC) || deltaSC <= 0) return reject('unknown-reward');
      if (entries.some(e => e.run === run)) return reject('replayed-run');
      // No repeat income until an eligible replay policy has been designed.
      const credited = id => entries.some(e => e.kind === 'credit' && e.source === id);
      if (credited(source)) return reject('already-credited');
      if (!completion.requires.every(credited)) return reject('prerequisite');
    }

    const total = balanceSC + deltaSC;
    if (!Number.isSafeInteger(total) || total < 0) return reject('invalid-balance');
    const receipt = Object.freeze({kind, requestId, source, ...(run ? {run} : {}),
      deltaSC, balanceSC:total});
    const next = view([...entries, receipt], kind === 'purchase' ? [...owned, source] : owned);
    return remember(Object.freeze({scope, ok:true, receipt}), next);
  }

  // Give a harness the two handles separately. Only scripted tests use cards.
  const ledger = Object.freeze({
    snapshot:() => current,
    purchase:request => transact('purchase', fields(request, ['requestId','carId','confirm'])),
    settle:request => transact('credit', fields(request, ['requestId','card']))
  });
  return Object.freeze({ledger, cards});
}
