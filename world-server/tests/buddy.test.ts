import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {Buddy,buddyRoute,readRequest,cleanSay,cleanNotes,costOf} from '../src/buddy.ts';
import {PERSONA,CARE_REPLY} from '../src/buddy-persona.ts';
const env={OPENAI_API_KEY:'test-key-not-real'};
const answer=(say:string,extra:object={})=>({status:'completed',usage:{input_tokens:2000,input_tokens_details:{cached_tokens:1500},output_tokens:60},output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({say,mood:'laugh',remember:[],...extra})}]}]});
function setup(options:{flags?:(text:string)=>Record<string,boolean>;say?:string;extra?:object;room?:string}={}){
 const calls:{path:string;body:any}[]=[],settled:number[]=[];let reserved=0;
 const buddy=new Buddy(env,async()=>{reserved++;return options.room??'ok';},async(_d,usd)=>{settled.push(usd);},{fetch:async(url,init)=>{
  const path=String(url).split('/').at(-1)!,body=JSON.parse(init!.body as string);calls.push({path,body});
  return Response.json(path==='moderations'?{results:[{categories:options.flags?.(body.input)??{}}]}:answer(options.say??'Ha! Tell me more.',options.extra));}});
 return {buddy,calls,settled,reserved:()=>reserved};
}
const ask=(text:string,more:object={})=>readRequest({text,name:'Pickle',...more})!;

test('a normal message is checked both ways, costs a fraction of a cent and stores nothing',async()=>{
 const s=setup({extra:{remember:['Has a dog named Rex','Lives at 1234 Oak Road']}});
 const r=await s.buddy.reply(ask('My dog Rex ate my sock'),null) as any;
 assert.equal(r.say,'Ha! Tell me more.');assert.equal(r.mood,'laugh');assert.deepEqual(r.remember,['Has a dog named Rex']);
 assert.deepEqual(s.calls.map(c=>c.path),['moderations','responses','moderations']);
 const body=s.calls[1]!.body;assert.equal(body.model,'gpt-6-luna');assert.equal(body.store,false);assert.equal(body.tools,undefined);assert.equal(body.instructions,PERSONA);assert.ok(body.max_output_tokens<=320);
 assert.equal(s.settled.length,1);assert.ok(s.settled[0]!<0.0002);
 assert.ok(!JSON.stringify(s.buddy.status()).match(/Rex|test-key/));
});
test('talk of suicide or self-harm gets real help at once, with no AI, budget or joke',async()=>{
 for(const text of ['i want to die','sometimes I think about killing myself','i keep hurting myself','I dont want to be alive']){
  const s=setup({room:'resting'}),r=await s.buddy.reply(ask(text),null) as any;
  assert.equal(r.say,CARE_REPLY);assert.equal(r.mood,'caring');assert.equal(r.care,true);assert.equal(s.calls.length,0,text);assert.equal(s.reserved(),0);
 }
 const s=setup({flags:t=>({'self-harm/intent':t==='nobody would notice if i was gone'})});
 assert.equal((await s.buddy.reply(ask('nobody would notice if i was gone'),null) as any).say,CARE_REPLY);assert.equal(s.reserved(),0);
 assert.match(CARE_REPLY,/988/);assert.match(CARE_REPLY,/findahelpline\.com/);assert.match(CARE_REPLY,/911/);
 const after=setup({extra:{remember:['Has been feeling low']}}),r=await after.buddy.reply(ask('i guess',{care:true}),null) as any;
 assert.equal(r.mood,'caring');assert.deepEqual(r.remember,[]);assert.match(after.calls[1]!.body.input,/Stay serious/);
});
test('ordinary phrases are not mistaken for a crisis',async()=>{
 for(const text of ['this level is killing me','i died laughing','my phone died','how do i kill the boss in Metal Mayhem']){const s=setup();assert.equal((await s.buddy.reply(ask(text),null) as any).care,undefined,text);}
});
test('adult or hateful content is turned down on the way in and on the way out',async()=>{
 const inbound=setup({flags:t=>({sexual:t==='bad'})});const a=await inbound.buddy.reply(ask('bad'),null) as any;
 assert.ok(a.say);assert.equal(inbound.reserved(),0);assert.equal(inbound.calls.length,1);
 const outbound=setup({say:'worse',flags:t=>({sexual:t==='worse'})});const b=await outbound.buddy.reply(ask('hi'),null) as any;
 assert.notEqual(b.say,'worse');assert.deepEqual(b.remember,[]);
 assert.match(PERSONA,/Never flirt/);assert.match(PERSONA,/AI robot/);
});
test('the budget, the off switch and provider trouble all stop before spending',async()=>{
 for(const room of ['resting','player_limit','busy','off']){const s=setup({room});assert.deepEqual(await s.buddy.reply(ask('hi'),null),{limit:room});assert.ok(!s.calls.some(c=>c.path==='responses'));}
 for(const e of [{},{...env,BUDDY_AI_ENABLED:'false'},{...env,BUDDY_AI_DAILY_USD:'0'},{...env,BUDDY_AI_DAILY_USD:'nope'}]){
  const b=new Buddy(e,async()=>{throw new Error('no');},async()=>{},{fetch:async()=>{throw new Error('no');}});assert.deepEqual(await b.reply(ask('hi'),null),{limit:'off'});}
 assert.equal(new Buddy({...env,BUDDY_AI_DAILY_USD:'500'},async()=>'ok',async()=>{}).status().dailyLimitUsd,1,'the cap can be lowered, never raised');
 const down=new Buddy(env,async()=>'ok',async()=>{},{fetch:async()=>{throw new Error('secret');}});assert.deepEqual(await down.reply(ask('hi'),null),{limit:'busy'});
});
test('requests are cut to size so one reply can never cost more than was set aside',()=>{
 const big=readRequest({text:'x'.repeat(9999),name:'n'.repeat(99),notes:Array(99).fill('n'.repeat(500)),turns:Array(99).fill({who:'me',text:'字'.repeat(999)}),teen:'yes'})!;
 assert.equal(big.text.length,500);assert.equal(big.name.length,12);assert.ok(big.notes.length<=24);assert.ok(big.turns.length<=14);assert.equal(big.teen,false);
 const bytes=Buffer.byteLength(JSON.stringify(big))+Buffer.byteLength(PERSONA)/3;
 assert.ok(costOf({input_tokens:bytes,output_tokens:320})<0.0013,String(bytes));
 for(const bad of [null,'x',{},{text:''},{text:'  '},{text:5}])assert.equal(readRequest(bad),null);
 assert.equal(cleanSay('see https://evil.example'),null);assert.ok(cleanSay('try findahelpline.com'));
 assert.deepEqual(cleanNotes(['Loves tacos','loves tacos','Is depressed','me@x.com'],['Loves tacos']),[]);
});
test('guests get a daily taste, everyone has a speed limit, and a new day resets both',()=>{
 const {buddy}=setup(),t=Date.parse('2026-12-30T12:00:00Z');
 for(let i=0;i<15;i++)assert.equal(buddy.allow(null,'1.1.1.1',t+i*61000/5),null);
 assert.equal(buddy.allow(null,'1.1.1.1',t+3e6),'sign_in');assert.equal(buddy.allow(null,'2.2.2.2',t+3e6),null);
 assert.equal(buddy.allow(null,'1.1.1.1',t+864e5),null);
 for(let i=0;i<12;i++)assert.equal(buddy.allow('player',"",t+864e5+i),null);assert.equal(buddy.allow('player','',t+864e5+20),'slow_down');
});
test('only Earnly pages can reach it, and help is never rate limited',async()=>{
 const s=setup(),server=createServer(buddyRoute(s.buddy,new Set(['https://earnlyarcade.com']),async()=>'user-1'));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const url=`http://127.0.0.1:${(server.address() as AddressInfo).port}/`,origin='https://earnlyarcade.com';
 const post=(body:unknown,headers:object={origin})=>fetch(url,{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify(body)});
 try{
  assert.equal((await post({text:'hi'},{origin:'https://evil.example'})).status,403);
  const pre=await fetch(url,{method:'OPTIONS',headers:{origin}});assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),origin);
  assert.deepEqual(await (await fetch(url,{headers:{origin}})).json(),{awake:true,on:true});
  assert.equal((await (await post({text:'hi'})).json()).mood,'laugh');assert.equal((await post({})).status,400);
  assert.equal((await post({text:'x',pad:'y'.repeat(20000)})).status,413);
  let last=200;for(let i=0;i<14;i++)last=(await post({text:'hi'})).status;assert.equal(last,429);
  assert.equal((await (await post({text:'i want to kill myself'})).json()).care,true);
 }finally{server.close();}
});
