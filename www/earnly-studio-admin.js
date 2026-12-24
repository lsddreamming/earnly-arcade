(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const el = (tag,text) => { const node=document.createElement(tag); if (text != null) node.textContent=text; return node; };
  const money = micro => '$' + (micro/1000000).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:6});
  const settings = {
    daily_limit:{label:'Daily spending limit',dollars:true,max:25},
    monthly_limit:{label:'Monthly spending limit',dollars:true,max:25},
    fal_limit:{label:'fal spending limit',dollars:true,max:25},
    daily_jobs:{label:'Daily jobs across Studio',max:200},
    user_jobs:{label:'Daily jobs per user',max:50},
    concurrent_jobs:{label:'Concurrent jobs',max:8}
  };
  const testing = location.protocol === 'https:' && ['earnlyarcade.com','www.earnlyarcade.com'].includes(location.hostname) && new URLSearchParams(location.search).get('pilot') === 'testing';
  let client;
  if (testing) {
    const back = document.querySelector('a[href="earnly-studio.html"]');
    back.href = 'earnly-studio.html?pilot=testing';
    back.textContent = '← Studio pilot sign-in';
    client = window.supabase.createClient('https://wphqfogbnpdsfkquvdsu.supabase.co',
          'sb_publishable_kyez8nhpp8htaPAdh7Hmfw_5NCyK6RI', {auth:{storageKey:'earnly-coin-sandbox-auth',detectSessionInUrl:false}});
  } else {
    client = window.EarnlyCloud.client;
  }
  let config;
  let sequence = 0;
  let queueCursor = null;
  let session = null;
  let authEpoch = 0;
  let renderedEpoch = null;
  const sameSession = epoch => session !== null && epoch === authEpoch;
  function clearPanel() {
    renderedEpoch=null;config=null;queueCursor=null;
    byId('panel').hidden=true;
    for (const id of ['queue','publicQueue','metrics','models']) byId(id).replaceChildren();
    byId('value').value='';
  }
  async function call(body,epoch) {
    if (!sameSession(epoch)) throw Error('Moderator session changed.');
    // Bind requests to this session, not whichever session the shared SDK
    // might acquire while the network request is being prepared.
    const {data,error} = await client.functions.invoke('earnly-studio',{
      body,headers:{Authorization:'Bearer '+session.token}
    });
    if (!sameSession(epoch)) throw Error('Moderator session changed.');
    if (error || !data || data.error) throw Error('Studio could not complete this request. Check your account or refresh.');
    return data;
  }
  function btn(label,body) {
    const button=el('button',label);
    button.type='button';
    const epoch=authEpoch;
    button.onclick=async () => {button.disabled=true; try {await mutate(body,epoch);} finally {button.disabled=false;}};
    return button;
  }
  function media(url,video,alt) {
    let href;
    try {href=new URL(url);} catch {return null;}
    if (href.protocol!=='https:') return null;
    const node=el(video?'video':'img');
    if (video) {node.controls=true;node.playsInline=true;node.preload='metadata';}
    else {node.alt=alt;node.loading='lazy';}
    node.src=href.href;
    return node;
  }
  function reviewedOutput(node,output,job,epoch,current) {
    const label=el('label'),confirm=el('input');
    confirm.type='checkbox';
    label.append(confirm,el('span','I reviewed the entire generated output.'));
    const approval=el('button','Approve reviewed output');
    approval.type='button';
    let busy=false;
    const ready=()=>!output.error&&(job.kind==='image'
      ? output.complete===true&&output.naturalWidth>0
      : output.readyState>=2&&output.videoWidth>0);
    const active=()=>sameSession(epoch)&&renderedEpoch===epoch&&current===sequence;
    function update() {
      const usable=ready()&&active();
      if(!usable) confirm.checked=false;
      confirm.disabled=!usable||busy;
      approval.disabled=!usable||!confirm.checked||busy;
    }
    for(const event of ['load','loadeddata','canplay']) output.addEventListener(event,update);
    for(const event of ['error','emptied','abort']) output.addEventListener(event,()=>{
      confirm.checked=false;update();
    });
    confirm.addEventListener('change',update);
    approval.onclick=async()=>{
      if(busy||!active()||!ready()||!confirm.checked){update();return;}
      busy=true;update();
      try {await mutate({action:'approve',id:job.id,stage:'output_review'},epoch);}
      finally {busy=false;update();}
    };
    node.append(label);
    update();
    return approval;
  }
  function article(title,body) {
    const node=el('article');node.className='card';
    node.append(el('h3',title),el('p',body));
    return node;
  }
  function reviewButtons(node,target,id) {
    const actions=el('div');actions.className='actions';
    for (const approve of [true,false]) {
      actions.append(btn(approve?'Approve for publication':'Reject',{action:'moderate_community',target,id,approve}));
    }
    node.append(actions);
  }
  function renderCommunity({posts,comments,reports}) {
    const queue=byId('publicQueue');queue.replaceChildren();
    if (!posts.length && !comments.length && !reports.length) queue.append(el('p','No community items awaiting review.'));
    for (const post of posts) {
      const node=article('Publication request',post.prompt);
      const preview=media(post.url,post.kind!=='image','Submission for publication');
      if (preview) node.append(preview);
      reviewButtons(node,'post',post.id);queue.append(node);
    }
    for (const comment of comments) {
      const node=article('Comment for review',comment.body);
      node.append(el('small','Creation '+comment.job_id));
      reviewButtons(node,'comment',comment.id);queue.append(node);
    }
    for (const report of reports) {
      const node=article('Reported creation',report.reason);
      node.append(el('small','Creation '+report.job_id+' · Reporter '+report.user_id));
      node.append(btn('Remove post from discovery',{action:'moderate_community',target:'post',id:report.job_id,approve:false}));
      queue.append(node);
    }
  }
  function renderLimits() {
    const field=byId('setting').value;
    const setting=settings[field];
    byId('limitLabel').textContent=setting.dollars?'New limit in USD':'New job limit';
    const input=byId('value');input.min=0;input.max=setting.max;input.step=setting.dollars?'0.000001':'1';
    input.value=config?.[field] == null ? '' : config[field]/(setting.dollars?1000000:1);
  }
  for (const [field,setting] of Object.entries(settings)) {
    const option=el('option',setting.label);option.value=field;byId('setting').append(option);
  }
  byId('setting').onchange=renderLimits;
  byId('limits').onsubmit=async event => {
    event.preventDefault();
    const field=byId('setting').value,setting=settings[field];
    const value=Math.round(byId('value').valueAsNumber*(setting.dollars?1000000:1));
    if (!Number.isSafeInteger(value) || value<0 || !byId('limits').reportValidity()) return;
    const submit=byId('limits').querySelector('button');submit.disabled=true;
    try {await mutate({action:'limits',setting:field,value},authEpoch);} finally {submit.disabled=false;}
  };
  async function refresh(cursor=null,epoch=authEpoch) {
    if (!sameSession(epoch)) return;
    const current=++sequence;
    try {
      const result=await call(cursor?{action:'admin',queue_cursor:cursor}:{action:'admin'},epoch);
      if (current!==sequence||!sameSession(epoch)) return;
      queueCursor=cursor;
      config=result.config;
      const {totals,jobs}=result;
      const models=byId('models');models.replaceChildren();
      for(const model of result.models){
        const form=el('form');form.className='actions';
        const label=el('label',model.kind+' credits '),count=el('input');
        count.type='number';count.min='1';count.max='10000';count.required=true;count.value=model.credits;label.append(count);
        const enabled=el('input');enabled.type='checkbox';enabled.checked=model.enabled;
        const active=el('label','Available ');active.append(enabled);
        const save=el('button','Save');form.append(label,active,save);
        form.onsubmit=async event=>{event.preventDefault();save.disabled=true;try{await mutate({action:'model',kind:model.kind,credits:count.valueAsNumber,enabled:enabled.checked},epoch);}finally{save.disabled=false;}};
        models.append(form);
      }
      renderedEpoch=epoch;byId('panel').hidden=false;
      byId('message').textContent=config.enabled?'Pilot enabled':'Paid generation paused';
      const metrics=byId('metrics');metrics.replaceChildren();
      for (const [label,value] of Object.entries({
        'Today · maximum exposure':money(totals.day_micro)+' / '+money(config.daily_limit),
        'Month · maximum exposure':money(totals.month_micro)+' / '+money(config.monthly_limit),
        'Lifetime · maximum exposure':money(totals.lifetime_micro)+' / $25',
        'Reconciled provider charges':totals.billed_micro==null?'No provider billing events':money(totals.billed_micro),
        'Requests awaiting billing records':totals.unreconciled,
        'Image / video requests':totals.images+' / '+totals.videos,
        'Failed / uncertain':totals.failed+' / '+totals.uncertain,
        'Provider prepaid balance':config.balance_micro==null?'Unverified':money(config.balance_micro)+' · '+new Date(config.balance_checked_at).toLocaleString(),
        'Revenue':'Live billing closed'
      })) metrics.append(el('dt',label),el('dd',value));
      renderLimits();
      const queue=byId('queue');queue.replaceChildren();
      if (!jobs.length) queue.append(el('p','No creations awaiting review.'));
      for (const job of jobs) {
        const node=article(job.state,job.prompt);
        if (job.reference_url) {
          const source=media(job.reference_url,false,'Original animation reference to review');
          if (source) node.append(el('p','Animation reference'),source);
        }
        const output=media(job.url,job.kind!=='image','Generated output for review');
        if (output) node.append(el('p','Generated output'),output);
        if (job.state!=='uncertain') {
          const actions=el('div');actions.className='actions';
          if (job.state!=='output_review') {
            actions.append(btn('Approve',{action:'approve',id:job.id,stage:job.state}));
          } else if(job.release_ready===true&&output) {
            node.append(el('p','Load the image or play the video, review the entire output, then confirm below.'));
            actions.append(reviewedOutput(node,output,job,epoch,current));
          } else {
            node.append(el('p','Output approval is locked until the provider receipt, bill and private media record reconcile and the preview is available.'));
          }
          actions.append(btn('Reject and refund',{action:'reject',id:job.id,stage:job.state}));
          node.append(actions);
        }
        queue.append(node);
      }
      if (cursor||result.next_cursor) {
        const pages=el('div');pages.className='actions';
        if (cursor) {
          const first=el('button','Back to oldest jobs');first.type='button';
          first.onclick=()=>{first.disabled=true;return refresh(null,epoch);};pages.append(first);
        }
        if (result.next_cursor) {
          const next=el('button','Next 30 jobs');next.type='button';
          next.onclick=()=>{next.disabled=true;return refresh(result.next_cursor,epoch);};pages.append(next);
        }
        queue.append(pages);
      }
      byId('publicQueue').textContent='Loading community review…';
      try {
        const community=await call({action:'community_queue'},epoch);
        if (current===sequence&&sameSession(epoch)) renderCommunity(community);
      } catch { if (current===sequence&&sameSession(epoch)) byId('publicQueue').textContent='Community review is unavailable.'; }
    } catch (error) {
      if (current!==sequence||!sameSession(epoch)) return;
      clearPanel();byId('message').textContent=error.message;
    }
  }
  async function mutate(body,epoch) {
    if (!sameSession(epoch)||renderedEpoch!==epoch) return;
    try {
      await call(body,epoch);
      if (sameSession(epoch)) await refresh(queueCursor,epoch);
    } catch (error) {
      if (sameSession(epoch)) byId('message').textContent=error.message;
    }
  }
  byId('pause').onclick=()=>mutate({action:'pause'},authEpoch);
  byId('refresh').onclick=()=>refresh();
  // Stay synchronous inside the SDK auth callback. On a changed session,
  // erase sensitive content immediately; defer new requests outside it.
  client.auth.onAuthStateChange((event,next) => {
    const id=next?.user?.id,token=next?.access_token;
    const valid=event!=='SIGNED_OUT'&&typeof id==='string'&&id&&typeof token==='string'&&token;
    if (valid&&session?.id===id&&session.token===token) return;
    const epoch=++authEpoch;
    ++sequence;
    session=valid?{id,token}:null;
    clearPanel();
    byId('message').textContent=session?'Checking admin access…':'Sign in with a moderator account.';
    if (session) setTimeout(()=>{if(sameSession(epoch)) void refresh(null,epoch);},0);
  });
})();
