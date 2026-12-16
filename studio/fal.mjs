// Fixed input dimensions ensure each FLUX image stays below one megapixel.
const sizes = {'9:16':[576,1024],'16:9':[1024,576],'1:1':[960,960]};
// LongCat Distilled is commercially permitted and billed by output second.
// The 78 frames at 15 fps stay within six billed seconds even if rounded up.
// The previous Fast Wan endpoint is being retired; never submit a fallback.
const video = 'fal-ai/longcat-video/distilled/text-to-video/480p';
export function specification(job) {
  if (!Object.hasOwn(sizes, job.ratio)) throw Error('Unsupported ratio');
  if (job.kind === 'image') {
    const [width,height] = sizes[job.ratio];
    return {endpoint:'fal-ai/flux/schnell', units:['megapixel','megapixels'], maximum:0.003,
      input:{prompt:job.prompt,image_size:{width,height},num_images:1,enable_safety_checker:true,output_format:'jpeg'}};
  }
  if (job.kind === 'video') {
    return {endpoint:video, units:['second','seconds'], maximum:0.005,
      input:{prompt:job.prompt,aspect_ratio:job.ratio,num_frames:78,fps:15,num_inference_steps:12,
        enable_safety_checker:true,enable_prompt_expansion:false,video_output_type:'X264 (.mp4)',
        video_quality:'high',video_write_mode:'balanced',sync_mode:false}};
  }
  const animation=job.kind==='animation';
  if (!animation) throw Error('Unsupported model');
  return {endpoint:'fal-ai/wan/v2.2-5b/image-to-video', units:['video'], maximum:0.15,
    input:{prompt:job.prompt,...(animation?{image_url:job.reference_url}:{}),resolution:'720p',aspect_ratio:job.ratio,num_frames:121,frames_per_second:24,
      enable_safety_checker:true,enable_output_safety_checker:true,enable_prompt_expansion:false}};
}
export class ProviderRejected extends Error {}
export function falProvider(key, transport=fetch, billingKey=key) {
  // Normalize only mobile clipboard whitespace and invisible formatting.
  // Never include credential material in errors or diagnostics.
  const credential=String(key??'').replace(/[\s\u200B-\u200D\u2060\uFEFF]+/gu,'');
  if(!/^[!-~]+$/.test(credential)) throw Error('Provider key format requires review');
  const headers = {Authorization:'Key '+credential,'Content-Type':'application/json'};
  // Account-level reads require billing permissions, not the restricted generation key.
  // Resolve lazily so a missing billing credential cannot fall back to model submission access.
  function billingOptions() {
    const billingCredential=String(billingKey??'').replace(/[\s\u200B-\u200D\u2060\uFEFF]+/gu,'');
    if(!/^[!-~]+$/.test(billingCredential)) throw Error('Billing key format requires review');
    return {headers:{...headers,Authorization:'Key '+billingCredential}};
  }
  async function json(url,options={}) {
    let response;
    try { response=await transport(url,{headers,redirect:'error',signal:AbortSignal.timeout(20000),...options}); }
    catch(error) {
      // Keep diagnostic categories fixed; never log response bodies or credentials.
      if(error?.name==='TimeoutError') throw Error('Provider timeout');
      if(error?.cause?.message==='unexpected redirect') throw Error('Provider redirect blocked');
      if(error?.cause?.code==='ERR_INVALID_CHAR') throw Error('Provider header rejected');
      throw Error('Provider transport failed');
    }
    if(!response.ok) throw Error('Provider HTTP '+response.status);
    try { return await response.json(); }
    catch { throw Error('Provider invalid JSON'); }
  }
  return {
    async balance() {
      const {credits}=await json('https://api.fal.ai/v1/account/billing?expand=credits',billingOptions());
      if(credits?.currency!=='USD'||!Number.isFinite(credits.current_balance)||credits.current_balance<0)
        throw Error('Provider balance unavailable');
      return Math.floor(credits.current_balance*1000000);
    },
    async verifyPrice(job) {
      const spec=specification(job);
      const res=await json('https://api.fal.ai/v1/models/pricing?endpoint_id='+encodeURIComponent(spec.endpoint));
      const price=res.prices?.find(p=>p.endpoint_id===spec.endpoint);
      if(!price || price.currency!=='USD' || !spec.units.includes(price.unit) ||
        !Number.isFinite(price.unit_price) || price.unit_price<=0 || price.unit_price>spec.maximum)
        throw Error('Price or unit requires review');
    },
    async submit(job) {
      const {endpoint,input}=specification(job);
      const res=await json('https://queue.fal.run/'+endpoint,{method:'POST',body:JSON.stringify(input),
        headers:{...headers,'X-Fal-No-Retry':'1','X-Fal-Store-IO':'0'}});
      if(!/^[a-zA-Z0-9-]{1,128}$/.test(res.request_id||'')) throw Error('Missing receipt');
      return res.request_id;
    },
    async billing(requestIds, oldestCreatedAt) {
      if(!requestIds.length)return [];
      const oldest=Date.parse(oldestCreatedAt);
      // fal defaults to the last 24 hours even when request_id is specified.
      // Leave jobs unresolved for manual review once the 90-day API window expires.
      if(requestIds.length>50 || requestIds.some(id=>!(/^[a-zA-Z0-9-]{1,128}$/).test(id)) ||
        !Number.isFinite(oldest) || oldest>Date.now() || Date.now()-oldest>88*86400000)
        throw Error('Billing window requires review');
      // Use whole-second ISO8601, then a date-only fallback for provider 400s.
      // The fallback drops the request filter, so validate completeness before
      // returning only the receipts we actually reserved.
      const start=new Date(oldest-3600000).toISOString().replace(/\.\d{3}Z$/,'Z');
      const options=billingOptions();
      const params=new URLSearchParams({request_id:requestIds.join(','),start});
      let data;
      try { data=await json('https://api.fal.ai/v1/models/billing-events?'+params,options); }
      catch(error) {
        if(error.message!=='Provider HTTP 400')throw error;
        const day=new Date(oldest-3600000).toISOString().slice(0,10);
        const broad=new URLSearchParams({start:day});
        try { data=await json('https://api.fal.ai/v1/models/billing-events?'+broad,options); }
        catch(fallbackError) {
          if(fallbackError.message!=='Provider HTTP 400')throw fallbackError;
          // Diagnostic read only: distinguish a rejected date filter from
          // endpoint/key failure without exposing any billing records.
          try { await json('https://api.fal.ai/v1/models/billing-events',options); }
          catch(probeError) {
            if(probeError.message==='Provider HTTP 400')throw Error('Billing endpoint rejected unfiltered request');
            throw probeError;
          }
          throw Error('Billing date filter rejected');
        }
      }
      if(!data || !Array.isArray(data.billing_events)||data.has_more!==false)throw Error('Incomplete billing report');
      const wanted=new Set(requestIds);
      return data.billing_events.filter(event=>wanted.has(event.request_id));
    },
    // Read-only audit of a receipt-less LongCat submission. A UTC date-only
    // lower bound covers the entire job creation day, including dispatch.
    // Use no status/payload filters and reject incomplete pages. This is
    // evidence for an operator, never permission to retry or refund a job.
    async auditVideoWindow(oldestCreatedAt) {
      const oldest=Date.parse(oldestCreatedAt);
      if(!Number.isFinite(oldest) || oldest>Date.now() || Date.now()-oldest>88*86400000)
        throw Error('Billing window requires review');
      const start=new Date(oldest-3600000).toISOString().slice(0,10);
      const params=new URLSearchParams({endpoint_id:video,start,limit:'100'});
      const events=await json('https://api.fal.ai/v1/models/billing-events?'+params,billingOptions());
      if(!Array.isArray(events?.billing_events) || events.has_more!==false || events.next_cursor!==null ||
        events.billing_events.some(e=>e?.endpoint_id!==video || !Number.isFinite(e.cost_total) || e.cost_total<0))
        throw Error('Incomplete billing report');
      const requests=await json('https://api.fal.ai/v1/models/requests/by-endpoint?'+params);
      if(!Array.isArray(requests?.items) || requests.has_more!==false || requests.next_cursor!==null ||
        requests.items.some(r=>r?.endpoint_id!==video))
        throw Error('Incomplete request history');
      return {billingEvents:events.billing_events.length,requests:requests.items.length};
    },
    async result(job) {
      if(!/^[a-zA-Z0-9-]{1,128}$/.test(job.provider_request)) throw Error('Invalid receipt');
      const app=specification(job).endpoint.split('/').slice(0,2).join('/');
      const base='https://queue.fal.run/'+app+'/requests/'+job.provider_request;
      const status=await json(base+'/status');
      if(status.status!=='COMPLETED') return null;
      if(status.error||status.error_type) throw new ProviderRejected('Provider rejected the generation');
      const result=await json(base);
      if(result.has_nsfw_concepts?.some(Boolean)) throw new ProviderRejected('Output withheld');
      const file=job.kind==='image'?result.images?.[0]:result.video;
      const url=new URL(file.url);
      if(url.protocol!=='https:' || !(url.hostname==='fal.media'||url.hostname.endsWith('.fal.media'))) throw Error('Unrecognized media origin');
      return url.href;
    }
  };
}
