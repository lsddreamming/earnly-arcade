export const STUDIO_NOTICE_KEY = 'earnlyStudioWatchedCreation';
const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createStudioReadyWatcher({storage, getUser, getStatus, onReady, canNotify = () => true, now = Date.now}) {
  let polling = false;
  let accountRevision = 0;

  return {
    accountChanged() { accountRevision += 1; },

    async poll() {
      if (polling) return;
      polling = true;
      try {
        const saved = storage.getItem(STUDIO_NOTICE_KEY);
        if (!saved) return;
        let item;
        try { item = JSON.parse(saved); }
        catch { storage.removeItem(STUDIO_NOTICE_KEY); return; }
        if (!item || !JOB_ID.test(item.jobId) || !Number.isFinite(item.expires) || item.expires <= now()) {
          storage.removeItem(STUDIO_NOTICE_KEY);
          return;
        }

        const revision = accountRevision;
        const user = await getUser();
        if (revision !== accountRevision || storage.getItem(STUDIO_NOTICE_KEY) !== saved) return;
        if (!user || user.id !== item.userId || user.is_anonymous) return;

        const state = await getStatus(item.jobId);
        const current = await getUser();
        if (revision !== accountRevision || current?.id !== user.id ||
            current.is_anonymous || storage.getItem(STUDIO_NOTICE_KEY) !== saved || item.expires <= now()) return;
        if (state === 'ready' && !canNotify()) return;
        if (state === 'ready' || state === 'failed' || state === 'missing') {
          storage.removeItem(STUDIO_NOTICE_KEY);
        }
        if (state === 'ready') onReady(item.jobId);
      } catch {
        // A transient outage should leave the pending creation available to check again.
      } finally {
        polling = false;
      }
    }
  };
}

// Only arcade pages reached from an opted-in creation import this module.
export function mountStudioReadyNotice() {
  const storage = window.sessionStorage;
  let dismiss = () => {};
  const visible = () => !document.hidden && !document.fullscreenElement;
  const watcher = createStudioReadyWatcher({
    storage,
    canNotify: visible,
    getUser: () => window.EarnlyCloud?.user(),
    async getStatus(id) {
      const {data, error} = await window.EarnlyCloud.client.functions.invoke('earnly-studio', {
        body:{action:'job_status', id}
      });
      if (error || data?.error) throw new Error('Studio status unavailable');
      return data?.state;
    },
    onReady(jobId) {
      const notice = document.createElement('aside');
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'position:fixed;z-index:100;top:calc(env(safe-area-inset-top, 0px) + .75rem);right:.75rem;max-width:calc(100vw - 1.5rem);background:#141321;color:#fff;border:1px solid #afa0e5;border-radius:.75rem;padding:.65rem .85rem;box-shadow:0 4px 18px #0006;font:600 .875rem system-ui';
      const link = document.createElement('a');
      link.textContent = 'Open creation';
      link.href = new URL('earnly-studio.html#library/' + jobId, location.href).href;
      link.style.color = '#e0d6ff';
      notice.append('Your Studio creation is ready. ', link);
      document.body.append(notice);
      const timer = window.setTimeout(() => notice.remove(), 9000);
      dismiss = () => { window.clearTimeout(timer); notice.remove(); };
    }
  });

  const onAuth = event => {
    watcher.accountChanged();
    if (['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event.detail?.event)) dismiss();
    void poll();
  };
  async function poll() {
    if (visible()) await watcher.poll();
    if (storage.getItem(STUDIO_NOTICE_KEY)) return;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', poll);
    document.removeEventListener('fullscreenchange', poll);
  }
  const timer = window.setInterval(poll, 30000);
  window.addEventListener('earnly-cloud-auth-change', onAuth);
  document.addEventListener('visibilitychange', poll);
  document.addEventListener('fullscreenchange', poll);
  void poll();
}
