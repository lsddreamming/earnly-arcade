-- Big Fish Energy 3D: coins and world rankings. Every payout is decided here.
-- The browser reports what happened; the server times each run, limits what it can be worth
-- and pays each reward once. The older game's tables and functions stay for installed apps.
CREATE TABLE public.big_fish_3d_runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 mode text NOT NULL CHECK(mode IN ('story','endless','daily')),
 level integer NOT NULL CHECK(level BETWEEN 0 AND 100000),
 created_at timestamptz NOT NULL DEFAULT now(),
 score integer NOT NULL DEFAULT 0, earned integer NOT NULL DEFAULT 0,
 finished boolean NOT NULL DEFAULT false, receipt jsonb
);
CREATE INDEX big_fish_3d_runs_owner_time ON public.big_fish_3d_runs(user_id,created_at);
CREATE TABLE public.big_fish_3d_clears (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 level integer NOT NULL CHECK(level BETWEEN 1 AND 100),
 paid integer NOT NULL DEFAULT 0, cleared_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,level)
);
CREATE TABLE public.big_fish_3d_days (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 day integer NOT NULL, paid integer NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,day)
);
ALTER TABLE public.big_fish_3d_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.big_fish_3d_clears ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.big_fish_3d_days ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.big_fish_3d_runs,public.big_fish_3d_clears,public.big_fish_3d_days FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.big_fish_3d_runs,public.big_fish_3d_clears,public.big_fish_3d_days TO service_role;

-- Keep the existing leaderboard allowlist and add the two new boards.
DO $$
DECLARE rule text;
BEGIN
  SELECT pg_get_expr(conbin, conrelid) INTO STRICT rule
  FROM pg_constraint
  WHERE conrelid='public.leaderboard_scores'::regclass
    AND conname='leaderboard_scores_game_check';
  IF position('bigFishDaily' in rule)=0 THEN
    ALTER TABLE public.leaderboard_scores DROP CONSTRAINT leaderboard_scores_game_check;
    EXECUTE format('ALTER TABLE public.leaderboard_scores ADD CONSTRAINT leaderboard_scores_game_check CHECK ((%s) OR game IN (%L,%L))', rule, 'bigFishDaily', 'bigFishEndless');
  END IF;
END $$;

-- Days since 1970 on the US Central calendar, the same clock the daily boards use.
CREATE FUNCTION public.big_fish_3d_today() RETURNS integer
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT ((now() AT TIME ZONE 'America/Chicago')::date - date '1970-01-01')::integer;
$$;

CREATE FUNCTION public.big_fish_3d_start(p_user_id uuid,p_mode text,p_level integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.big_fish_3d_runs; n integer;
BEGIN
 IF p_user_id IS NULL OR p_mode IS NULL OR p_mode NOT IN ('story','endless','daily') THEN RAISE EXCEPTION 'INVALID_RUN'; END IF;
 IF p_mode='story' AND (p_level IS NULL OR p_level NOT BETWEEN 1 AND 100) THEN RAISE EXCEPTION 'INVALID_RUN'; END IF;
 INSERT INTO public.coin_wallets(user_id) VALUES(p_user_id) ON CONFLICT DO NOTHING;
 PERFORM 1 FROM public.coin_wallets WHERE user_id=p_user_id FOR UPDATE;
 -- Levels are short and retries are normal, so this only stops automated hammering.
 IF (SELECT count(*) FROM public.big_fish_3d_runs WHERE user_id=p_user_id AND created_at>now()-interval '1 hour')>=200 THEN RAISE EXCEPTION 'ROUND_LIMIT'; END IF;
 -- One paying run at a time.
 UPDATE public.big_fish_3d_runs SET finished=true WHERE user_id=p_user_id AND NOT finished;
 n:=CASE p_mode WHEN 'story' THEN p_level WHEN 'daily' THEN public.big_fish_3d_today() ELSE 0 END;
 INSERT INTO public.big_fish_3d_runs(user_id,mode,level) VALUES(p_user_id,p_mode,n) RETURNING * INTO r;
 RETURN jsonb_build_object('id',r.id,'mode',r.mode,'level',r.level);
END $$;

-- One-time prizes can be bigger than the ledger's 100-per-entry limit, so they go in as a few entries.
CREATE FUNCTION public.big_fish_3d_prize(p_user_id uuid,p_event text,p_label text,p_level integer,p_amount integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE remaining integer:=p_amount; part integer:=0;
BEGIN
 WHILE remaining>0 LOOP
  part:=part+1;
  PERFORM * FROM public.apply_coin_ledger_event(p_user_id,'big-fish-3d-level:'||p_event||':'||part,'game',p_label,'bigFishEnergy',p_level,part,least(100,remaining));
  remaining:=remaining-100;
 END LOOP;
END $$;

-- p_min_seconds and p_tier come from the server's own copy of the level rules, never the browser.
CREATE FUNCTION public.big_fish_3d_finish(p_user_id uuid,p_id uuid,p_score integer,p_all_stars boolean,p_min_seconds double precision,p_tier integer,p_final boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.big_fish_3d_runs; w public.coin_wallets; worth integer:=0; already integer:=0; amount integer:=0; spent integer; cleared integer; bonus integer:=0;
 board text; best bigint; place integer; named boolean; v_receipt jsonb;
BEGIN
 IF p_score IS NULL OR p_score NOT BETWEEN 0 AND 1000000 OR p_all_stars IS NULL OR p_min_seconds IS NULL OR NOT(p_min_seconds>=0 AND p_min_seconds<1e9)
  OR p_tier IS NULL OR p_tier NOT BETWEEN 0 AND 3 OR p_final IS NULL THEN RAISE EXCEPTION 'INVALID_RUN'; END IF;
 SELECT * INTO w FROM public.coin_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'WALLET_UNAVAILABLE'; END IF;
 SELECT * INTO r FROM public.big_fish_3d_runs WHERE id=p_id AND user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ROUND_NOT_FOUND'; END IF;
 -- A retried request gets the same answer and never pays twice.
 IF r.receipt IS NOT NULL AND (r.finished OR p_score<=r.score) THEN
  IF p_final THEN UPDATE public.big_fish_3d_runs SET finished=true WHERE id=r.id; END IF;
  RETURN r.receipt||jsonb_build_object('duplicate',true,'amount',0);
 END IF;
 IF r.created_at<now()-interval '24 hours' THEN RAISE EXCEPTION 'ROUND_EXPIRED'; END IF;
 IF p_min_seconds>extract(epoch FROM now()-r.created_at)+3 THEN RAISE EXCEPTION 'ROUND_TOO_FAST'; END IF;

 -- What this run is worth in total, and how much of that was already paid.
 IF r.mode='story' THEN
  -- First clear: 10 coins. Bosses pay more each ocean: 20, 40, up to 200 for the Kraken. Three stars: 5 more.
  worth:=CASE WHEN r.level%10=0 THEN r.level*2 ELSE 10 END+CASE WHEN p_all_stars THEN 5 ELSE 0 END;
  INSERT INTO public.big_fish_3d_clears(user_id,level) VALUES(p_user_id,r.level) ON CONFLICT DO NOTHING;
  SELECT paid INTO already FROM public.big_fish_3d_clears WHERE user_id=p_user_id AND level=r.level;
 ELSIF r.mode='daily' THEN
  -- Bronze 10, silver 20, gold 30. A better medal tops up the same day's pay.
  worth:=p_tier*10;
  INSERT INTO public.big_fish_3d_days(user_id,day) VALUES(p_user_id,r.level) ON CONFLICT DO NOTHING;
  SELECT paid INTO already FROM public.big_fish_3d_days WHERE user_id=p_user_id AND day=r.level;
 ELSE
  -- Endless: 2 coins a wave, up to 60 a run.
  worth:=least(60,p_score*2); already:=r.earned;
 END IF;
 IF r.mode='story' THEN
  -- Each level pays once ever, so the daily cap does not apply to the 100 levels.
  amount:=greatest(0,worth-already);
  IF amount>0 THEN
   PERFORM public.big_fish_3d_prize(p_user_id,r.level||':'||already,'Big Fish Energy level '||r.level,r.level,amount);
   UPDATE public.big_fish_3d_clears SET paid=paid+amount WHERE user_id=p_user_id AND level=r.level;
  END IF;
  -- The big one: every level beaten on this account. The fixed event name means it can only ever pay once.
  SELECT count(*)::integer INTO cleared FROM public.big_fish_3d_clears WHERE user_id=p_user_id;
  IF cleared=100 AND NOT EXISTS(SELECT 1 FROM public.coin_ledger l WHERE l.user_id=p_user_id AND l.client_event_id='big-fish-3d-level:whole-game:1') THEN
   bonus:=2500;PERFORM public.big_fish_3d_prize(p_user_id,'whole-game','Beat all of Big Fish Energy',100,bonus);amount:=amount+bonus;
  END IF;
 ELSE
  -- Replayable modes keep the 100 coin daily cap the first Big Fish Energy used, shared between both versions.
  SELECT coalesce(sum(l.amount),0)::integer INTO spent FROM public.coin_ledger l WHERE l.user_id=p_user_id AND l.game='bigFishEnergy' AND l.source_type='game' AND l.client_event_id NOT LIKE 'big-fish-3d-level:%' AND l.created_at>=(date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC');
  amount:=greatest(0,least(worth-already,100-spent));
  IF amount>0 THEN
   PERFORM * FROM public.apply_coin_ledger_event(p_user_id,'big-fish-3d:'||r.id||':'||p_score,'game',
    CASE r.mode WHEN 'daily' THEN 'Big Fish Energy daily medal' ELSE 'Big Fish Energy Endless' END,'bigFishEnergy',p_score,r.level,amount);
   IF r.mode='daily' THEN UPDATE public.big_fish_3d_days SET paid=paid+amount WHERE user_id=p_user_id AND day=r.level; END IF;
  END IF;
 END IF;

 -- World rankings: daily points (today only) and most Endless waves cleared.
 SELECT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=p_user_id AND p.username IS NOT NULL) INTO named;
 board:=CASE WHEN r.mode='daily' AND r.level=public.big_fish_3d_today() THEN 'bigFishDaily' WHEN r.mode='endless' THEN 'bigFishEndless' END;
 IF board IS NOT NULL AND p_score>0 AND named AND NOT EXISTS(SELECT 1 FROM public.leaderboard_bans b WHERE b.user_id=p_user_id) THEN
  INSERT INTO public.leaderboard_scores AS s(user_id,game,score,verified,achieved_at,updated_at) VALUES(p_user_id,board,p_score,false,now(),now())
  ON CONFLICT(user_id,game) DO UPDATE SET score=excluded.score,verified=false,achieved_at=now(),updated_at=now()
  WHERE excluded.score>s.score OR (board='bigFishDaily' AND (s.achieved_at AT TIME ZONE 'America/Chicago')::date<(now() AT TIME ZONE 'America/Chicago')::date);
  SELECT s.score INTO best FROM public.leaderboard_scores s WHERE s.user_id=p_user_id AND s.game=board;
  SELECT 1+count(*)::integer INTO place FROM public.leaderboard_scores s WHERE s.game=board AND s.score>best
   AND NOT EXISTS(SELECT 1 FROM public.leaderboard_bans b WHERE b.user_id=s.user_id)
   AND (board<>'bigFishDaily' OR (s.achieved_at AT TIME ZONE 'America/Chicago')::date=(now() AT TIME ZONE 'America/Chicago')::date);
 END IF;

 SELECT * INTO w FROM public.coin_wallets WHERE user_id=p_user_id;
 v_receipt:=jsonb_build_object('ok',true,'mode',r.mode,'level',r.level,'score',p_score,'amount',amount,'earned',r.earned+amount,
  'capped',worth-already>amount,'bonus',bonus,'cleared',cleared,'rank',place,'needsUsername',board IS NOT NULL AND NOT named,
  'wallet',jsonb_build_object('balance',w.balance::text,'lifetime_earned',w.lifetime_earned::text));
 UPDATE public.big_fish_3d_runs SET score=p_score,earned=earned+amount,finished=(p_final OR r.mode<>'endless'),receipt=v_receipt WHERE id=r.id;
 RETURN v_receipt;
END $$;
-- Which levels are already on this account, so the map can show where coins are left.
CREATE FUNCTION public.big_fish_3d_progress(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('levels',coalesce(jsonb_agg(c.level ORDER BY c.level),'[]'::jsonb)) FROM public.big_fish_3d_clears c WHERE c.user_id=p_user_id;
$$;
REVOKE ALL ON FUNCTION public.big_fish_3d_today(),public.big_fish_3d_progress(uuid),public.big_fish_3d_prize(uuid,text,text,integer,integer),public.big_fish_3d_start(uuid,text,integer),public.big_fish_3d_finish(uuid,uuid,integer,boolean,double precision,integer,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.big_fish_3d_progress(uuid),public.big_fish_3d_start(uuid,text,integer),public.big_fish_3d_finish(uuid,uuid,integer,boolean,double precision,integer,boolean) TO service_role;
