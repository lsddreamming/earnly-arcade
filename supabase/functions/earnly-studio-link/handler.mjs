const arcadeProject = 'https://zdwziebtbpuolusztede.supabase.co';
const arcadeOrigins = new Set(['https://earnlyarcade.com','https://www.earnlyarcade.com','capacitor://localhost']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jwt = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const maxTokenLength = 8192;
const maxBodyLength = 9000;

export function guestAccountLinkAvailable(projectUrl, enabled) {
  return enabled === true && projectUrl === arcadeProject;
}

function signedSession(claims, anonymous) {
  return claims?.iss === arcadeProject+'/auth/v1' &&
    claims.aud === 'authenticated' && claims.role === 'authenticated' &&
    claims.is_anonymous === anonymous &&
    Number.isSafeInteger(claims.exp) && claims.exp > Date.now()/1000 &&
    typeof claims.sub === 'string' && uuid.test(claims.sub) &&
    typeof claims.session_id === 'string' && uuid.test(claims.session_id);
}

async function readConsent(req) {
  const reader = req.body?.getReader();
  if (!reader) throw Error();
  const buffer = new Uint8Array(maxBodyLength);
  let offset = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) return JSON.parse(new TextDecoder().decode(buffer.subarray(0,offset)));
      if (offset + value.byteLength > buffer.length) {
        await reader.cancel();
        throw Error();
      }
      buffer.set(value,offset);
      offset += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

async function readLinkedImages(account, lookup, sign) {
  const {data, error} = await lookup({p_account:account.sub, p_account_session:account.session_id});
  if (error || !Array.isArray(data)) throw Error();
  const images = await Promise.all(data.map(async ({id, title, prompt, ratio, created_at, expires_at, private_path}) => {
    const remaining = Math.floor((Date.parse(expires_at) - Date.now()) / 1000);
    if (!(remaining > 0)) return null;
    let url = null;
    try { url = await sign(private_path, Math.min(remaining, 120)); }
    catch { /* One unavailable object should not hide the rest of the collection. */ }
    return {id, title, prompt, ratio, created_at, expires_at, url};
  }));
  return images.filter(Boolean);
}

export function createGuestAccountLinkHandler({projectUrl, enabled, verify, record, lookup, sign}) {
  return async req => {
    const origin = req.headers.get('origin');
    const headers = {'Cache-Control':'no-store', Vary:'Origin'};
    const reply = (data,status) => Response.json(data,{status,headers});
    if (origin && !arcadeOrigins.has(origin)) return reply({error:'Origin not allowed'},403);
    if (origin) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Headers'] = 'authorization, apikey, content-type, x-client-info';
      headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    }
    if (!guestAccountLinkAvailable(projectUrl,enabled)) return reply({error:'Account linking is unavailable'},404);
    if (req.method === 'OPTIONS') return new Response(null,{status:204,headers});
    if (req.method !== 'GET' && req.method !== 'POST') return reply({error:'GET or POST required'},405);

    const accountToken = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!accountToken || accountToken.length > maxTokenLength || !jwt.test(accountToken))
      return reply({error:req.method === 'GET' ? 'Sign in to Arcade' : 'Sign in to both accounts'},401);
    if (req.method === 'GET') {
      try {
        if (new URL(req.url).searchParams.get('mode') === 'guest') {
          return signedSession(await verify(accountToken),true)
            ? reply({canLink:true},200)
            : reply({error:'Guest session required'},403);
        }
        const account = await verify(accountToken);
        if (!signedSession(account,false)) return reply({error:'Sign in to Arcade'},403);
        return reply({images:await readLinkedImages(account, lookup, sign)},200);
      } catch {
        return reply({error:'Linked images are unavailable'},503);
      }
    }
    if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return reply({error:'JSON required'},415);
    let consent;
    try { consent = await readConsent(req); }
    catch { return reply({error:'Invalid link request'},400); }
    const guestToken = consent?.guestAccessToken;
    if (consent?.confirm !== true || typeof guestToken !== 'string' || guestToken.length > maxTokenLength ||
        !jwt.test(guestToken) || guestToken === accountToken)
      return reply({error:'Confirm the link from both accounts'},400);

    try {
      const [account,guest] = await Promise.all([verify(accountToken),verify(guestToken)]);
      if (!signedSession(account,false) || !signedSession(guest,true) || account.sub === guest.sub ||
          account.session_id === guest.session_id)
        return reply({error:'Sign in to both accounts'},403);
      const {data,error} = await record({
        p_guest:guest.sub, p_guest_session:guest.session_id,
        p_account:account.sub, p_account_session:account.session_id
      });
      if (error?.message === 'STUDIO_LINK_ALREADY_USED') return reply({error:'This guest has already linked an account'},409);
      if (error?.code === '42501') return reply({error:'These accounts cannot be linked'},403);
      if (error || typeof data !== 'boolean') return reply({error:'Account linking is unavailable'},503);
      return reply({linked:true,alreadyLinked:!data},200);
    } catch {
      return reply({error:'Account linking is unavailable'},503);
    }
  };
}
