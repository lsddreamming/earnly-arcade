// Shared keyboard-only route for the game and menu regressions. Start with a
// fresh session. Return in free roam at Pier Garage with no pending quote.
import assert from 'node:assert/strict';
import {world} from '../street-racing-world.js';

const [intro,freight,pickup,parking,city] =
  ['MIS-HB-01','MIS-HB-02','MIS-HB-03','MIS-HB-04','MIS-DT-01'];
const node = id => world.nodes.find(n => n.id===id);
const get = (g,id) => g.career.entries.find(entry => entry.id===id);
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

// A keyboard driver sampled at 30 Hz. Neither pose nor mission state is staged.
// Slow to turn around at a handover and keep aiming for the apex on drive-throughs.
function drive(g,hz,stopAt=null) {
  let cp;
  for (let frame=0;frame<30*130;frame++) {
    const s = g.state;
    if (stopAt ? distance(s,stopAt)<1 && s.speed===0 : s.mission.status!=='active') return;
    if (!cp || cp.requiresStop || distance(cp,s)<4) cp = stopAt ?? s.checkpoint;
    const d = distance(s,cp);
    const e = Math.atan2(cp.x-s.x,cp.z-s.z)-s.heading;
    const a = Math.atan2(Math.sin(e),Math.cos(e));
    const stop = stopAt || cp.requiresStop;
    const v = Math.min(Math.abs(a)>.3 ? 5 : 19,Math.sqrt(Math.max(0,d-.2)*17+(stop?0:16)));
    const input = stop && d<.85 ? {brake:+(s.speed>0)} :
      {throttle:+(v>s.speed+.2),brake:+(s.speed>v+.5),steer:Math.abs(a)<.035 ? 0 : Math.sign(a)};
    for (let i=0;i<hz/30;i++) {
      const step = g.step(1/hz,input);
      if (step.collision || step.offroad) assert.fail('off road or collision '+JSON.stringify(step));
    }
  }
  assert.fail('driver timed out '+JSON.stringify(g.state));
}

const scout = 'CAR-001';
const wallet = g => g.career.wallet;
const dealer = g => g.career.dealer;
function travel(g,hz,...nodes) {
  for (const id of nodes) drive(g,hz,node(id));
}
function finish(g,hz,id,delta) {
  const before = wallet(g);
  assert.equal(get(g,id).reward,delta);
  assert.ok(g.acceptContract(id));
  assert.equal(g.quoteHarbor(),null);
  assert.equal(g.selectOwnedCar(scout),false);
  drive(g,hz);
  assert.equal(g.state.mission.status,'complete');
  const after = wallet(g);
  assert.deepEqual(after.receipt,{contractId:id,delta,balance:before.balance+delta});
  assert.equal(after.balance,after.receipt.balance);
  assert.equal(after.ledger.length,before.ledger.length+Number(delta>0));
  assert.ok(Object.isFrozen(after.receipt));
  g.step(.25);
  assert.equal(wallet(g),after);
  assert.equal(g.quoteHarbor(),null);
  assert.equal(g.selectOwnedCar(scout),false);
  g.cancelMission();
  assert.equal(wallet(g).receipt,null);
  assert.equal(wallet(g).ledger,after.ledger);
}

export function earnHarbor(g,hz=30,{exerciseCap=true}={}) {
  finish(g,hz,intro,650);
  for (const job of [freight,pickup,parking]) {
    for (let run=0;run<(exerciseCap ? 4 : 3);run++) {
      if (job===freight) travel(g,hz,run?'HB-4':'HB-2','HB-5','HB-6');
      if (job===pickup) travel(g,hz,...(run?['HB-1']:['HB-4','HB-5']),'HB-2');
      if (job===parking) travel(g,hz,...(run?['HB-6']:[]),'HB-1');
      finish(g,hz,job,[650,400,400,0][run]);
      assert.equal(get(g,job).paidRepeats,Math.min(run,2));
    }
  }
  assert.equal(wallet(g).balance,5000);
  travel(g,hz,'DT-1');
  finish(g,hz,city,650);
  assert.equal(get(g,city).reward,0);
  assert.equal(wallet(g).balance,5650);
  assert.equal(wallet(g).ledger.length,11);
  assert.equal(g.quoteHarbor(),null); // wrong garage
  travel(g,hz,'HB-5','HB-6');
  assert.ok(dealer(g).canBuy);
}

export {get,drive,travel,finish,wallet,dealer};
