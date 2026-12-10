
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin":"*",
  "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Content-Type":"application/json"
};

const json = (body:unknown, status=200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req:Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error:"POST required" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error:"Sign in required" }, 401);

    const url = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const admin = createClient(url, serviceKey, {
      auth:{ persistSession:false, autoRefreshToken:false }
    });

    const { data:userData, error:userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) return json({ error:"Invalid session" }, 401);
    if (userData.user.is_anonymous !== false) return json({ error: "Sign in with your Earnly Arcade account" }, 403);

    const body = await req.json().catch(() => ({}));
    const username = String(body.username || "").trim();
    const game = String(body.game || "").trim() || null;
    if (!/^[A-Za-z0-9_]{3,18}$/.test(username)) return json({ error:"Player not found" }, 404);

    const { data:target, error:targetError } = await admin
      .from("profiles")
      .select("user_id,username")
      .ilike("username", username)
      .limit(1)
      .maybeSingle();
    if (targetError) throw targetError;
    if (!target) return json({ error:"Player not found" }, 404);
    if (target.user_id === userData.user.id) return json({ error:"You cannot report your own profile." }, 400);

    const { error:insertError } = await admin.from("leaderboard_reports").insert({
      reporter_user_id:userData.user.id,
      reported_user_id:target.user_id,
      game,
      reason:"profile_name"
    });
    if (insertError) throw insertError;

    return json({ ok:true, reported:true, username:target.username });
  } catch (error) {
    console.error(error);
    return json({ error:String((error as any)?.message || error || "Report failed") }, 400);
  }
});
