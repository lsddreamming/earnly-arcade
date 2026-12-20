// Seven local contracts and one offline race. TEST SC is local only.
// The shell can keep an offline checkpoint. Nothing links to an account.
// The catalogue's route_nodes are schematic. Use each authored start in
// gameplay.mjs. Tests compare the other metadata to the 1.0 source catalogue.
import {createPracticeGame,createCareerRace} from './street-racing-race.js';
import {createGame} from './street-racing-gameplay.js';
import {starter,rewardQuote,walletView,dealerView,pierAwards,pierReward} from './street-racing-career-wallet.js';
import {encodeCareerSave,restoreCareerSave} from './street-racing-career-save.js';
export {practiceCars} from './street-racing-race.js';

const jobs = [
  ['MIS-HB-01','Dockside Orientation','Mara Vale','HB-1',[],false,
    'New here? Take the harbor loop. Stop at Warehouse Yard and Pier Garage, then meet me back at Dock Gate.'],
  ['MIS-HB-02','First Freight','Mara Vale','HB-6',['MIS-HB-01'],true,
    'Pick up my crate at Dock Gate. Pass Crane Row and reach Warehouse Yard in 60 seconds. Keep that seal intact.'],
  ['MIS-HB-03','Pier Pickup','Mara Vale','HB-2',['MIS-HB-02'],true,
    'Three parcels, three stops. Collect them at Warehouse Yard, Seawall Lookout and Ferry Plaza. Bring them to Pier Garage in 75 seconds.'],
  ['MIS-HB-04','Crane Row Precision','Mara Vale','HB-1',['MIS-HB-03'],true,
    'Park at Crane Row, then Ferry Plaza. Face the arrows and hold still inside each bay. You have 90 seconds.'],
  ['MIS-HB-05','Shoreline Discovery','Mara Vale','HB-3',['MIS-HB-04'],false,
    'Take the scenic shoreline from Warehouse Yard. Stop at Seawall Lookout and Ferry Plaza to discover each landmark. No time limit.'],
  ['MIS-DT-01','City Welcome','Theo Cross','DT-1',[],false,
    'Welcome across the canal. Stop at Market Square and Civic Circle on your way around town, then stop back at Canal Plaza.'],
  ['MIS-DT-02','Market Morning','Theo Cross','DT-1',['MIS-DT-01'],true,
    'Collect fresh boxes at Market Square. Cross Skybridge and pass Neon Avenue. Stop at Civic Circle within 75 seconds. Avoid impacts once loaded.'],
].map(([id,title,contact,startId,prerequisites,repeatable,description]) =>
  ({id,title,contact,startId,prerequisites:Object.freeze(prerequisites),repeatable,description}));

const pier = {
  kind:'race', id:'RACE-HB-01', title:'Pier Loop', contact:'Offline AI', startId:'HB-1',
  prerequisites:Object.freeze(['MIS-HB-02']), repeatable:true,
  description:'Stop at Dock Gate in the Scout. Accept to line up on the grid.',
};

// Each parse returns a detached projection, without creating a simulation.
export function parseCareerSave(raw) {
  return restoreCareerSave(raw,jobs,pier);
}

// Preserve live reads from existing HUD and practice consumers, without giving
// a caller a writable mission, marker or car via a retained free-roam handle.
// Race views already have detached snapshots, frozen in career.
function readOnlyView() {
  const views = new WeakMap();
  function view(data) {
    if (!data || typeof data !== 'object' || Object.hasOwn(data,'opponents')) return data;
    if (views.has(data)) return views.get(data);
    const result = {};
    for (const key of Object.keys(data)) {
      Object.defineProperty(result,key,{enumerable:true,get:() => view(data[key])});
    }
    views.set(data,Object.freeze(result));
    return result;
  }
  return view;
}

export function createCareerGame(world, options = {}) {
  const {careerOnly = false, localWallet = false} = options;
  if (localWallet && Reflect.ownKeys(options).some(k => !['localWallet','careerOnly','savedCareer'].includes(k)))
    throw new TypeError('Offline career does not accept overrides');
  const hasSave = Object.hasOwn(options,'savedCareer');
  if (hasSave && localWallet !== true) throw new TypeError('Offline saves require a local wallet');
  const saved = hasSave ? parseCareerSave(options.savedCareer) : null;
  // Only the non-wallet harness can choose a test car at startup. Staged
  // lessons and races below always run in a separate practice simulation.
  // Reload at the normal stopped Dock Gate spawn, never at a saved pose.
  const careerGame = createGame(world,localWallet ? {carId:saved?.selectedCar ?? starter} : options);
  let game = careerGame;
  let race = null, bestPlace = saved?.bestPlace ?? null;
  let firstFourthAfter = saved?.firstFourthAfter ?? null;
  const view = readOnlyView();
  const completed = saved?.completed ?? new Set();
  let activeId = null;
  let wallet = localWallet ? saved?.wallet ?? walletView([]) : null;
  const garage = localWallet && {...world.nodes.find(n => n.id === 'HB-6')};
  let quote = null, purchase = null;
  function exportCareerSave() {
    if (!wallet || activeId || (game !== careerGame && game !== race) ||
        game.state.mission?.status === 'active') return null;
    return encodeCareerSave(careerGame.state.carId,firstFourthAfter,wallet.ledger);
  }
  function dealer() {
    return wallet && dealerView(garage,game.state,game === careerGame,wallet,quote);
  }
  function cancelQuote() {
    const pending = quote !== null;
    quote = null;
    return pending;
  }
  function quoteHarbor(...args) {
    const offer = dealer();
    if (args.length || !offer?.canBuy) return null;
    // The ID is an opaque reference. A stale or copied request from another
    // session cannot match, and there is only one pending quote to retain.
    const {carId,price} = offer, {balance} = wallet;
    quote ??= Object.freeze({id:Object.freeze({}),carId,price,balance,after:balance-price});
    return quote;
  }
  function confirmPurchase(id,...args) {
    if (args.length) return null;
    if (purchase && id === purchase.id) return purchase.row;
    if (!quote || id !== quote.id || !dealer().canBuy || quote.balance !== wallet.balance) return null;
    const row = Object.freeze({id:wallet.ledger.length+1,kind:'purchase',
      carId:quote.carId,delta:-quote.price,balance:quote.after});
    wallet = walletView([...wallet.ledger,row]);
    purchase = {id,row};
    cancelQuote();
    return row;
  }
  function selectOwnedCar(carId) {
    if (!wallet?.owned.includes(carId) || !dealer().eligible) return false;
    cancelQuote();
    return careerGame.changeParkedCar(carId);
  }
  function leaveActivity() {
    activeId = null;
    cancelQuote();
    if (wallet?.receipt) wallet = walletView(wallet.ledger);
  }
  function contact(job) {
    const {name:startName,x,z} = world.nodes.find(n => n.id === job.startId);
    return {...job,startName,x,z};
  }
  const contacts = jobs.map(contact), grid = contact(pier);

  function entry(job) {
    const s = game.state;
    const distance = Math.hypot(s.x-job.x,s.z-job.z);
    const nearby = distance <= 9;
    const missing = job.prerequisites.find(id => !completed.has(id));
    const status = completed.has(job.id) ? 'completed' : missing ? 'locked' : 'available';
    let explanation;
    if (missing) explanation = 'Complete '+jobs.find(j => j.id === missing).title+' first.';
    else if (status === 'completed' && !job.repeatable) explanation = 'Completed. Replay in practice.';
    else if (game !== careerGame || s.mission) explanation = 'Return to career free roam first.';
    else if (job === grid && s.carId !== starter) explanation = 'Select the Bayline Scout at Pier Garage.';
    else if (!nearby) explanation = 'Drive to '+job.startName+'.';
    else if (s.collision || s.offroad) explanation = 'Pull onto clear road at '+job.startName+'.';
    else if (s.speed !== 0) explanation = 'Stop at '+job.startName+'.';
    const rewards = job === grid ? {
      bestPlace,won:bestPlace===1,awards:pierAwards,reward:wallet ? pierReward(wallet.ledger,1) : 0,
    } : wallet && rewardQuote(job,wallet.ledger);
    return Object.freeze({...job,...rewards,
      distance,nearby,status,eligible:!explanation,
      explanation:explanation ?? (status === 'completed' ? 'Ready to replay.' : 'Ready to accept.')});
  }

  function acceptContract(id,...args) {
    const job = id===pier.id ? grid : contacts.find(j => j.id === id);
    if (args.length || !job || !entry(job).eligible) return false;
    if (job === grid) {
      race = createCareerRace(world,careerGame);
      if (!race) return false;
      game = race;
    } else if (!game.startMission(id,{preservePose:true})) return false;
    cancelQuote();
    activeId = id;
    return true;
  }

  function step(dt,input) {
    const simulation = game;
    const state = simulation.step(dt,input);
    if (quote && !dealer().canBuy) cancelQuote();
    const m = state.mission;
    const racing = simulation === race;
    if (simulation === game && (simulation === careerGame || racing) && activeId && m?.status !== 'active') {
      const id = activeId;
      activeId = null;
      if (m?.contract === true && m.id === id && m.status === 'complete' &&
          (racing ? id === pier.id && m.index === m.total && (m.result==='win' || m.result==='loss')
                  : id !== pier.id)) {
        completed.add(id);
        if (racing) {
          if (wallet && bestPlace === null && m.place === pierAwards.length)
            firstFourthAfter = wallet.ledger.length;
          bestPlace = Math.min(m.place,bestPlace ?? Infinity);
        }
        if (wallet) {
          const {ledger,balance} = wallet;
          const delta = racing ? pierReward(ledger,m.place) : rewardQuote(jobs.find(job => job.id === id),ledger).reward;
          const receipt = Object.freeze({contractId:id,delta,balance:balance+delta,...(racing && {place:m.place})});
          const row = delta && Object.freeze({id:ledger.length+1,kind:racing?'race':'contract',...receipt});
          wallet = walletView(row ? [...ledger,row] : ledger,receipt);
        }
      }
    }
    return view(state);
  }

  return {
    get state() { return view(game.state); },
    get career() {
      return Object.freeze({activeId,wallet,dealer:dealer(),completed:Object.freeze([...completed]),
        entries:Object.freeze(contacts.map(entry)),race:entry(grid)});
    },
    acceptContract, step, quoteHarbor, cancelQuote, confirmPurchase, selectOwnedCar, exportCareerSave,
    // The underlying practice car selector creates a fresh staged game. It must never move the career car.
    selectCar:carId => !careerOnly && game !== careerGame && !race && game.selectCar(carId),
    startMission(id) {
      // Practice uses a different simulation. A staged start cannot move
      // the career car or satisfy a contract after abandoning practice.
      if (careerOnly) return false;
      const practice = game === careerGame || race ? createPracticeGame(world,{carId:game.state.carId}) : game;
      if (!practice.startMission(id)) return false;
      race?.cancel();
      race = null;
      careerGame.cancelMission();
      game = practice;
      leaveActivity();
      return true;
    },
    cancelMission() {
      leaveActivity();
      if (race) race.cancel();
      else game.cancelMission();
      race = null;
      game = careerGame;
    },
    reset() {
      activeId = null;
      cancelQuote();
      game.reset({stopInPlace:game === careerGame});
    },
  };
}
