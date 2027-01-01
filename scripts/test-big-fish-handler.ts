import {test} from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);(globalThis as any).BigFishEnergy=require('../supabase/functions/big-fish-energy/engine.js');(globalThis as any).BigFishVerify=require('../supabase/functions/big-fish-energy/verify.js');
const {handleBigFish}=await import('../supabase/functions/big-fish-energy/handler.ts');
const uid='00000000-0000-4000-8000-000000000001',id='11111111-1111-4111-8111-111111111111';
const req=(body:any,token='test')=>new Request('https://test/big-fish-energy',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)});
function db(){const calls:any[]=[];const query:any={select:()=>query,eq:(field:string,value:string)=>{calls.push([field,value]);return query;},maybeSingle:async()=>({data:{id,user_id:uid,seed:17,mode:'endless',sequence:0,snapshot:null}})};return {calls,auth:{getUser:async(token:string)=>({data:{user:token==='test'?{id:uid}:null}})},from:()=>query,rpc:async(name:string,args:any)=>{calls.push([name,args]);return {data:{ok:true}};}};}
test('Big Fish authenticates ownership and only sends server simulation metrics',async()=>{
 for(const token of ['', 'invalid']){const d=db(),r=await handleBigFish(req({action:'start',mode:'endless'},token),d);assert.equal(r.status,401);assert.equal(d.calls.length,0);}
 for(const mode of ['',null,'cheat'])assert.equal((await handleBigFish(req({action:'start',mode}),db())).status,400);
 const d=db();assert.equal((await handleBigFish(req({action:'checkpoint',id,sequence:0,steps:[]}),d)).status,409);assert(!d.calls.some(c=>c[0]==='big_fish_checkpoint'));
 const r=await handleBigFish(req({action:'checkpoint',id,sequence:0,steps:[[0,0,0]],snapshot:{hacked:true},size:999999,amount:100000,userId:'victim'},),d);assert.equal(r.status,200);
 const call=d.calls.find(c=>c[0]==='big_fish_checkpoint')[1];assert.equal(call.p_user_id,uid);assert.equal(call.p_size,.3);assert.equal(call.p_ticks,1);assert(!('amount'in call));assert(!call.p_snapshot.hacked);assert(d.calls.some(c=>c[0]==='user_id'&&c[1]===uid));
 assert.equal((await handleBigFish(req({action:'checkpoint',id,sequence:7,steps:[[0,0,0]]}),d)).status,409);
 assert.equal((await handleBigFish(req({action:'list'},''),d)).status,200);
 assert.equal((await handleBigFish(req({action:'start',mode:'endless'}),d)).status,200);
 const args=d.calls.find(c=>c[0]==='big_fish_start')[1];assert(args.p_seed>0&&args.p_seed<=4294967295);
 assert.equal((await handleBigFish(new Request('https://test',{method:'POST',body:'{'}),d)).status,400);
 assert.equal((await handleBigFish(req({a:'x'.repeat(50001)}),d)).status,413);
});

test('Big Fish 3D works out medals and minimum times itself',async()=>{
 const {level,daily}=await import('../supabase/functions/big-fish-energy/levels.js');
 const fake=(run:any)=>{const calls:any[]=[];const q:any={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:run})};return{calls,auth:{getUser:async(t:string)=>({data:{user:t==='test'?{id:uid}:null}})},from:()=>q,rpc:async(n:string,a:any)=>{calls.push([n,a]);return{data:{ok:true}};}};};
 for(const action of ['start3d','finish3d'])assert.equal((await handleBigFish(req({action,mode:'story',level:1,id,score:0},''),fake({}))).status,401);
 for(const b of [{mode:'story',level:0},{mode:'story',level:101},{mode:'story',level:1.5},{mode:'x'}])assert.equal((await handleBigFish(req({action:'start3d',...b}),fake({}))).status,400);
 let d=fake({id,mode:'daily',level:20820});const med=daily(20820).med;
 await handleBigFish(req({action:'finish3d',id,score:med[1],tier:3,amount:999}),d);let a=d.calls[0][1];
 assert.equal(a.p_tier,2);assert.equal(a.p_user_id,uid);assert(!('amount'in a));assert(a.p_min_seconds>1);
 const live=Array.from({length:100},(_,i)=>i+1).find(L=>level(L).goal.t==='live')!;
 d=fake({id,mode:'story',level:live});await handleBigFish(req({action:'finish3d',id,score:5000,stars:7}),d);a=d.calls[0][1];
 assert.equal(a.p_score,0);assert.equal(a.p_all_stars,true);assert.equal(a.p_min_seconds,level(live).goal.n-2);
 d=fake({id,mode:'endless',level:0});await handleBigFish(req({action:'finish3d',id,score:12,final:false}),d);assert.equal(d.calls[0][1].p_min_seconds,96);assert.equal(d.calls[0][1].p_final,false);
 assert.equal((await handleBigFish(req({action:'finish3d',id,score:0}),fake(null))).status,404);
 for(const score of [-1,1.5,1e9,'9'])assert.equal((await handleBigFish(req({action:'finish3d',id,score}),fake({}))).status,400);
});
