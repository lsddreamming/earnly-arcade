// Read-only reconciliation aid for the current Studio schema. It neither
// opens offers nor records financial entries. The SSV event timestamp is not
// persisted, so bound it with the same inclusive ticket interval enforced by
// studio_ad_complete rather than using the receipt's arrival time.
const sql = `
with bounds as (
  select $1::text as unit, $2::timestamptz as starts, $3::timestamptz as ends
), pairs as (
  select t.unit,
    (t.transaction_id is not null and r.event_id is not null
      and t.user_id is not null and t.user_id is not distinct from r.user_id
      and t.credits is not distinct from r.credits) as matched,
    t.created_at - interval '1 minute' as earliest,
    t.created_at + interval '30 minutes' as latest
  from (select transaction_id, user_id, credits, unit, created_at
        from public.studio_ad_tickets where transaction_id is not null) t
  full join (select event_id, user_id, credits
             from public.studio_receipts where source = 'admob') r
    on t.transaction_id = r.event_id
), classified as (
  select
    matched and p.unit = b.unit and earliest >= b.starts and latest < b.ends as inside,
    matched and p.unit = b.unit and earliest < b.ends and latest >= b.starts
      and not (earliest >= b.starts and latest < b.ends) as boundary,
    not matched and (p.unit = b.unit or p.unit is null) as unresolved
  from pairs p cross join bounds b
), counts as (
  select count(*) filter (where inside) as definite,
    count(*) filter (where boundary) as uncertain,
    count(*) filter (where unresolved) as unmatched
  from classified
)
select definite::text as definite_completion_candidates,
  uncertain::text as boundary_completion_candidates,
  unmatched::text as all_time_unresolved_evidence,
  (uncertain = 0 and unmatched = 0) as cohort_unambiguous
from counts`;

function utcInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))
    throw Error('Use explicit canonical UTC report bounds');
  const time = Date.parse(value);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== value)
    throw Error('Invalid UTC report bound');
  return time;
}

// Supply the independently verified dedicated unit and UTC instants matching
// the reporting interval; never interpolate them into SQL. The caller uses
// an authorized server-side read-only session, not a browser/public RPC.
export function studioAdEvidenceQuery({unit, start, end}) {
  if (typeof unit !== 'string' ||
      !/^ca-app-pub-8864401806510610\/\d{10}$/.test(unit) ||
      ['8249888009','1831908609'].includes(unit.split('/')[1]))
    throw Error('Expected a dedicated Studio ad unit');
  const starts = utcInstant(start), ends = utcInstant(end);
  if (starts >= ends || ends - starts > 32 * 86400000)
    throw Error('Expected a positive reporting window of at most 32 days');
  return {sql, params:[unit,start,end]};
}
