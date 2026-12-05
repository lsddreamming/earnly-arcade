
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function cleanInt(value: unknown, max = 10000) {
  const n = Math.floor(Number(value) || 0);
  return Math.max(0, Math.min(max, n));
}

function gameReward(game: string, metricRaw: unknown, auxRaw: unknown) {
  const metric = cleanInt(metricRaw, 10000);
  const aux = cleanInt(auxRaw, 10000);

  switch (game) {
    case "snake": {
      let coins = Math.floor(metric / 3);
      if (metric >= 10) coins += 2;
      if (metric >= 25) coins += 3;
      if (metric >= 50) coins += 4;
      return { amount: Math.min(coins, 30), metric, aux: 0 };
    }
    case "blockDrop":
      return { amount: Math.min(metric, 5), metric, aux: 0 };
    case "tapRush": {
      let coins = Math.floor(metric / 5);
      if (metric >= 20) coins += 2;
      if (metric >= 35) coins += 3;
      if (metric >= 50) coins += 5;
      return { amount: Math.min(coins, 20), metric, aux: 0 };
    }
    case "memory": {
      if (metric < 1) throw new Error("invalid memory result");
      let amount = 8;
      if (metric <= 16) amount += 7;
      else if (metric <= 20) amount += 5;
      else if (metric <= 24) amount += 3;
      else if (metric <= 30) amount += 1;
      return { amount: Math.min(amount, 15), metric, aux: 0 };
    }
    case "dodger": {
      const seconds = Math.min(metric, 30);
      const dodged = aux;
      let coins = Math.floor(seconds / 3) + Math.floor(dodged / 5);
      if (seconds >= 15) coins += 2;
      if (seconds >= 25) coins += 3;
      if (seconds >= 30) coins += 4;
      return { amount: Math.min(coins, 20), metric: seconds, aux: dodged };
    }
    case "brickBreaker": {
      const broken = Math.min(metric, 35);
      const cleared = aux > 0 ? 1 : 0;
      let amount = Math.floor(broken / 3);
      if (broken >= 15) amount += 2;
      if (broken >= 25) amount += 3;
      if (cleared) amount += 5;
      return { amount: Math.min(amount, 22), metric: broken, aux: cleared };
    }
    case "jungleHopper": {
      let coins = Math.floor(metric / 2);
      if (metric >= 10) coins += 2;
      if (metric >= 20) coins += 3;
      if (metric >= 30) coins += 5;
      return { amount: Math.min(coins, 25), metric, aux: 0 };
    }
    case "towerStack": {
      const perfects = Math.min(aux, metric);
      let coins = Math.floor(metric / 3) + Math.floor(perfects / 3);
      if (metric >= 10) coins += 2;
      if (metric >= 20) coins += 3;
      if (metric >= 30) coins += 5;
      return { amount: Math.min(coins, 25), metric, aux: perfects };
    }
    default:
      throw new Error("unknown game");
  }
}

const challengeIds = [
  "variety", "snake10", "block3", "tap20", "dodger15",
  "brick15", "jungle8", "tower10", "memory"
];
const challengeRewards: Record<string, number> = {
  variety: 8,
  snake10: 10,
  block3: 8,
  tap20: 8,
  dodger15: 8,
  brick15: 8,
  jungle8: 10,
  tower10: 10,
  memory: 8,
};

function expectedChallengeId(now = new Date()) {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const sum = (String(yyyy) + mm + dd).split("").reduce((a, d) => a + Number(d), 0);
  return challengeIds[sum % challengeIds.length];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error: "Sign in required" }, 401);

    const url = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!url || !serviceKey) return json({ error: "Server configuration unavailable" }, 500);

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) return json({ error: "Invalid session" }, 401);
    if (userData.user.is_anonymous !== false) return json({ error: "Sign in with your Earnly Arcade account" }, 403);
    const userId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    const eventId = String(body.eventId || "").trim();
    const kind = String(body.kind || "").trim();
    const source = String(body.source || "Arcade reward").slice(0, 80);
    const game = body.game ? String(body.game) : null;

    if (!/^[A-Za-z0-9_.:-]{8,160}$/.test(eventId)) {
      return json({ error: "Invalid reward event" }, 400);
    }

    const { data: duplicate } = await admin
      .from("coin_ledger")
      .select("id,amount")
      .eq("user_id", userId)
      .eq("client_event_id", eventId)
      .maybeSingle();

    if (duplicate) {
      const { data: wallet } = await admin
        .from("coin_wallets")
        .select("balance,lifetime_earned,updated_at")
        .eq("user_id", userId)
        .maybeSingle();

      return json({
        ok: true,
        duplicate: true,
        amount: duplicate.amount,
        wallet,
      });
    }

    const now = new Date();
    const dayStart = new Date(Date.UTC(
      now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()
    )).toISOString();

    let sourceType = "";
    let amount = 0;
    let metric: number | null = null;
    let aux: number | null = null;
    let normalizedGame: string | null = null;

    if (kind === "game") {
      if (!game) return json({ error: "Game required" }, 400);

      const { count, error: countError } = await admin
        .from("coin_ledger")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("source_type", "game")
        .eq("game", game)
        .gte("created_at", dayStart);

      if (countError) throw countError;
      if ((count || 0) >= 9) {
        return json({ error: "Daily server reward limit reached for this game" }, 429);
      }

      const computed = gameReward(game, body.metric, body.aux);
      sourceType = "game";
      amount = computed.amount;
      metric = computed.metric;
      aux = computed.aux;
      normalizedGame = game;
    } else if (kind === "daily_bonus") {
      const { count, error: countError } = await admin
        .from("coin_ledger")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("source_type", "daily_bonus")
        .gte("created_at", dayStart);

      if (countError) throw countError;
      if ((count || 0) > 0) {
        return json({ error: "Daily bonus already recorded" }, 409);
      }

      sourceType = "daily_bonus";
      amount = 10;
    } else if (kind === "daily_challenge") {
      const expected = expectedChallengeId(now);
      const challengeId = String(body.challengeId || "");
      if (challengeId !== expected) {
        return json({ error: "That is not today's server challenge" }, 400);
      }

      const { count, error: countError } = await admin
        .from("coin_ledger")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("source_type", "daily_challenge")
        .gte("created_at", dayStart);

      if (countError) throw countError;
      if ((count || 0) > 0) {
        return json({ error: "Daily challenge already recorded" }, 409);
      }

      sourceType = "daily_challenge";
      amount = challengeRewards[expected] || 0;
    } else {
      return json({ error: "Unsupported reward type" }, 400);
    }

    const { data: appliedRows, error: applyError } = await admin.rpc(
      "apply_coin_ledger_event",
      {
        p_user_id: userId,
        p_event_id: eventId,
        p_source_type: sourceType,
        p_source_label: source,
        p_game: normalizedGame,
        p_metric: metric,
        p_aux: aux,
        p_amount: amount,
      }
    );

    if (applyError) throw applyError;
    const applied = Array.isArray(appliedRows) ? appliedRows[0] : appliedRows;

    return json({
      ok: true,
      duplicate: !applied?.applied,
      amount,
      wallet: {
        balance: Number(applied?.balance || 0),
        lifetime_earned: Number(applied?.lifetime_earned || 0),
      },
      serverDay: dayStart.slice(0, 10),
    });
  } catch (error) {
    console.error(error);
    return json({ error: String(error?.message || error || "Reward sync failed") }, 400);
  }
});
