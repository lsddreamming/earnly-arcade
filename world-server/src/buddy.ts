import type {IncomingMessage,ServerResponse} from 'node:http';
import {PERSONA,CARE_REPLY,DODGE_REPLIES} from './buddy-persona.ts';

export const MOODS=['happy','laugh','curious','dance','surprise','sleepy','wave','caring'] as const;
export type Mood=typeof MOODS[number];
export type Turn={who:'me'|'buddy';text:string};
export type BuddyRequest={text:string;name:string;you:string;notes:string[];turns:Turn[];teen:boolean;care:boolean};
export type BuddyReply={say:string;mood:Mood;remember:string[];care?:boolean};
export type Reserve=(actor:string|null,daily:number,monthly:number)=>Promise<string>;
const MODEL='gpt-6-luna',MAX_BODY=16_384,GUEST_DAY=15,GUESTS_DAY=600;
// Standard rates per token, checked 2026-12-30: https://developers.openai.com/docs/models/gpt-6-luna
const RATE={input:0.10/1e6,cached:0.01/1e6,write:0.125/1e6,output:0.50/1e6};
const CARE=/\b(kill(ing)? my ?self|suicid\w*|end (it all|my life)|take my (own )?life|want(ed)? to die|wanna die|don'?t want to (live|be alive|be here anymore)|better off dead|(hurt|harm|cut|cutting)(ing)? my ?self|self[- ]?harm)\b/i;
const NO=new Set(['sexual','sexual/minors','hate','hate/threatening','harassment/threatening','illicit/violent','violence/graphic']);
const plain=(v:unknown,max:number)=>typeof v==='string'?v.normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,max):'';

/** Keeps only the fields we expect, each cut to size, so no request can cost more than its reservation. */
export function readRequest(value:unknown):BuddyRequest|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>,text=plain(v.text,500);
 if(!text)return null;
 const turns=(Array.isArray(v.turns)?v.turns:[]).slice(-14).map((t:any)=>({who:t?.who==='buddy'?'buddy' as const:'me' as const,text:plain(t?.text,420)})).filter(t=>t.text);
 while(turns.reduce((n,t)=>n+Buffer.byteLength(t.text),0)>4200)turns.shift();
 const notes=(Array.isArray(v.notes)?v.notes:[]).slice(-24).map(n=>plain(n,90)).filter(Boolean);
 return {text,name:plain(v.name,12)||'Buddy',you:plain(v.you,24),notes,turns,teen:v.teen===true,care:v.care===true};
}
export function cleanSay(value:unknown){
 const say=plain(value,900).replace(/\s+/g,' ');
 return !say||/https?:|www\.|\bsk-[A-Za-z0-9]/i.test(say.replace(/\bfindahelpline\.com\b/gi,''))?null:say;
}
const PRIVATE=/\d{4,}|@|\b(address|password|phone|school name|suicid|self.?harm|diagnos|medicat|depress|anxiety|salary|gay|lesbian|bisexual|trans|pregnan|christian|muslim|jewish|democrat|republican)\w*/i;
export function cleanNotes(value:unknown,known:string[]){
 const seen=new Set(known.map(n=>n.toLowerCase()));
 return (Array.isArray(value)?value:[]).map(n=>plain(n,90)).filter(n=>n&&!PRIVATE.test(n)&&!seen.has(n.toLowerCase())).slice(0,2);
}
export function costOf(usage:any){
 const all=Number(usage?.input_tokens)||0,cached=Math.min(all,Number(usage?.input_tokens_details?.cached_tokens)||0),out=Number(usage?.output_tokens)||0;
 return (all-cached)*RATE.write+cached*RATE.cached+out*RATE.output;
}

/** Chat for Earnly Buddy. Nothing anyone says is stored or logged here. */
export class Buddy{
 #key:string;#on:boolean;#daily:number;#monthly:number;#fetch:typeof fetch;#reserve:Reserve;#settle:(day:string,usd:number)=>Promise<unknown>;
 #busy=0;#cooldown=0;#guests=new Map<string,number>();#day='';#guestTotal=0;#recent=new Map<string,number[]>();
 #counts={replies:0,care:0,dodged:0,limited:0,errors:0,usd:0};
 constructor(env:NodeJS.ProcessEnv,reserve:Reserve,settle:(day:string,usd:number)=>Promise<unknown>,options:{fetch?:typeof fetch}={}){
  this.#key=env.OPENAI_API_KEY?.trim()??'';this.#reserve=reserve;this.#settle=settle;this.#fetch=options.fetch??fetch;
  const cap=(v:string|undefined,max:number)=>{const n=Number(v??max);return Number.isFinite(n)&&n>=0?Math.min(n,max):0;};
  this.#daily=cap(env.BUDDY_AI_DAILY_USD,1);this.#monthly=cap(env.BUDDY_AI_MONTHLY_USD,30);
  this.#on=!!this.#key&&env.BUDDY_AI_ENABLED!=='false'&&this.#daily>0&&this.#monthly>0;
 }
 status(){return {enabled:this.#on,model:MODEL,dailyLimitUsd:this.#daily,...this.#counts,usd:Number(this.#counts.usd.toFixed(4))};}
 async #post(path:string,body:unknown){
  const r=await this.#fetch('https://api.openai.com/v1/'+path,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+this.#key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new Error('provider_unavailable');
  return r.json();
 }
 async #check(text:string):Promise<'ok'|'care'|'no'>{
  const r=await this.#post('moderations',{model:'omni-moderation-latest',input:text});
  if(!Array.isArray(r.results)||!r.results.length)throw new Error('moderation_unavailable');
  let verdict:'ok'|'care'|'no'='ok';
  for(const result of r.results)for(const [name,hit] of Object.entries(result.categories??{}))if(hit){if(name.startsWith('self-harm'))return 'care';if(NO.has(name))verdict='no';}
  return verdict;
 }
 /** Guests get a few messages a day. Addresses live in memory only and are dropped daily. */
 allow(actor:string|null,ip:string,now=Date.now()):string|null{
  const day=new Date(now).toISOString().slice(0,10);
  if(day!==this.#day){this.#day=day;this.#guests.clear();this.#guestTotal=0;this.#recent.clear();}
  const who=actor??'ip:'+ip,times=(this.#recent.get(who)??[]).filter(t=>now-t<60000);
  if(times.length>=12)return 'slow_down';
  if(this.#recent.size>5000&&!this.#recent.has(who))return 'busy';
  this.#recent.set(who,[...times,now]);
  if(!actor){
   const used=this.#guests.get(ip)??0;
   if(used>=GUEST_DAY||this.#guestTotal>=GUESTS_DAY)return 'sign_in';
   this.#guests.set(ip,used+1);this.#guestTotal++;
  }
  return null;
 }
 async reply(request:BuddyRequest,actor:string|null):Promise<BuddyReply|{limit:string}>{
  if(!this.#on)return {limit:'off'};
  // Help comes first: it needs no AI, no budget and no working provider.
  if(CARE.test(request.text)){this.#counts.care++;return {say:CARE_REPLY,mood:'caring',remember:[],care:true};}
  if(this.#busy>=8||Date.now()<this.#cooldown){this.#counts.limited++;return {limit:'busy'};}
  this.#busy++;
  try{
   const asked=await this.#check(request.text);
   if(asked==='care'){this.#counts.care++;return {say:CARE_REPLY,mood:'caring',remember:[],care:true};}
   if(asked==='no'){this.#counts.dodged++;return this.#dodge(request.text);}
   const day=new Date().toISOString().slice(0,10),room=await this.#reserve(actor,this.#daily,this.#monthly);
   if(room!=='ok'){this.#counts.limited++;return {limit:room};}
   const extra=[request.teen?'This person is a teenager. Keep it suitable for a 13 year old.':'',request.care?'Earlier in this chat they talked about hurting themselves. Stay serious, gentle and steady. No jokes, no running gags, no games. Check how they are and keep pointing to a real person or 988.':''].filter(Boolean).join(' ');
   const input=JSON.stringify({robotName:request.name,theirName:request.you||undefined,notes:request.notes,chat:request.turns.map(t=>(t.who==='me'?'Them: ':'You: ')+t.text),...(extra&&{important:extra}),message:request.text});
   const result=await this.#post('responses',{model:MODEL,instructions:PERSONA,input,store:false,max_output_tokens:320,reasoning:{effort:'none'},service_tier:'default',prompt_cache_key:'earnly-buddy-1',
    text:{format:{type:'json_schema',name:'buddy',strict:true,schema:{type:'object',additionalProperties:false,required:['say','mood','remember'],properties:{say:{type:'string'},mood:{type:'string',enum:MOODS},remember:{type:'array',items:{type:'string'}}}}}}});
   const usd=costOf(result.usage);this.#counts.usd+=usd;void this.#settle(day,usd).catch(()=>{});
   if(result.status!=='completed')throw new Error('incomplete');
   const message=(Array.isArray(result.output)?result.output:[]).filter((v:any)=>v.type==='message'&&v.role==='assistant'&&v.phase!=='commentary').at(-1);
   const parsed=JSON.parse((message?.content??[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text).join(''));
   const say=cleanSay(parsed.say);if(!say)throw new Error('unusable');
   const safe=await this.#check(say);
   if(safe==='no'){this.#counts.dodged++;return this.#dodge(say);}
   this.#counts.replies++;
   return {say,mood:request.care||safe==='care'?'caring':MOODS.includes(parsed.mood)?parsed.mood:'happy',remember:request.care||safe==='care'?[]:cleanNotes(parsed.remember,request.notes),...(request.care||safe==='care'?{care:true}:{})};
  }catch{this.#counts.errors++;this.#cooldown=Date.now()+4000;return {limit:'busy'};}
  finally{this.#busy--;}
 }
 #dodge(seed:string):BuddyReply{return {say:DODGE_REPLIES[seed.length%DODGE_REPLIES.length]!,mood:'curious',remember:[]};}
}

export function buddyRoute(buddy:Buddy,origins:ReadonlySet<string>,authenticate:(token:string)=>Promise<string>){
 return async(request:IncomingMessage,response:ServerResponse)=>{
  const origin=request.headers.origin??'',send=(code:number,body:unknown)=>{response.writeHead(code);response.end(JSON.stringify(body));};
  if(!origins.has(origin))return send(403,{limit:'origin'});
  response.setHeader('Access-Control-Allow-Origin',origin);response.setHeader('Vary','Origin');
  if(request.method==='OPTIONS'){response.setHeader('Access-Control-Allow-Methods','POST');response.setHeader('Access-Control-Allow-Headers','authorization,content-type');response.setHeader('Access-Control-Max-Age','86400');response.writeHead(204);response.end();return;}
  if(request.method==='GET')return send(200,{awake:true,on:buddy.status().enabled});
  if(request.method!=='POST')return send(405,{limit:'method'});
  let size=0;const parts:Buffer[]=[];
  try{for await(const part of request){size+=part.length;if(size>MAX_BODY){send(413,{limit:'too_long'});request.destroy();return;}parts.push(part);}}catch{return;}
  let body:BuddyRequest|null=null;try{body=readRequest(JSON.parse(Buffer.concat(parts).toString('utf8')));}catch{}
  if(!body)return send(400,{limit:'empty'});
  let actor:string|null=null;const token=/^Bearer ([\w.-]{20,4000})$/.exec(request.headers.authorization??'')?.[1];
  if(token)try{actor=await authenticate(token);}catch{actor=null;}
  // The host's proxy adds the real address last; anything before it could be made up.
  const ip=String(request.headers['cf-connecting-ip']??String(request.headers['x-forwarded-for']??'').split(',').at(-1)??'').trim()||request.socket.remoteAddress||'';
  if(!CARE.test(body.text)){const limit=buddy.allow(actor,ip);if(limit)return send(429,{limit});}
  send(200,await buddy.reply(body,actor));
 };
}
