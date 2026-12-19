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
