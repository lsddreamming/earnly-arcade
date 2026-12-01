import {createClient} from 'npm:@supabase/supabase-js@2.57.4';
import {createGuestAccountLinkHandler} from './handler.mjs';

const projectUrl = Deno.env.get('SUPABASE_URL')?.replace(/\/$/,'');
const enabled = Deno.env.get('STUDIO_GUEST_LINK_ENABLED') === 'true';

Deno.serve(createGuestAccountLinkHandler({
  projectUrl,
  enabled,
  async verify(token: string) {
    const auth = createClient(projectUrl!,Deno.env.get('SUPABASE_ANON_KEY')!,{
      auth:{persistSession:false,autoRefreshToken:false}
    }).auth;
    const {data,error} = await auth.getClaims(token);
    return error ? null : data?.claims;
  },
  async record(values: Record<string,string>) {
    const db = createClient(projectUrl!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{
      auth:{persistSession:false,autoRefreshToken:false}
    });
    const {data,error} = await db.rpc('studio_link_guest_account',values);
    return {data,error};
  }
}));
