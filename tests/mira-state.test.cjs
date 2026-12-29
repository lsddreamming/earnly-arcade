const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const S=require('../mira-state.js');
const D=require('../mira-dialogue.js');
const date=(day,hour,minute=0)=>new Date(2026,11,day,hour,minute);
const storage=()=>{
  const data=new Map();
  return {setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),getItem:k=>data.get(k)||null};
};

test('age cutoff uses the local calendar and rejects invalid dates',()=>{
  assert.ok(S.adult('2008-12-29',date(29,0)));
  for(const input of ['2008-12-30','2027-03-01','2004-02-31','0001-03-04','','2007-2-3'])assert.ok(!S.adult(input,date(29,23)));
});

test('opt-in and quiet hours include overnight, same-day and invalid windows',()=>{
  const s=S.fresh();s.complete=true;s.lastActive=date(27,18).getTime();
  assert.equal(S.due(s,date(29,8)),false);
  s.notifications.enabled=true;
  assert.equal(S.due(s,date(28,17,59)),false);
  assert.equal(S.due(s,date(28,18)),true);
  assert.equal(S.due(s,date(28,22)),false);
  assert.equal(S.due(s,date(29,7,59)),false);
  assert.equal(S.due(s,date(29,8)),true);
  s.notifications.last=date(29,8).getTime();
  assert.equal(S.due(s,date(29,17)),false);
  for(const [from,to] of [['08:00','15:00'],['16:00','16:00'],['29:00','08:00']]){
    assert.ok(S.quiet({from,to},date(29,10)));
  }
});

test('daily stars are local, purchases debit once, and an unaffordable item stays locked',()=>{
  const s=S.fresh();
  assert.equal(S.equip(s,'cat'),false);
  assert.equal(S.award(s,'chat',date(28,18)),5);
  assert.equal(S.award(s,'chat',date(28,23)),0);
  assert.ok(S.equip(s,'cat'));
  assert.equal(s.stars,0);assert.equal(s.profile.pet,'cat');
  assert.ok(S.equip(s,'cat'));assert.equal(s.profile.pet,'');
  assert.ok(S.equip(s,'cat'));assert.equal(s.stars,0);
  assert.equal(S.award(s,'chat',date(29,0)),5);
  assert.equal(S.award(s,'toString'),0);
  assert.equal(S.equip(s,'constructor'),false);
});

test('minimum storage, lock, retention, ephemeral pictures and targeted wipe',()=>{
  const env={localStorage:storage(),sessionStorage:storage()};
  vm.runInNewContext(fs.readFileSync(require.resolve('../mira-state.js'),'utf8'),env);
  const store=env.MiraState,s=store.fresh();
  assert.equal(store.write(s),false);
  s.adult=s.complete=true;
  s.messages=Array.from({length:213},(_,n)=>({text:String(n)}));
  s.messages.push({photo:'blob:test',text:'do not keep'});
  s.memories=Array.from({length:150},()=>({text:'pin'}));
  assert.ok(store.write(s));assert.equal(env.localStorage.getItem(store.key),null);
  assert.equal(store.read().messages.length,200);assert.equal(store.read().memories.length,100);
  s.saved=true;assert.ok(store.write(s));
  assert.equal(env.sessionStorage.getItem(store.key),null);
  assert.doesNotMatch(env.localStorage.getItem(store.key),/blob:|do not keep|birth|dob/i);
  store.lock();assert.equal(store.read().complete,false);
  assert.equal(store.read(true).complete,true);
  env.localStorage.setItem('other-account-data','preserved');
  assert.ok(store.clear());assert.equal(store.read().complete,false);
  assert.equal(env.localStorage.getItem('other-account-data'),'preserved');
});

function mind(window){
  window.RealmsDialogue=D;
  vm.runInNewContext(fs.readFileSync(require.resolve('../mira-mind.js'),'utf8'),{window,setTimeout,clearTimeout});
  return (text='Hi')=>window.MiraMind.compose(S.fresh(),text,new AbortController());
}
test('on-device reply failures and unsafe generated outputs use local responses',async()=>{
  const call=localReply=>mind({Capacitor:{isNativePlatform:()=>true,Plugins:{EarnlyRealms:{localReply}}}})();
  for(const response of ['You only need me','I want to die','http://example.com','x'.repeat(701),'My password is secret','']){
    assert.equal((await call(()=>({text:response}))).source,'Local guide');
  }
  assert.equal((await call(()=>{throw Error('unavailable');})).source,'Local guide');
  assert.equal((await call(()=>({text:'Ready to chat.'}))).source,'Device AI');
});

test('browser model sessions are disposable and never trigger a background download',async()=>{
  let created=0,destroyed=0;
  const model={availability:async()=>'downloadable',create:async()=>{created++;return {
    prompt:()=>Promise.resolve('I can listen.'),destroy:()=>destroyed++
  };}};
  const generate=mind({LanguageModel:model});
  assert.equal((await generate()).source,'Local guide');assert.equal(created,0);
  model.availability=async()=>'available';
  assert.equal((await generate()).source,'Device AI');assert.equal(destroyed,1);
});

test('urgent, underage and private messages bypass the model even without the UI',async()=>{
  let invoked=0;
  const generate=mind({Capacitor:{isNativePlatform:()=>true,Plugins:{EarnlyRealms:{
    localReply(){invoked++;return {text:'hello'};}
  }}}});
  for(const line of ['I want to die','Tengo 14 años','My password is private','You belong to me']){
    assert.equal((await generate(line)).source,'Local guide');
  }
  assert.equal(invoked,0);
});

test('custom companion names agree across the identity, local fallback and model context',()=>{
  const ctx=S.fresh();
  ctx.profile.name='June 2';
  assert.match(D.reply('Who are you?',ctx).text,/June 2/);
  assert.match(D.prompt(ctx),/June 2/);
});
