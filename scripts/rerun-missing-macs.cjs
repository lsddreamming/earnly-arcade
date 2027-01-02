'use strict';
// GitHub sometimes has no free Mac and gives up on a job before it starts.
// Nothing was tested, so run it again. A job that really failed is left alone.

const MISSING = /not acquired by Runner/i;
// These only repeat the results of the other jobs.
const isResult = job => job.name.startsWith('smoke (');

// jobs: [{id, name, conclusion}], notes: {job id: [messages]}
function shouldRerun(jobs, notes, attempt) {
  const bad = jobs.filter(job => !['success', 'skipped', 'neutral'].includes(job.conclusion) && !isResult(job));
  return attempt < 4 && bad.length > 0 && bad.every(job => (notes[job.id] || []).some(text => MISSING.test(text)));
}

module.exports = { shouldRerun };

if (require.main === module) {
  const { REPO, RUN_ID, ATTEMPT } = process.env;
  const gh = (...args) => require('child_process').execFileSync('gh', ['api', ...args], { encoding: 'utf8' });
  const { jobs } = JSON.parse(gh(`repos/${REPO}/actions/runs/${RUN_ID}/jobs?filter=latest&per_page=100`));
  const notes = {};
  for (const job of jobs) if (job.conclusion === 'cancelled' || job.conclusion === 'failure')
    notes[job.id] = JSON.parse(gh(`repos/${REPO}/check-runs/${job.id}/annotations`)).map(note => note.message);
  if (shouldRerun(jobs, notes, Number(ATTEMPT))) {
    gh('-X', 'POST', `repos/${REPO}/actions/runs/${RUN_ID}/rerun-failed-jobs`);
    console.log('GitHub had no Mac for this run. Started the missing jobs again.');
  } else console.log('Nothing to start again.');
}
