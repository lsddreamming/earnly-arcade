// Opt-in browser rehearsal only. Anyone with local access can edit these
// bytes. Validation catches bad saves but cannot prove who earned progress.
export const LOCAL_CAREER_KEY = 'earnly-street-racing:early-access:local-career:v1';

function blocked(status) {
  return Object.freeze({status, raw:null, check:() => status, save:() => status});
}

function writeFailure(error) {
  // Avoid surfacing messages or coercing arbitrary thrown values to strings.
  try {
    const name = error?.name;
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') return 'quota';
  } catch { /* An inaccessible error still means the write failed. */ }
  return 'write-error';
}

// status and raw describe the initial read. Each save returns its own status.
// validate must explicitly accept a string using the career core's rules.
export function openLocalCareerStorage(flags, validate, host = globalThis) {
  for (const name of ['career','save']) {
    const values = flags?.getAll?.(name);
    if (values?.length !== 1 || values[0] !== '1') return blocked('disabled');
  }
  if (typeof validate !== 'function') return blocked('unavailable');

  let storage;
  try {
    storage = host?.localStorage;
    if (typeof storage?.getItem !== 'function' || typeof storage.setItem !== 'function')
      return blocked('unavailable');
  } catch { return blocked('unavailable'); }

  function valid(raw) {
    try { return typeof raw === 'string' && validate(raw) === true; }
    catch { return false; }
  }

  const read = () => storage.getItem(LOCAL_CAREER_KEY);
  let previous;
  try { previous = read(); }
  catch { return blocked('read-error'); }
  // Only null denotes a missing key. Preserve even a damaged empty string.
  if (previous !== null && !valid(previous)) return blocked('invalid');

  // Stop writing until reload after any storage failure or stale snapshot.
  // Comparing before and checking after catches observed changes, including
  // same-page edits. localStorage has no atomic cross-tab compare-and-set.
  let failure = null;
  function halt(status) {
    failure = status;
    return status;
  }
  // Read-only preflight for a pending local purchase. A later save must
  // check again because another window can still change the test key.
  function check() {
    if (failure) return failure;
    try {
      if (read() !== previous) return halt('conflict');
    } catch { return halt('read-error'); }
    return 'current';
  }
  function save(raw) {
    if (failure) return failure;
    if (!valid(raw)) return 'invalid-save';
    const status = check();
    if (status !== 'current') return status;
    if (raw === previous) return 'unchanged';
    try { storage.setItem(LOCAL_CAREER_KEY,raw); }
    catch (error) { return halt(writeFailure(error)); }
    try {
      const stored = read();
      if (stored !== raw) return halt(stored === previous ? 'write-error' : 'conflict');
    } catch { return halt('read-error'); }
    previous = raw;
    return 'saved';
  }
  return Object.freeze({status:previous === null ? 'empty' : 'loaded', raw:previous, check, save});
}
