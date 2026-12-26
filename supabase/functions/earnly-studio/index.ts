import {createClient} from 'npm:@supabase/supabase-js@2.57.4';
import jpeg from 'npm:jpeg-js@0.4.4';
import {googleKeys,verifyReceipt} from '../ad-bonus/verify.ts';
// The dedicated ad unit is a public identifier, not a credential. Default only
// on the exact Earnly production project; deployments elsewhere need their own
// explicit setting. An explicit empty/invalid override disables the integration.
const studioUrl=Deno.env.get('SUPABASE_URL')!;
const productionStudioUnit='ca-app-pub-8864401806510610/6810318794';
const adUnit=Deno.env.get('STUDIO_ADMOB_UNIT')??
  (studioUrl==='https://zdwziebtbpuolusztede.supabase.co' ? productionStudioUnit : '');
const adConfigured=/^ca-app-pub-8864401806510610\/\d{10}$/.test(adUnit)&&!['8249888009','1831908609'].includes(adUnit.split('/')[1]);
const db=createClient(studioUrl,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Cache-Control':'no-store'};
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:cors});
function checked<T>({data,error}:{data:T,error:unknown}):T {if(error)throw error; return data;}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reviewPageSize=30;
// Preserve database microseconds for stable keyset pagination. Never pass an
// arbitrary client string into PostgREST's raw logical filter grammar.
function reviewCursor(value:unknown):value is {created_at:string,id:string} {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const cursor=value as {created_at?:unknown,id?:unknown};
  return typeof cursor.id==='string'&&cursor.id.length===36&&uuid.test(cursor.id)&&
    typeof cursor.created_at==='string'&&cursor.created_at.trim()===cursor.created_at&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(cursor.created_at)&&
    Number.isFinite(Date.parse(cursor.created_at));
}
type ReviewEvidence = {
  id:string; kind:string; state:string; hidden:boolean;
  private_path:string|null; reference_path:string|null; provider_request:string|null;
  reserved_usd_micro:number; billed_usd_micro:number|null;
};
// Output stays quarantined until the worker has reconciled a provider bill
// within the original reservation. This is accounting evidence, not a
// substitute for a human reviewing the full media.
function outputReviewReady(job:ReviewEvidence) {
  return job.state==='output_review' && job.hidden===false &&
    ['image','video','animation'].includes(job.kind) &&
    job.private_path===job.id+(job.kind==='image'?'.jpg':'.mp4') &&
    typeof job.provider_request==='string' && !!job.provider_request.trim() &&
    Number.isSafeInteger(job.reserved_usd_micro) && job.reserved_usd_micro>0 &&
    typeof job.billed_usd_micro==='number' && Number.isSafeInteger(job.billed_usd_micro) &&
    job.billed_usd_micro>=0 && job.billed_usd_micro<=job.reserved_usd_micro &&
    (job.kind!=='animation' || !!job.reference_path);
}
// A missing or temporarily unavailable private object must quarantine that
// item without preventing moderation of other queued jobs. Approval still
// independently requires the exact reconciled output and a signed preview.
async function privateReviewPreview(path:string|null):Promise<string|null> {
  if(!path)return null;
  try {
    const preview=checked(await db.storage.from('studio-private').createSignedUrl(path,180));
    return typeof preview?.signedUrl==='string'&&preview.signedUrl?preview.signedUrl:null;
  } catch {
    return null;
  }
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method==='GET' && adConfigured){
    try{
      const receipt=verifyReceipt(req.url,await googleKeys(),Date.now(),new Set([adUnit]));
      if(receipt.test)return response({test:true,credited:false});
      checked(await db.rpc('studio_ad_complete',{p_ticket:receipt.ticket,p_unit:receipt.unit,p_event:receipt.transaction,p_time:receipt.time}));
      return response({ok:true});
    }catch{return response({error:'Reward verification failed'},400);}
  }
  if(req.method!=='POST')return response({error:'POST required'},405);
  const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if(!token)return response({error:'Sign in required'},401);
  const {data:{user},error}=await db.auth.getUser(token);
  if(error||!user)return response({error:'Sign in required'},401);
  // Guest identities must enter through a dedicated, funded flow. The
  // existing account and pilot actions only accept permanent accounts.
  if(user.is_anonymous===true)return response({error:'Guest creation is not available yet'},403);
  try {
    const text=await req.text();
    if(text.length>720000)return response({error:'Request too large'},413);
    const b=JSON.parse(text);
    const admin=user.app_metadata?.studio_admin===true;
    if(b.action==='room_art' && uuid.test(b.id)){
      const row=checked(await db.from('studio_jobs').select('private_path').eq('user_id',user.id).eq('id',b.id).eq('kind','image').eq('state','ready').eq('hidden',false).single());
      return response({url:checked(await db.storage.from('studio-private').createSignedUrl(row.private_path,120)).signedUrl});
    }
    if(b.action==='job_status' && typeof b.id==='string' && uuid.test(b.id)){
      const job=checked(await db.from('studio_jobs').select('state,private_path')
        .eq('id',b.id).eq('user_id',user.id).eq('hidden',false).maybeSingle());
      if(!job || (job.state==='ready' && !job.private_path))return response({state:'missing'});
      return response({state:job.state==='ready' || job.state==='failed' ? job.state : 'pending'});
    }
    if(b.action==='library'){
      const cfg=checked(await db.from('studio_control').select('enabled,public_enabled,quote_expires,community_enabled').single());
      if(cfg.public_enabled)checked(await db.rpc('studio_open_account',{p_user:user.id}));
      const acct=checked(await db.from('studio_accounts').select('credits,pilot,community_eligible').eq('user_id',user.id).maybeSingle());
      const jobs=checked(await db.from('studio_jobs').select('id,title,prompt,kind,ratio,state,created_at,private_path,studio_posts(state)').eq('user_id',user.id).eq('hidden',false).order('created_at',{ascending:false}).limit(100));
      const rows=await Promise.all(jobs.map(async({private_path,studio_posts,...row})=>{
        let url:string|null=null;
        if(row.state==='ready' && private_path){
          try {
            url=checked(await db.storage.from('studio-private').createSignedUrl(private_path,300)).signedUrl;
          } catch {
            // A missing object or a temporary signing failure affects only this preview.
          }
        }
        const publication=(Array.isArray(studio_posts)?studio_posts[0]:studio_posts)?.state||null;
        return {...row,publication,url};
      }));
      const eligible=!!(acct&&(acct.pilot||cfg.public_enabled));
      // Trusted moderators must use the demo-only native test path, never their
      // publisher's live rewarded inventory. Ordinary creator eligibility is unchanged.
      const pool=adConfigured&&eligible&&!admin?checked(await db.from('studio_ad_pool').select('enabled,remaining,reward').single()):null;
      const models=checked(await db.from('studio_models').select('kind,credits').eq('enabled',true));
      const open=!!(cfg.enabled&&Date.parse(cfg.quote_expires)>Date.now());
      return response({community:!!(cfg.community_enabled&&acct?.community_eligible&&acct?.pilot),adOffer:!!(eligible&&pool?.enabled&&pool.remaining>=pool.reward&&open),prices:Object.fromEntries(models.map(m=>[m.kind,m.credits])),credits:acct?.credits||0,enabled:!!(eligible&&open),admin,jobs:rows});
    }
    if(b.action==='ad_ticket' && admin)return response({error:'Live rewards are unavailable to Studio moderators'},403);
    if(b.action==='ad_ticket' && adConfigured)return response(checked(await db.rpc('studio_ad_ticket',{p_user:user.id,p_unit:adUnit})));
    if(b.action==='generate'){
      if(b.consent_version!=='2026-11-27')return response({error:'Permission to send this prompt to fal is required'},400);
      if(!Number.isInteger(b.expected_credits)||b.expected_credits<1||!uuid.test(b.request_id)||typeof b.prompt!=='string'||!b.prompt.trim()||b.prompt.length>1200||!['image','video','animation'].includes(b.kind)||!['9:16','16:9','1:1'].includes(b.ratio))return response({error:'Invalid creation settings'},400);
      let bytes:Uint8Array|null=null,hash:string|null=null;
      if(b.kind==='animation'){
        const account=checked(await db.from('studio_accounts').select('pilot').eq('user_id',user.id).single());
        if(!account.pilot||typeof b.image_base64!=='string'||b.image_base64.length>699052)return response({error:'Invalid reference'},400);
        const raw=Uint8Array.from(atob(b.image_base64),c=>c.charCodeAt(0));
        if(raw.length>524288||raw[0]!==255||raw[1]!==216)return response({error:'JPEG reference required'},400);
        const decoded=jpeg.decode(raw,{useTArray:true,maxResolutionInMP:1.64,maxMemoryUsageInMB:48});
        if(decoded.width>1280||decoded.height>1280)return response({error:'Resize reference before upload'},400);
        // Re-encode only pixel data. Drop filenames, EXIF, GPS and embedded comments.
        bytes=jpeg.encode({width:decoded.width,height:decoded.height,data:decoded.data},80).data;
        hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('');
      }
      const id=checked(await db.rpc('studio_reserve',{p_user:user.id,p_request:b.request_id,p_kind:b.kind,p_prompt:b.prompt.trim(),p_ratio:b.ratio,p_hash:hash,p_quote:b.expected_credits}));
      if(bytes){
        const job=checked(await db.from('studio_jobs').select('state,reference_path').eq('id',id).single());
        if(job.state==='review'&&!job.reference_path){
          const path=id+'-reference.jpg';
          checked(await db.storage.from('studio-private').upload(path,bytes,{contentType:'image/jpeg',upsert:true}));
          checked(await db.from('studio_jobs').update({reference_path:path}).eq('id',id).eq('state','review'));
        }
      }
      return response({id});
    }
    if(['rename','delete'].includes(b.action)&&uuid.test(b.id)){
      const row=checked(await db.from('studio_jobs').select('private_path,reference_path,state').eq('id',b.id).eq('user_id',user.id).in('state',['ready','failed']).single());
      if(b.action==='rename'){
        if(typeof b.title!=='string'||!b.title.trim()||b.title.length>80)return response({error:'Invalid title'},400);
        checked(await db.from('studio_jobs').update({title:b.title.trim()}).eq('user_id',user.id).eq('hidden',false).eq('id',b.id));
      }else{
        checked(await db.from('studio_jobs').update({hidden:true,title:null,prompt:'[deleted]',private_path:null,reference_path:null,reference_hash:null}).eq('id',b.id).eq('user_id',user.id));
        const paths=[row.private_path,row.reference_path].filter(Boolean);
        if(paths.length)await db.storage.from('studio-private').remove(paths);
      }
      return response({ok:true});
    }
    if(b.action==='community'){
      const result=checked(await db.rpc('studio_community',{p_user:user.id,p_action:b.operation,p_id:b.id||null,p_text:b.text||''}));
      if(!Array.isArray(result))return response(result);
      return response({posts:await Promise.all(result.map(async({private_path,...row})=>({...row,url:checked(await db.storage.from('studio-private').createSignedUrl(private_path,120)).signedUrl})))});
    }
    if(admin && b.action==='community_queue'){
      const posts=checked(await db.from('studio_posts').select('job_id,creator,studio_jobs(prompt,private_path,kind)').eq('state','review').limit(20));
      const comments=checked(await db.from('studio_comments').select('id,body,job_id').eq('approved',false).limit(30));
      const reports=checked(await db.from('studio_reports').select('job_id,user_id,reason').limit(30));
      return response({comments,reports,posts:await Promise.all(posts.map(async p=>{
        const job=Array.isArray(p.studio_jobs)?p.studio_jobs[0]:p.studio_jobs;
        return {id:p.job_id,prompt:job.prompt,kind:job.kind,url:checked(await db.storage.from('studio-private').createSignedUrl(job.private_path,120)).signedUrl};
      }))});
    }
    if(admin&&b.action==='moderate_community'&&uuid.test(b.id)){
      if(b.target==='post')checked(await db.from('studio_posts').update({state:b.approve===true?'published':'rejected'}).eq('job_id',b.id).in('state',b.approve===true?['review']:['review','published']).select('job_id').single());
      else if(b.target==='comment'){
        if(b.approve===true)checked(await db.from('studio_comments').update({approved:true}).eq('id',b.id));
        else checked(await db.from('studio_comments').delete().eq('id',b.id));
      }else return response({error:'Invalid target'},400);
      return response({ok:true});
    }
    if(admin&&b.action==='model'){
      if(!['image','video','animation'].includes(b.kind)||typeof b.enabled!=='boolean'||!Number.isInteger(b.credits)||b.credits<1||b.credits>10000)return response({error:'Invalid model settings'},400);
      const row=checked(await db.from('studio_models').update({credits:b.credits,enabled:b.enabled}).eq('kind',b.kind).select('kind,credits,enabled').single());
      if(row?.kind!==b.kind||row?.credits!==b.credits||row?.enabled!==b.enabled)return response({error:'Studio control update not acknowledged'},409);
      return response({ok:true});
    }
    if(admin && b.action==='limits'){
      const maxima:Record<string,number>={daily_limit:1000000,monthly_limit:25000000,fal_limit:25000000,daily_jobs:200,user_jobs:50,concurrent_jobs:8};
      if(typeof b.setting!=='string'||!Object.hasOwn(maxima,b.setting)||!Number.isSafeInteger(b.value)||b.value<0||b.value>maxima[b.setting])return response({error:'Invalid setting'},400);
      const row=checked(await db.from('studio_control').update({[b.setting]:b.value}).eq('singleton',true).select('singleton,'+b.setting).single());
      if(row?.singleton!==true||row[b.setting]!==b.value)return response({error:'Studio control update not acknowledged'},409);
      return response({ok:true});
    }
    if(admin && b.action==='admin') {
      const cursor=b.queue_cursor;
      if(cursor!=null&&!reviewCursor(cursor))return response({error:'Invalid review cursor'},400);
      const config=checked(await db.from('studio_control').select('*').single());
      const totals=checked(await db.rpc('studio_overview'));
      let query=db.from('studio_jobs').select('id,kind,prompt,state,created_at,private_path,reference_path,hidden,provider_request,reserved_usd_micro,billed_usd_micro').in('state',['review','output_review','uncertain']).eq('hidden',false);
      if(cursor!=null)query=query.or(`created_at.gt."${cursor.created_at}",and(created_at.eq."${cursor.created_at}",id.gt.${cursor.id})`);
      const rows=checked(await query.order('created_at',{ascending:true}).order('id',{ascending:true}).limit(reviewPageSize+1));
      const jobs=rows.slice(0,reviewPageSize);
      const last=jobs.at(-1);
      const next_cursor=rows.length>reviewPageSize&&last?{created_at:last.created_at,id:last.id}:null;
      return response({models:checked(await db.from('studio_models').select('kind,credits,enabled')),config,totals,next_cursor,jobs:await Promise.all(jobs.map(async job=>{
        const {id,kind,prompt,state,created_at,private_path,reference_path}=job;
        const [url,reference_url]=await Promise.all([privateReviewPreview(private_path),privateReviewPreview(reference_path)]);
        return {id,kind,prompt,state,created_at,release_ready:outputReviewReady(job)&&!!url,
          reference_url,url};
      }))});
    }
    if(admin && b.action==='pause'){
      const row=checked(await db.from('studio_control').update({enabled:false}).eq('singleton',true).select('singleton,enabled').single());
      if(row?.singleton!==true||row.enabled!==false)return response({error:'Studio control update not acknowledged'},409);
      return response({paused:true});
    }
    if(admin && uuid.test(b.id) && ['approve','reject'].includes(b.action)){
      // Conditional transition keeps simultaneous reviewers from overriding one another.
      if(b.action==='reject')checked(await db.rpc('studio_reject',{p_job:b.id}));
      else if(b.stage==='output_review'){
        const job=checked(await db.from('studio_jobs').select('id,kind,state,hidden,private_path,reference_path,provider_request,reserved_usd_micro,billed_usd_micro')
          .eq('id',b.id).eq('state','output_review').eq('hidden',false).single());
        if(!job||!outputReviewReady(job))return response({error:'Output billing or media record requires review'},409);
        // Verify the private object can be signed again. A signed URL is not
        // distributed here and does not certify that its contents are safe.
        const preview=checked(await db.storage.from('studio-private').createSignedUrl(job.private_path,30));
        if(!preview?.signedUrl)return response({error:'Output preview unavailable'},409);
        // Bind the write to the exact evidence just verified, not merely the
        // stage. A concurrent billing or media change must invalidate approval.
        let approval=db.from('studio_jobs').update({state:'ready'}).eq('id',job.id).eq('state','output_review')
          .eq('hidden',false).eq('kind',job.kind).eq('private_path',job.private_path)
          .eq('provider_request',job.provider_request).eq('reserved_usd_micro',job.reserved_usd_micro)
          .eq('billed_usd_micro',job.billed_usd_micro);
        if(job.kind==='animation')approval=approval.eq('reference_path',job.reference_path);
        checked(await approval.select('id').single());
      }
      else {
        if(b.stage!=='review')return response({error:'Invalid review stage'},400);
        const job=checked(await db.from('studio_jobs').select('id,kind,state,hidden,prompt,ratio,private_path,reference_path,provider_request,reserved_usd_micro,billed_usd_micro')
          .eq('id',b.id).eq('state','review').eq('hidden',false).single());
        if(!job||job.id!==b.id||job.state!=='review'||job.hidden!==false||
          !['image','video','animation'].includes(job.kind)||!['9:16','16:9','1:1'].includes(job.ratio)||
          typeof job.prompt!=='string'||!job.prompt.trim()||job.prompt.trim()==='[deleted]'||job.prompt.length>1200||
          !Number.isSafeInteger(job.reserved_usd_micro)||job.reserved_usd_micro<=0||
          job.provider_request!==null||job.billed_usd_micro!==null||job.private_path!==null||
          (job.kind==='animation'?job.reference_path!==job.id+'-reference.jpg':job.reference_path!==null))
          return response({error:'Prompt reservation or reference requires review'},409);
        if(job.kind==='animation'){
          const preview=checked(await db.storage.from('studio-private').createSignedUrl(job.reference_path,30));
          if(typeof preview?.signedUrl!=='string'||!preview.signedUrl)return response({error:'Reference preview unavailable'},409);
        }
        // Only queue the visible, unsubmitted reservation and exact inputs just
        // validated. A changed reference, prompt, reservation or receipt fails closed.
        let approval=db.from('studio_jobs').update({state:'queued'}).eq('id',job.id).eq('state','review')
          .eq('hidden',false).eq('kind',job.kind).eq('prompt',job.prompt).eq('ratio',job.ratio)
          .eq('reserved_usd_micro',job.reserved_usd_micro)
          .is('private_path',null).is('provider_request',null).is('billed_usd_micro',null);
        approval=job.kind==='animation'?approval.eq('reference_path',job.reference_path):approval.is('reference_path',null);
        const row=checked(await approval.select('id').single());
        if(row?.id!==job.id)return response({error:'Prompt approval not acknowledged'},409);
      }
      return response({ok:true});
    }
    return response({error:'Unavailable action'},403);
  }catch(err){
    const details=(err as Error)?.message||'';
    const code=['STUDIO_PAUSED','MODEL_PAUSED','QUOTE_CHANGED','STUDIO_LIMIT','REQUEST_CONFLICT','PILOT_OR_CREDITS_REQUIRED'].find(x=>details.includes(x));
    return response({error:code||'Unable to complete Studio request'},code?409:400);
  }
});
