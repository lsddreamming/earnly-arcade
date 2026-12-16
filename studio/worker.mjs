// Run one tick from a trusted scheduler. Caller may repeat polling, never submission.
import {createClient} from '@supabase/supabase-js';
import {falProvider,ProviderRejected,specification} from './fal.mjs';
import {markPilotMedia} from './media.mjs';
import {pathToFileURL} from 'node:url';
function unpack({data,error}) { if(error) throw Error(error.message); return data; }
async function copyMedia(url) {
  const max=32*1024*1024;
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok||Number(response.headers.get('content-length'))>max) throw Error('Media unavailable or too large');
  const parts=[]; let size=0;
  for await(const part of response.body) {
    size+=part.length;
    if(size>max) throw Error('Media exceeds limit');
    parts.push(part);
  }
  return new Blob(parts);
}
// Protect the portion of the prepaid account outside this private pilot.
const protectedFalBalanceMicro = 75_000_000;
export function canFundPilotJob(balance, reservation) {
  return Number.isSafeInteger(balance) && Number.isSafeInteger(reservation) &&
    reservation > 0 && balance - reservation >= protectedFalBalanceMicro;
}
export function preflightFailureReason(error) {
  const message=error instanceof Error?error.message:'';
  if(/^Provider HTTP \d{3}$/.test(message)) return message;
  return ['Provider key format requires review','Provider timeout','Provider redirect blocked',
    'Provider header rejected','Provider transport failed','Provider invalid JSON','Provider balance unavailable',
    'Price or unit requires review','Studio access must remain paused','Protected fal balance would be used',
    'Billing key format requires review','Billing window requires review','Incomplete billing report',
    'Incomplete request history','Multiple unresolved video submissions'].includes(message)
    ? message : 'Unexpected error';
}
async function preflightStep(stage,operation) {
  try { return await operation(); }
  catch(error) { throw Error(stage+': '+preflightFailureReason(error)); }
}
export async function preflight(db,provider) {
  // A private read-only check. It never changes the generation switch or quote window.
  await preflightStep('Access gates',async()=>{
    const control=unpack(await db.from('studio_control').select('enabled,community_enabled,public_enabled').eq('singleton',true).single());
    if(control.enabled || control.community_enabled || control.public_enabled) throw Error('Studio access must remain paused');
  });
  const balance=await preflightStep('Balance',async()=>{
    const value=await provider.balance();
    if(!canFundPilotJob(value,30_000)) throw Error('Protected fal balance would be used');
    return value;
  });
  await preflightStep('Image price',()=>provider.verifyPrice({kind:'image',ratio:'9:16',prompt:''}));
  await preflightStep('Video price',()=>provider.verifyPrice({kind:'video',ratio:'9:16',prompt:''}));
  await preflightStep('Balance record',async()=>unpack(await db.from('studio_control').update({balance_micro:balance,
    balance_checked_at:new Date().toISOString()}).eq('singleton',true).eq('enabled',false)));
  console.log('Studio private image and video price preflight passed; generation remains paused.');
  // Inspect only receipt-less uncertain video jobs, without reading user
  // identity, prompts, provider receipts or output. Never modify reservations.
  await preflightStep('Video receipt audit',async()=>{
    const jobs=unpack(await db.from('studio_jobs').select('created_at').eq('kind','video')
      .eq('state','uncertain').is('provider_request',null).limit(2));
    if(jobs.length>1) throw Error('Multiple unresolved video submissions');
    if(!jobs.length) return;
    const audit=await provider.auditVideoWindow(jobs[0].created_at);
    console.log('Studio private video receipt audit (review only): billing events='+audit.billingEvents+
      ', requests='+audit.requests+'. Reservation unchanged.');
  });
}
export async function runRetention(db) {
  unpack(await db.rpc('studio_expire'));
  const purge=unpack(await db.from('studio_purge_queue').select('path').order('created_at').limit(40));
  if(purge.length){
    const paths=purge.map(row=>row.path);
    unpack(await db.storage.from('studio-private').remove(paths));
    unpack(await db.from('studio_purge_queue').delete().in('path',paths));
  }
}
export async function tick(db,provider) {
  await runRetention(db);
  const outstanding=unpack(await db.from('studio_jobs').select('id,kind,ratio,created_at,provider_request,reserved_usd_micro').not('provider_request','is',null).is('billed_usd_micro',null).limit(20));
  if(outstanding.length){
    try{
      const oldest=outstanding.reduce((date,row)=>Date.parse(row.created_at)<Date.parse(date)?row.created_at:date,outstanding[0].created_at);
      const events=await provider.billing(outstanding.map(row=>row.provider_request),oldest);
      for(const row of outstanding){
        const items=events.filter(e=>e.request_id===row.provider_request);
        if(!items.length)continue;
        if(items.some(e=>e.endpoint_id!==specification(row).endpoint || !Number.isFinite(e.cost_total) || e.cost_total<0))
          throw Error('Unrecognized provider billing event');
        const amount=Math.ceil(items.reduce((sum,item)=>sum+item.cost_total,0)*1000000);
        unpack(await db.from('studio_jobs').update({billed_usd_micro:amount}).eq('id',row.id));
        if(amount>row.reserved_usd_micro)unpack(await db.from('studio_control').update({enabled:false}).eq('singleton',true));
      }
    }catch(error){
      // Preserve access to previously purchased results while new spend is paused.
      unpack(await db.from('studio_control').update({enabled:false}).eq('singleton',true));
      // Only fixed diagnostic categories go to Actions logs; no provider body, IDs or prompts.
      const message=error instanceof Error?error.message:'';
      const http=message.match(/^Provider HTTP (\d{3})$/);
      const reason=http?`provider HTTP ${http[1]}`:
        ['Billing window requires review','Incomplete billing report','Unrecognized provider billing event','Billing endpoint rejected unfiltered request','Billing date filter rejected','Provider transport failed','Provider invalid JSON','Provider timeout','Provider redirect blocked','Provider header rejected','Billing key format requires review'].includes(message)?message:'unexpected error';
      console.warn('Studio billing reconciliation needs review:',reason);
    }
  }
  const [job]=unpack(await db.rpc('studio_claim'));
  if(job) {
    try {
      const balance=await provider.balance();
      unpack(await db.from('studio_control').update({balance_micro:balance,balance_checked_at:new Date().toISOString()}).eq('singleton',true));
      if (!canFundPilotJob(balance, job.reserved_usd_micro)) throw Error('Protected fal balance would be used');
      await provider.verifyPrice(job);
    }
    catch(error) {
      unpack(await db.from('studio_control').update({enabled:false}).eq('singleton',true));
      unpack(await db.rpc('studio_fail',{p_job:job.id}));
      throw error;
    }
    const control=unpack(await db.from('studio_control').select('enabled,quote_expires').single());
    if(!control.enabled || Date.parse(control.quote_expires)<=Date.now()){
      unpack(await db.rpc('studio_fail',{p_job:job.id})); return;
    }
    try {
      if(job.kind==='animation'){
        if(!job.reference_path)throw Error('Missing approved reference');
        job.reference_url=unpack(await db.storage.from('studio-private').createSignedUrl(job.reference_path,600)).signedUrl;
      }
      const receipt=await provider.submit(job);
      unpack(await db.from('studio_jobs').update({provider_request:receipt,state:'submitted'}).eq('id',job.id).eq('state','dispatching'));
    } catch(error) {
      unpack(await db.from('studio_jobs').update({state:'uncertain'}).eq('id',job.id).eq('state','dispatching'));
      throw error;
    }
  }
  const jobs=unpack(await db.from('studio_jobs').select('*').eq('state','submitted').limit(8));
  for(const row of jobs) {
    let url;
    try { url=await provider.result(row); }
    catch(error) {
      if(error instanceof ProviderRejected) unpack(await db.rpc('studio_fail',{p_job:row.id}));
      else console.warn('Studio status requires a later poll',row.id);
      continue;
    }
    if(!url) continue;
    const content=await markPilotMedia(await copyMedia(url),row.kind);
    const isImage=row.kind==='image';
    const path=row.id+(isImage?'.jpg':'.mp4');
    unpack(await db.storage.from('studio-private').upload(path,content,{contentType:isImage?'image/jpeg':'video/mp4',upsert:true}));
    const claimed=unpack(await db.from('studio_jobs').update({private_path:path,state:'output_review'}).eq('id',row.id).eq('state','submitted').eq('hidden',false).select('id'));
    if(!claimed.length){
      const current=unpack(await db.from('studio_jobs').select('hidden,private_path').eq('id',row.id).single());
      if(current.hidden||current.private_path!==path)unpack(await db.storage.from('studio-private').remove([path]));
    }
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const mode = process.argv[2];
  if (process.argv.length > 3 || (mode !== undefined && mode !== '--retention-only' && mode !== '--preflight'))
    throw Error('Unknown Studio worker mode');
  const retentionOnly = mode === '--retention-only';
  const {SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY}=process.env;
  const falKey = retentionOnly ? undefined : process.env.FAL_KEY;
  if(!SUPABASE_URL||!SUPABASE_SERVICE_ROLE_KEY||(!retentionOnly&&!falKey))
    throw Error('Missing Studio worker secrets');
  const db=createClient(SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY);
  if(retentionOnly) await runRetention(db);
  else if(mode==='--preflight') {
    try { await preflight(db,falProvider(falKey,fetch,process.env.FAL_BILLING_KEY ?? '')); }
    catch(error) {
      // Only allow fixed stage names and fixed error categories; never emit DB or provider messages.
      const match=(error instanceof Error?error.message:'').match(/^(Access gates|Balance|Image price|Video price|Balance record|Video receipt audit): (.+)$/);
      const reason=match?match[1]+': '+preflightFailureReason(Error(match[2])):preflightFailureReason(error);
      console.warn('Studio private image and video preflight needs review; generation remains paused.',reason);
      process.exitCode=1;
    }
  } else await tick(db,falProvider(falKey,fetch,process.env.FAL_BILLING_KEY ?? ''));
}
