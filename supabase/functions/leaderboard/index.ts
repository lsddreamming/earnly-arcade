
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const GAMES: Record<string, { label:string; lower?:boolean; min?:number; max:number }> = {
  snake:{label:"apples",max:1000000},
  blockDrop:{label:"lines",max:1000000},
  tapRush:{label:"hits",max:1000000},
  memory:{label:"moves",lower:true,max:1000000},
  dodger:{label:"seconds",max:1000000},
  brickBreaker:{label:"bricks",max:100000000},
  jungleHopper:{label:"vines",max:100000000},
  towerStack:{label:"floors",max:1000000},
  coinCatch:{label:"catches",max:100000000},
  colorMatch:{label:"matches",max:100000000},
  paddleRally:{label:"rallies",max:100000000},
  laneRunner:{label:"seconds",max:1000000},
  safeCracker:{label:"locks",max:100000000},
  blockGrid:{label:"points",max:1000000000},
  mergeRush:{label:"points",max:1000000000},
  perfectDrop:{label:"hits",max:100000000},
  spiralDrop:{label:"rows",max:100000000},
  shapeFit:{label:"correct",max:100000000},
  bounceRun:{label:"distance",max:1000000000},
  trafficEscape:{label:"cars",max:100000000},
  starDefender:{label:"points",max:1000000000},
  neonSlice:{label:"points",max:100000},
  neonMaze:{label:"cells",max:1000000},
  turboKart:{label:"points",max:6000},
  neonDrift:{label:"points",max:1000000},
  neonBreach:{label:"points",max:1000000000},
  meteorShield:{label:"meteors",max:100000000},
  wordBlitz:{label:"words",max:1000000},
  mazeSprint:{label:"mazes",max:1000000},
  bubbleChain:{label:"points",max:1000000000},
  spudSlopes:{label:"points",max:1000000},
  spudSlopesDaily:{label:"points",max:1000000},
  spudLaunch:{label:"points",max:250000},
  spudLaunchDaily:{label:"points",max:250000},
  // Rainline road times in hundredths of a second. The skater's top speed makes
  // anything under 50 seconds impossible, so faster claims are rejected.
  rainlineHeron:{label:"time",lower:true,min:5000,max:60000},
  rainlineKumo:{label:"time",lower:true,min:5000,max:60000},
  rainlineLantern:{label:"time",lower:true,min:5000,max:60000},
  rainlineFrostbite:{label:"time",lower:true,min:5000,max:60000},
  rainlineCanyon:{label:"time",lower:true,min:5000,max:60000},
  rainlineVolcano:{label:"time",lower:true,min:5000,max:60000},
  rainlineFree:{label:"meters",max:8900},
  neonGetaway:{label:"points",max:20000000},
  // Three laps in hundredths of a second. Nonstop top speed would still take about 2 minutes.
  taterTide:{label:"time",lower:true,min:11000,max:60000},
  // Best single fight. A strong win is several thousand points.
  boltBrawl:{label:"points",max:1000000},
  // Written only by the big-fish-energy function when it settles a timed run.
  bigFishDaily:{label:"points",max:1000000},
  bigFishEndless:{label:"waves",max:100000},
};

const SERVER_REWARD_GAMES = new Set([
  "snake","blockDrop","tapRush","memory","dodger","brickBreaker","jungleHopper","towerStack"
]);

// Daily boards only count scores set today (US Central, matching each game's daily course).
const DAILY_GAMES = new Set(["spudSlopesDaily","spudLaunchDaily","bigFishDaily"]);
const chicagoDay = (value: string | Date) => new Date(value).toLocaleDateString("en-CA", { timeZone:"America/Chicago" });
const isToday = (value: string) => chicagoDay(value) === chicagoDay(new Date());
const dayCutoff = () => new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function cleanGame(value: unknown) {
  const game = String(value || "").trim();
  return GAMES[game] ? game : "";
}

function cleanLimit(value: unknown) {
  return Math.max(1, Math.min(50, Math.floor(Number(value) || 25)));
}

function cleanScore(game: string, value: unknown) {
  const score = Math.floor(Number(value) || 0);
  const rule = GAMES[game];
  if (!rule || score < (rule.min || 1) || score > rule.max) return 0;
  return score;
}

function avatarEmoji(key: string) {
  const map: Record<string,string> = {
    gamepad:"🎮", rocket:"🚀", bolt:"⚡", fire:"🔥", alien:"👾", frog:"🐸",
    brain:"🧠", trophy:"🏆", gem:"💎", fox:"🦊", cat:"🐱", dog:"🐶",
    robot:"🤖", snake:"🐍", star:"⭐", crown:"👑"
  };
  return map[key] || map.gamepad;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error:"POST required" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!url || !serviceKey) return json({ error:"Server configuration unavailable" }, 500);

    const admin = createClient(url, serviceKey, {
      auth:{ persistSession:false, autoRefreshToken:false }
    });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "list");

    if (action === "list") {
      const game = cleanGame(body.game);
      if (!game) return json({ error:"Unknown game" }, 400);
      const limit = cleanLimit(body.limit);
      const ascending = !!GAMES[game].lower;

      let query = admin
        .from("leaderboard_scores")
        .select("user_id,game,score,verified,achieved_at")
        .eq("game", game);
      if (DAILY_GAMES.has(game)) query = query.gte("achieved_at", dayCutoff());
      const { data:found, error:scoreError } = await query
        .order("score", { ascending })
        .order("achieved_at", { ascending:true })
        .limit(DAILY_GAMES.has(game) ? 1000 : limit);
      const rows = DAILY_GAMES.has(game)
        ? (found || []).filter((row:any) => isToday(row.achieved_at)).slice(0, limit)
        : found;

      if (scoreError) throw scoreError;

      const { data:bans, error:banError } = await admin
        .from("leaderboard_bans")
        .select("user_id");
      if (banError) throw banError;
      const banned = new Set((bans || []).map((row:any) => row.user_id));
      const visibleRows = (rows || []).filter((row:any) => !banned.has(row.user_id));

      const ids = visibleRows.map((row:any) => row.user_id);
      let profiles: any[] = [];
      if (ids.length) {
        const { data, error } = await admin
          .from("profiles")
          .select("user_id,username,avatar_key")
          .in("user_id", ids);
        if (error) throw error;
        profiles = data || [];
      }
      const byUser = new Map(profiles.map((p:any) => [p.user_id, p]));
      // Cosmetic metadata never changes score verification or submission.
      const equippedByUser = new Map<string,any>();
      if (ids.length) {
        const {data:loadouts,error:cosmeticError} = await admin.from("cosmetic_loadouts")
          .select("user_id,slot,cosmetic_items(id,name,slot,asset_path,rarity)").in("user_id",ids);
        if (!cosmeticError) for (const item of loadouts || []) {
          const i:any=item.cosmetic_items;if(!i)continue;
          const equipped=equippedByUser.get(item.user_id)||{};
          equipped[item.slot]={id:i.id,name:i.name,slot:i.slot,imageUrl:i.asset_path,rarity:i.rarity};
          equippedByUser.set(item.user_id,equipped);
        }
      }
      const entries = visibleRows
        .map((row:any) => {
          const profile = byUser.get(row.user_id);
          if (!profile?.username) return null;
          return {
            username:profile.username,
            avatarKey:profile.avatar_key || "gamepad",
            avatar:avatarEmoji(profile.avatar_key || "gamepad"),
            avatarUrl:equippedByUser.get(row.user_id)?.avatar?.imageUrl || "cosmetic-cyber-starter.svg",
            avatarRarity:equippedByUser.get(row.user_id)?.avatar?.rarity || "common",
            equipped:{
              avatar:{id:"cyber-starter",name:"Cyber Starter",slot:"avatar",imageUrl:"cosmetic-cyber-starter.svg",rarity:"common"},
              outfit:{id:"starter-suit",name:"Pilot Suit",slot:"outfit",imageUrl:"cosmetic-starter-suit.svg",rarity:"common"},
              shoes:{id:"trail-boots",name:"Trail Boots",slot:"shoes",imageUrl:"cosmetic-trail-boots.svg",rarity:"common"},
              ...equippedByUser.get(row.user_id)
            },
            score:Number(row.score || 0),
            verified:!!row.verified,
            achievedAt:row.achieved_at,
          };
        })
        .filter(Boolean)
        .map((entry:any, index:number) => ({ rank:index + 1, ...entry }));

      return json({
        ok:true,
        game,
        label:GAMES[game].label,
        lowerIsBetter:ascending,
        entries
      });
    }

    if (action !== "submit") return json({ error:"Unsupported action" }, 400);

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error:"Sign in required" }, 401);

    const { data:userData, error:userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) return json({ error:"Invalid session" }, 401);
    const userId = userData.user.id;

    const { data:bannedAccount } = await admin
      .from("leaderboard_bans")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (bannedAccount) return json({ error:"Leaderboard access is unavailable for this account." }, 403);

    const game = cleanGame(body.game);
    // Neon Slice scores arrive atomically from replay settlement, never clients.
    if (game === "neonSlice") return json({ error:"Neon Slice rankings are saved automatically from verified runs.", code:"VERIFIED_RUN_REQUIRED" }, 409);
    if (game === "bigFishDaily" || game === "bigFishEndless") return json({ error:"Big Fish Energy rankings are saved automatically when a run ends.", code:"VERIFIED_RUN_REQUIRED" }, 409);
    const score = cleanScore(game, body.score);
    if (!game || !score) return json({ error:"Invalid score" }, 400);

    const { data:profile, error:profileError } = await admin
      .from("profiles")
      .select("username,avatar_key")
      .eq("user_id", userId)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile?.username) {
      return json({ error:"Choose a leaderboard username in Profile first.", code:"USERNAME_REQUIRED" }, 409);
    }

    let verified = false;
    if (SERVER_REWARD_GAMES.has(game)) {
      const recentCutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const { data:ledger } = await admin
        .from("coin_ledger")
        .select("id")
        .eq("user_id", userId)
        .eq("source_type", "game")
        .eq("game", game)
        .eq("metric", score)
        .gte("created_at", recentCutoff)
        .limit(1);
      verified = !!ledger?.length;
    }

    const { data:stored, error:currentError } = await admin
      .from("leaderboard_scores")
      .select("score,verified,achieved_at")
      .eq("user_id", userId)
      .eq("game", game)
      .maybeSingle();
    if (currentError) throw currentError;
    // Yesterday's daily score never blocks today's.
    const current = DAILY_GAMES.has(game) && stored && !isToday(stored.achieved_at) ? null : stored;

    const better = !current || (GAMES[game].lower ? score < Number(current.score) : score > Number(current.score));
    const same = !!current && Number(current.score) === score;

    if (better) {
      const now = new Date().toISOString();
      const { error } = await admin.from("leaderboard_scores").upsert({
        user_id:userId,
        game,
        score,
        verified,
        achieved_at:now,
        updated_at:now
      }, { onConflict:"user_id,game" });
      if (error) throw error;
    } else if (same && verified && !current.verified) {
      const { error } = await admin
        .from("leaderboard_scores")
        .update({ verified:true, updated_at:new Date().toISOString() })
        .eq("user_id", userId)
        .eq("game", game);
      if (error) throw error;
    }

    const keptScore = better ? score : Number(current?.score || score);
    let ahead = 0;
    if (DAILY_GAMES.has(game)) {
      const { data:higher } = await admin
        .from("leaderboard_scores")
        .select("achieved_at")
        .eq("game", game)
        .gt("score", keptScore)
        .gte("achieved_at", dayCutoff())
        .limit(1000);
      ahead = (higher || []).filter((row:any) => isToday(row.achieved_at)).length;
    } else {
      const countQuery = admin
        .from("leaderboard_scores")
        .select("user_id", { count:"exact", head:true })
        .eq("game", game);
      const { count } = GAMES[game].lower
        ? await countQuery.lt("score", keptScore)
        : await countQuery.gt("score", keptScore);
      ahead = count || 0;
    }

    return json({
      ok:true,
      saved:better,
      game,
      score:keptScore,
      rank:ahead + 1,
      verified:better ? verified : !!(current?.verified || (same && verified)),
      username:profile.username,
      avatarKey:profile.avatar_key || "gamepad"
    });
  } catch (error) {
    console.error(error);
    return json({ error:String((error as any)?.message || error || "Leaderboard request failed") }, 400);
  }
});
