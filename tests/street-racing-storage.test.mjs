import test from 'node:test';
import assert from 'node:assert/strict';
import {LOCAL_CAREER_KEY as key,openLocalCareerStorage} from '../street-racing-local-career-storage.js';
import {createCareerGame,parseCareerSave} from '../street-racing-career.js';
import {world} from '../street-racing-world.js';
import {finish} from './street-racing-route-driver.mjs';

const flags = new URLSearchParams('?career=1&save=1');
// A small stand-in for the core validator isolates storage behavior.
const first = '{"v":1,"step":1}', next = '{"v":1,"step":2}';
const valid = raw => JSON.parse(raw).v === 1;

function fixture(initial = null) {
  const data = new Map([['unrelated','keep']]);
  if (initial !== null) data.set(key,initial);
  const calls = [];
  const storage = {
    getItem(name) {
      calls.push(['get',name]);
      return data.get(name) ?? null;
    },
    setItem(name,value) {
      calls.push(['set',name,value]);
      data.set(name,String(value));
    },
  };
  const host = {get localStorage() { calls.push(['open']); return storage; }};
  return {data,storage,calls,open:(validate = valid) => openLocalCareerStorage(flags,validate,host)};
}

function assertBlocked(store,status) {
  assert.equal(store.status,status);
  assert.equal(store.raw,null);
  assert.equal(store.save(first),status);
  assert.equal(store.save(next),status);
}

test('both explicit, unambiguous opt-ins are required even to inspect storage',()=>{
  let accesses = 0;
  const host = {get localStorage() { accesses++; throw new Error(); }};
  for (const query of ['', 'career=1', 'save=1', 'save=true&career=1', 'career=0&save=1',
    'career=1&save=', 'career=1&save=1&save=0', 'career=1&career=1&save=1']) {
    assertBlocked(openLocalCareerStorage(new URLSearchParams(query),valid,host),'disabled');
  }
  assert.equal(accesses,0);
  assertBlocked(openLocalCareerStorage(flags,valid,host),'unavailable');
  assert.equal(accesses,1);
  for (const localStorage of [undefined,null,{}, {getItem(){}}, {setItem(){}}])
    assertBlocked(openLocalCareerStorage(flags,valid,{localStorage}),'unavailable');
});

test('one test-only key, no write on open, exact compare before and verification after writes',()=>{
  assert.equal(key,'earnly-street-racing:early-access:local-career:v1');
  const {data,calls,open} = fixture();
  const a = open();
  assert.equal(a.status,'empty');
  assert.equal(a.raw,null);
  const read = ['get',key];
  assert.deepEqual(calls,[['open'],read]);
  assert.equal(a.save(first),'saved');
  assert.equal(a.save(first),'unchanged');
  assert.equal(a.save(next),'saved');
  assert.deepEqual(calls,[['open'],read,read,['set',key,first],read,read,read,['set',key,next],read]);
  assert.deepEqual([...data],[['unrelated','keep'],[key,next]]);
  const b = open();
  assert.equal(b.status,'loaded');
  assert.equal(b.raw,next);
  assert.equal(b.save(next),'unchanged');
  assert.deepEqual(calls.slice(-3),[['open'],read,read]);
});

test('empty strings, malformed and unsupported saves are preserved and block later writes',()=>{
  for (const invalid of ['', ' ', '{', 'null', '{"v":2}', '{"v":"1"}']) {
    const {open,calls,data} = fixture(invalid);
    assertBlocked(open(),'invalid');
    assert.deepEqual(calls,[['open'],['get',key]]);
    assert.equal(data.get(key),invalid);
  }
});

test('invalid output never reaches storage and cannot become the next expected snapshot',()=>{
  const {open,calls,data} = fixture(first), store = open();
  for (const invalid of [null,{},1,new String(next),'','{','{"v":99}'])
    assert.equal(store.save(invalid),'invalid-save');
  assert.deepEqual(calls,[['open'],['get',key]]);
  assert.equal(data.get(key),first);
  assert.equal(store.save(next),'saved');
  assert.equal(data.get(key),next);
  const host = {localStorage:{getItem:() => first,setItem:assert.fail}};
  assertBlocked(openLocalCareerStorage(flags,() => ({}),host),'invalid');
});

test('the core restores an earned credit, rejects tampering in both directions and keeps save data out of logs',t=>{
  const logs = ['debug','log','info','warn','error'].map(name=>t.mock.method(console,name,()=>{}));
  const options = {careerOnly:true,localWallet:true};
  const game = createCareerGame(world,options);
  const validate = raw => { parseCareerSave(raw); return true; };
  const {open,data} = fixture(), store = open(validate);
  finish(game,30,'MIS-HB-01',650);
  const earned = game.exportCareerSave();
  assert.equal(store.save(earned),'saved');
  const restored = createCareerGame(world,{...options,savedCareer:open(validate).raw});
  assert.equal(restored.career.wallet.balance,650);
  assert.deepEqual(restored.career.completed,['MIS-HB-01']);
  assert.equal(restored.exportCareerSave(),earned);
  const modified = JSON.parse(earned);
  modified.ledger[0].balance++;
  for (const raw of [JSON.stringify(modified),JSON.stringify({...JSON.parse(earned),version:2})]) {
    assert.equal(store.save(raw),'invalid-save');
    assert.equal(data.get(key),earned);
    const damaged = fixture(raw);
    assertBlocked(damaged.open(validate),'invalid');
    assert.equal(damaged.data.get(key),raw);
  }
  for (const log of logs) assert.equal(log.mock.callCount(),0);
});

test('two readers of an absent or populated slot cannot silently overwrite observed progress',()=>{
  for (const initial of [null,first]) {
    const {open,data,calls} = fixture(initial);
    const a = open(), b = open();
    assert.equal(a.save(next),'saved');
    assert.equal(b.save(first),'conflict');
    assert.equal(data.get(key),next);
    assert.equal(calls.filter(([op])=>op==='set').length,1);
    // Even if someone later restores the stale bytes, this page stays blocked.
    if (initial === null) data.delete(key); else data.set(key,initial);
    const count = calls.length;
    assert.equal(b.save(next),'conflict');
    assert.equal(calls.length,count);
  }
});

test('same-document edits, deletion and whitespace differences after save are detected exactly',()=>{
  for (const edit of [null, '', '{', ' '+first, next]) {
    const {open,data,calls} = fixture(), a = open();
    assert.equal(a.save(first),'saved');
    if (edit === null) data.delete(key); else data.set(key,edit);
    assert.equal(a.save(next),'conflict');
    assert.equal(data.get(key) ?? null,edit);
    assert.equal(calls.filter(([op])=>op==='set').length,1);
  }
});

test('read errors at open, preflight or verification halt further storage access',()=>{
  for (const failingRead of [1,2,3]) {
    const {open,data,storage} = fixture(first);
    let reads = 0;
    storage.getItem = name => {
      if (++reads === failingRead) throw new Error('blocked');
      return data.get(name);
    };
    const a = open();
    if (failingRead === 1) assertBlocked(a,'read-error');
    else {
      assert.equal(a.save(next),'read-error');
      assert.equal(a.save(first),'read-error');
    }
    assert.equal(reads,failingRead);
    assert.equal(data.get(key),failingRead === 3 ? next : first);
  }
});

test('write exceptions retain the previous save and expose only a stable failure code',()=>{
  for (const [error,status] of [[new DOMException(first,'QuotaExceededError'),'quota'],
    [new DOMException(first,'NS_ERROR_DOM_QUOTA_REACHED'),'quota'],
    [new DOMException(first,'SecurityError'),'write-error'],[null,'write-error'],
    [{get name(){throw new Error();}},'write-error']]) {
    const {open,data,storage} = fixture(first);
    let attempts = 0;
    storage.setItem = () => { attempts++; throw error; };
    const a = open();
    assert.equal(a.save(next),status);
    assert.equal(a.save(next),status);
    assert.equal(attempts,1);
    assert.equal(data.get(key),first);
  }
});

test('readback catches a dropped write or another observed change without retry or rollback',()=>{
  for (const [stored,status] of [[first,'write-error'],['other','conflict']]) {
    const {open,data,storage} = fixture(first);
    let attempts = 0;
    storage.setItem = name => { attempts++; data.set(name,stored); };
    const a = open();
    assert.equal(a.save(next),status);
    assert.equal(a.save(next),status);
    assert.equal(attempts,1);
    assert.equal(data.get(key),stored);
  }
});
