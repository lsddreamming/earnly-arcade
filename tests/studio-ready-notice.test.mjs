import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createStudioReadyWatcher, STUDIO_NOTICE_KEY} from '../studio-ready-notice.js';

const jobId = '10000000-0000-4000-8000-000000000001';
function fixture() {
  let value = null;
  let user = {id:'owner'};
  let time = 1;
  let state = 'pending';
  let statusRequests = 0;
  let notices = 0;
  const storage = {
    setItem: (_key, input) => { value = input; },
    getItem: () => value,
    removeItem: () => { value = null; }
  };
  storage.setItem(STUDIO_NOTICE_KEY, JSON.stringify({userId:user.id, jobId, expires:time+86400000}));
  const watcher = createStudioReadyWatcher({
    storage, getUser: async () => user, now: () => time,
    getStatus: async id => {
      assert.equal(id, jobId);
      statusRequests += 1;
      return typeof state === 'function' ? state() : state;
    },
    onReady: id => {
      assert.equal(id, jobId);
      notices += 1;
    }
  });
  return {watcher, storage, switchUser: next => { user = next; watcher.accountChanged(); },
    setTime: next => { time = next; }, setState: next => { state = next; },
    requestCount: () => statusRequests, noticeCount: () => notices};
}

test('only observes completion once, after a pending state or transient error', async () => {
  const f = fixture();
  await f.watcher.poll();
  f.setState(() => { throw Error('Network offline'); });
  await f.watcher.poll();
  assert.equal(f.noticeCount(), 0);
  assert.ok(f.storage.getItem(STUDIO_NOTICE_KEY));
  f.setState('ready');
  await f.watcher.poll();
  await f.watcher.poll();
  assert.equal(f.noticeCount(), 1);
  assert.equal(f.requestCount(), 3);
  assert.equal(f.storage.getItem(STUDIO_NOTICE_KEY), null);
});

test('another account and anonymous sessions cannot poll the stored creation', async () => {
  const f = fixture();
  f.switchUser({id:'another-user'});
  await f.watcher.poll();
  f.switchUser({id:'owner', is_anonymous:true});
  await f.watcher.poll();
  assert.equal(f.requestCount(), 0);
  assert.equal(f.noticeCount(), 0);
});

test('account change during a status response prevents notification', async () => {
  const f = fixture();
  f.setState(() => {
    f.switchUser({id:'another-user'});
    return 'ready';
  });
  await f.watcher.poll();
  assert.equal(f.requestCount(), 1);
  assert.equal(f.noticeCount(), 0);
  assert.ok(f.storage.getItem(STUDIO_NOTICE_KEY));
});

test('expired and failed watches stop without notifying', async () => {
  const expired = fixture();
  expired.setTime(100000000);
  await expired.watcher.poll();
  assert.equal(expired.requestCount(), 0);
  assert.equal(expired.storage.getItem(STUDIO_NOTICE_KEY), null);
  const failed = fixture();
  failed.setState('failed');
  await failed.watcher.poll();
  assert.equal(failed.noticeCount(), 0);
  assert.equal(failed.storage.getItem(STUDIO_NOTICE_KEY), null);
});
