"""Exercise financial locking across real PostgreSQL sessions in the isolated CI database."""
import concurrent.futures
import os
import pathlib
import subprocess
import uuid

if os.environ.get("PGHOST") != "127.0.0.1" or os.environ.get("PGDATABASE") != "studio_contract_test":
    raise SystemExit("An isolated local studio_contract_test database is required.")

def sql(statement, check=True):
    return subprocess.run(["psql", "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", statement],
                          capture_output=True, text=True, check=check)

def load(path):
    subprocess.run(["psql", "-Xq", "-v", "ON_ERROR_STOP=1", "-f", str(path)], check=True)

load("tests/commerce-fixture.sql")
sql("create role service_role bypassrls; create schema storage; create table storage.buckets(id text primary key, name text, public boolean,file_size_limit bigint,allowed_mime_types text[])")
for migration in sorted(pathlib.Path("supabase/migrations").glob("*earnly_studio*.sql")):
    load(migration)
# Only one of these sessions can claim the last 70% of a settled test dollar.
sql("update studio_reinvestment_control set enabled=true")
def record_ad_funding(revision, amount):
    sql(f"select studio_record_finance('admob-studio','payout',{revision},'ads','settled',{amount})")

record_ad_funding(1, 1000000)
def reserve_revenue(request):
    return sql(f"select studio_reserve_reinvestment('{request}',700000)", check=False)

with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    attempts = list(pool.map(reserve_revenue, [uuid.uuid4() for _ in range(8)]))
assert sum(result.returncode == 0 for result in attempts) == 1
assert all(result.returncode == 0 or "STUDIO_REINVESTMENT_LIMIT" in result.stderr for result in attempts)

# All funding paths share the last 700,000 micro-dollars after the first hold.
record_ad_funding(2, 2000000)

def reserve_by_path(kind, request):
    if kind == "general":
        return reserve_revenue(request)
    return sql(f"select studio_reserve_ad_funding('{request}','{kind}',700000)", check=False)

kinds = ["general", "image", "video", "general", "image", "video", "general", "video"]
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    mixed = list(pool.map(reserve_by_path, kinds, [uuid.uuid4() for _ in kinds]))
assert sum(result.returncode == 0 and result.stdout.strip() == "t" for result in mixed) == 1
assert all(result.returncode == 0 or "_LIMIT" in result.stderr for result in mixed)

# Two funding paths racing with the same request get one hold and one conflict.
record_ad_funding(3, 3000000)
shared = uuid.uuid4()
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    same_request = list(pool.map(reserve_by_path, ["general", "video"], [shared, shared]))
assert sum(result.returncode == 0 and result.stdout.strip() == "t" for result in same_request) == 1
assert sum("_CONFLICT" in result.stderr for result in same_request) == 1
assert sql(f"select count(*) from studio_reinvestment_holds where request_id='{shared}'").stdout.strip() == "1"
# Check the ad-funded winner explicitly, regardless of which thread won the race.
record_ad_funding(4, 4000000)
ad_request = uuid.uuid4()
assert reserve_by_path("image", ad_request).stdout.strip() == "t"
assert reserve_by_path("image", ad_request).stdout.strip() == "f"
replay = reserve_revenue(ad_request)
assert replay.returncode != 0 and "STUDIO_REINVESTMENT_CONFLICT" in replay.stderr
assert sql(f"select count(*) from studio_reinvestment_holds where request_id='{ad_request}'").stdout.strip() == "1"
print("PASS: Studio funding paths share the same budget and reject cross-path replays.")

uid = "00000000-0000-4000-8000-000000000001"
sql(f"insert into studio_accounts(user_id,pilot,credits) values('{uid}',true,100);update studio_control set enabled=true,quote_expires=now()+interval '1 day',daily_limit=60000,user_jobs=50,concurrent_jobs=8")

# Run through the normal reservation path and roll back the isolated fixture.
starter = "A potato superhero opens a violet portal in a mushroom forest. Tiny floating lanterns follow him through."
def route_case(kind, prompt):
    return f"select studio_reserve('{uid}',gen_random_uuid(),'{kind}','{prompt}','9:16');"

routing = sql("begin;" + route_case("image", "Fantasy style. " + starter)
              + route_case("image", starter + " Extra text.")
              + route_case("video", starter)
              + "select state from studio_jobs order by kind,prompt;"
              + "select credits from studio_accounts;"
              + "rollback;").stdout.splitlines()
assert routing[-4:] == ["review", "queued", "review", "88"], routing

repeat = sql("begin;" + route_case("image", "A toy moon")
             + "update studio_jobs set state='ready';"
             + route_case("image", "A toy moon")
             + "select count(*) from studio_jobs where state='queued';"
             + "rollback;").stdout.splitlines()
assert repeat[-1] == "1", repeat

def reserve(request):
    return sql(f"select studio_reserve('{uid}','{request}','video','A smiling potato','9:16')", check=False)

with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
    duplicate = list(pool.map(reserve, [uuid.uuid4()] * 12))
    assert all(job.returncode == 0 for job in duplicate)
    assert len({job.stdout for job in duplicate}) == 1
    competing = list(pool.map(reserve, [uuid.uuid4() for _ in range(18)]))
    assert sum(job.returncode == 0 for job in competing) == 1
    assert all(job.returncode == 0 or "STUDIO_LIMIT" in job.stderr for job in competing)
    sql("update studio_jobs set state='queued'")
    claims = list(pool.map(lambda _:sql("select id from studio_claim()").stdout.strip(), range(12)))
    assert len([job for job in claims if job]) == len(set(job for job in claims if job)) == 2
assert sql("select count(*),sum(reserved_usd_micro) from studio_jobs").stdout.strip() == "2|60000"
assert sql("select credits from studio_accounts").stdout.strip() == "80"
assert sql("select public from storage.buckets where id='studio-private'").stdout.strip() == "f"
print("PASS: concurrent duplicate submissions, competing budget reservations, two exclusive worker claims, private bucket, and consistent wallet totals.")

# Two already-reserved videos consume 60,000 micro-USD. Let a new video and a
# hosting reservation compete for the same last 30,000, in separate sessions.
sql("update studio_control set daily_limit=1000000")
expense = "select studio_reserve_owner_expense('hosting-a','hosting',910000)"
assert sql(expense).stdout.strip() == "t"
assert sql(expense).stdout.strip() == "f"
def race(kind):
    if kind == 'video':
        return reserve(uuid.uuid4())
    return sql("select studio_reserve_owner_expense('storage-a','storage',30000)", check=False)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(race, ['video','storage']))
assert sum(result.returncode == 0 for result in results) == 1
assert any("STUDIO_OWNER_BUDGET_LIMIT" in result.stderr for result in results)
print("PASS: generation and operating expenses share one concurrent owner subsidy limit.")
