// Arcade Coins and world rankings. The server times every run and decides what it pays;
// this file only says when a run started and how it ended.
const KEY='bigFishEnergy',cloud=()=>window.EarnlyCloud,demo=()=>window.BigFishDemo;
const waiting={get(){try{return JSON.parse(localStorage.getItem('bigFishCoinsWaiting'))||[];}catch{return[];}},set(v){try{localStorage.setItem('bigFishCoinsWaiting',JSON.stringify(v.slice(-12)));}catch{}}};
export const online=()=>!!(demo()||cloud()?.client);
async function me(){if(demo())return demo().user;const c=cloud()?.client;if(!c)return null;const{data,error}=await c.auth.getSession();if(error)throw error;const u=data.session?.user;return u&&!u.is_anonymous?u:null;}
async function call(body){if(demo())return demo().call(body);const{data,error}=await cloud().client.functions.invoke('big-fish-energy',{body});
 if(error){let code='';try{code=(await error.context.json()).error;}catch{}throw Error(code||'OFFLINE');}if(data?.error)throw Error(data.error);return data;}
const got=r=>{if(r?.wallet)window.Arcade?.applyServerWallet?.(r.wallet);return r;};
let run=null;
export function begin(mode,level=0){window.EarnlyPlayHistory?.mark(KEY);run=null;if(!online())return;const q=run={mode};q.ticket=(async()=>{const u=await me();if(!u)return null;q.uid=u.id;return call({action:'start3d',mode,level});})().catch(()=>({failed:1}));}
// resolves to a receipt, or {state:'offline'|'signed-out'|'failed'}
export async function finish({score=0,stars=0,final=true}){const q=run;if(!online())return{state:'offline'};if(!q)return{state:'failed'};if(final)run=null;const t=await q.ticket;if(!t)return{state:'signed-out'};if(t.failed)return{state:'failed'};
 const body={action:'finish3d',id:t.id,score,stars,final};
 try{return got(await call(body));}catch(e){if(e.message==='OFFLINE'){waiting.set([...waiting.get().filter(w=>w.body.id!==t.id),{uid:q.uid,at:Date.now(),body}]);return{state:'waiting'};}return{state:'failed'};}}
// a run that finished without internet is sent the next time the game opens
export async function sendWaiting(){const l=waiting.get().filter(w=>Date.now()-w.at<8e7);if(!l.length||!online())return;const u=await me();if(!u)return;const keep=[];for(const w of l){if(w.uid!==u.id){keep.push(w);continue;}try{got(await call(w.body));}catch(e){if(e.message==='OFFLINE')keep.push(w);}}waiting.set(keep);}
// levels already paid on this account, or null when signed out or offline
export async function progress(){if(!online()||!await me())return null;return(await call({action:'progress3d'})).levels||[];}
export async function board(game){if(demo())return demo().board(game);if(!cloud()?.leaderboard)throw Error('OFFLINE');return(await cloud().leaderboard(game,25)).entries||[];}
export const myName=()=>String(demo()?.user.username||window.Arcade?.leaderboardUsername?.()||'').toLowerCase();
