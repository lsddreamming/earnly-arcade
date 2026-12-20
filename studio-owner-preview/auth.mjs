export const ORIGIN = 'https://earnlyarcade.com';
export const PROJECT = 'https://zdwziebtbpuolusztede.supabase.co';
export const PUBLIC_KEY = 'sb_publishable_wnizO81RYGI9LRO2R0Exgg_53T55AxZ';
export const STORAGE_KEY = 'sb-zdwziebtbpuolusztede-auth-token';

export function storedToken(storage) {
  try {
    const session=JSON.parse(storage.getItem(STORAGE_KEY)||'null');
    return typeof session?.access_token==='string' && session.access_token.length>0 ? session.access_token : null;
  } catch { return null; }
}

export async function verifyOwner({origin,storage,request=fetch,signal}) {
  if(origin!==ORIGIN) return 'origin';
  const token=storedToken(storage);
  if(!token) return 'sign-in';
  try {
    // Supabase Auth validates the bearer token server-side. Never trust the cached user object.
    const response=await request(PROJECT+'/auth/v1/user',{
      method:'GET',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+token},
      credentials:'omit',cache:'no-store',redirect:'error',signal
    });
    if (!response.ok) return response.status===401 || response.status===403 ? 'sign-in' : 'unavailable';
    const user=await response.json();
    if (storedToken(storage)!==token) return 'sign-in';
    if(typeof user?.id!=='string'||user.is_anonymous!==false||!user.email_confirmed_at||!Number.isFinite(Date.parse(user.email_confirmed_at))||user.app_metadata?.studio_admin!==true) return 'denied';
    return 'owner';
  } catch { return 'unavailable'; }
}


// Fixed, explicitly requested read-only probe of the existing moderator endpoint.
// Do not use library: it can create accounts when public Studio opens.
// Never return the response payload, queue contents, URLs, or configuration.
export async function verifyReviewAccess({origin,storage,request=fetch,signal}) {
  if(origin!==ORIGIN) return 'origin';
  const token=storedToken(storage);
  if(!token) return 'sign-in';
  const owner=await verifyOwner({origin,storage,request,signal});
  if(owner!=='owner') return owner;
  if(signal?.aborted||storedToken(storage)!==token) return 'sign-in';
  try {
    const response=await request(PROJECT+'/functions/v1/earnly-studio',{
      method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({action:'admin'}),credentials:'omit',cache:'no-store',redirect:'error',signal
    });
    if(!response.ok) return response.status===401?'sign-in':response.status===403?'denied':'unavailable';
    const payload=await response.json();
    if(signal?.aborted||storedToken(storage)!==token) return 'sign-in';
    if(!payload||!Array.isArray(payload.jobs)||!Array.isArray(payload.models)||!payload.totals||typeof payload.totals!=='object'||Array.isArray(payload.totals)||!payload.config||typeof payload.config!=='object'||Array.isArray(payload.config)) return 'unavailable';
    const {config,jobs}=payload;
    if(config.enabled!==false||config.public_enabled!==false||config.community_enabled!==false||config.quote_expires!==null) return 'gates-unverified';
    // No queue details or signed media are rendered or fetched in this preview.
    if(jobs.length!==0) return 'queue-present';
    return 'verified';
  }catch{return 'unavailable';}
}
