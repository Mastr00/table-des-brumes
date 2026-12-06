import {
  createState,
  snapshot,
  mutate,
  normalize,
  GameError,
  type Stored,
  type Game,
} from "../_shared/game.ts";
const url = Deno.env.get("SUPABASE_URL")!,
  service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const uuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
async function db(
  path: string,
  method = "GET",
  body?: unknown,
  prefer = "return=representation",
) {
  const r = await fetch(url + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: service,
      Authorization: "Bearer " + service,
      "content-type": "application/json",
      Prefer: prefer,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new GameError("La sauvegarde est indisponible.", 503);
  return r.status === 204 ? [] : r.json();
}
function migrate(state: Stored, previous: Game | undefined) {
  if (!previous) return;
  if (
    !Array.isArray(previous.members) ||
    !Array.isArray(previous.tokens) ||
    !Array.isArray(previous.log)
  )
    throw new GameError("Sauvegarde illisible.");
  const old: Stored = { game: previous, keys: [], requests: [] };
  normalize(old);
  const g = state.game;
  g.map = [0, 1, 2].includes(previous.map) ? previous.map : 0;
  for (let i = 0; i < g.members.length; i++) {
    const m = previous.members[i],
      t = previous.tokens[i];
    g.members[i].name = String(m.name).slice(0, 28);
    g.members[i].role = String(m.role).slice(0, 32);
    if (
      t &&
      Number.isInteger(t.x) &&
      t.x >= 0 &&
      t.x < 12 &&
      Number.isInteger(t.y) &&
      t.y >= 0 &&
      t.y < 8
    )
      g.tokens[i] = t;
    mutate(state, state.keys[0]!, {
      action: "sheet",
      target: i,
      sheet: previous.sheets[i],
      requestId: crypto.randomUUID(),
    });
  }
  const log = previous.log
    .slice(-160)
    .filter(
      (e) =>
        uuid(e.id) &&
        Number.isFinite(e.time) &&
        ["event", "message", "roll"].includes(e.type) &&
        typeof e.text === "string",
    );
  g.log = log.map((e) => ({ ...e, text: e.text.slice(0, 500) }));
  g.notes = String(previous.notes || "").slice(0, 16000);
  g.fog = [0, 1, 2].map((n) =>
    Array.isArray(previous.fog?.[n])
      ? [
          ...new Set(
            previous.fog[n].filter(
              (v) => Number.isInteger(v) && v >= 0 && v < 96,
            ),
          ),
        ]
      : [],
  );
  for (const actor of previous.actors.slice(0, 32))
    mutate(state, state.keys[0]!, {
      ...actor,
      id: "",
      action: "actor",
      requestId: crypto.randomUUID(),
    });
}
Deno.serve(async (req) => {
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  try {
    if (req.method !== "POST") throw new GameError("Utilise POST.", 405);
    const token = req.headers.get("authorization");
    if (!token?.startsWith("Bearer "))
      throw new GameError("Connecte-toi.", 401);
    const auth = await fetch(url + "/auth/v1/user", {
      headers: { apikey: service, Authorization: token },
    });
    if (!auth.ok) throw new GameError("Session expirée. Reconnecte-toi.", 401);
    const user = await auth.json();
    if (!uuid(user.id) || !user.email_confirmed_at || !user.email)
      throw new GameError("Confirme ton adresse e-mail.", 403);
    const uid = user.id,
      email = String(user.email).toLowerCase(),
      raw = await req.text();
    if (raw.length > 250000)
      throw new GameError("Sauvegarde trop volumineuse.", 413);
    const p = JSON.parse(raw),
      action = p.action;
    if (action === "list")
      return reply(
        await db(
          "brumes_campaigns?select=id,title,updated_at,owner_id&user_ids=cs.{" +
            uid +
            "}&order=updated_at.desc",
        ),
      );
    const room = p.room;
    if (!uuid(room)) throw new GameError("Salle inconnue.");
    const path = "brumes_campaigns?id=eq." + room;
    if (action === "create") {
      const title = String(p.title || "")
        .trim()
        .slice(0, 80);
      if (!title) throw new GameError("Donne un nom à ta campagne.");
      const s = createState(uid);
      migrate(s, p.importGame);
      await db(
        "brumes_campaigns?on_conflict=id",
        "POST",
        { id: room, title, owner_id: uid, user_ids: [uid], state: s },
        "resolution=ignore-duplicates,return=representation",
      );
    }
    for (let attempt = 0; attempt < 8; attempt++) {
      const [row] = await db(path + "&select=state,version,title");
      if (!row)
        throw new GameError("Campagne introuvable ou accès refusé.", 404);
      const s = normalize(row.state as Stored),
        seat = s.keys.indexOf(uid);
      if (seat < 0 && !s.invites?.includes(email))
        throw new GameError(
          "Demande au MJ d’autoriser cette adresse e-mail.",
          403,
        );
      if (action === "history") {
        if (seat < 0) throw new GameError("Prends place.", 403);
        const before = Number(p.before);
        return reply(
          await db(
            "brumes_events?select=seq,event&campaign_id=eq." +
              room +
              (Number.isSafeInteger(before) && before > 0
                ? "&seq=lt." + before
                : "") +
              "&order=seq.desc&limit=80",
          ),
        );
      }
      if (action === "create" || action === "read")
        return reply({
          ...snapshot(s, uid, room, row.version),
          title: row.title,
        });
      if (!uuid(p.requestId)) throw new GameError("Action invalide.");
      if (s.requests.includes(uid + "/" + p.requestId))
        return reply({
          ...snapshot(s, uid, room, row.version),
          title: row.title,
        });
      mutate(s, uid, p, email);
      s.game.log = s.game.log.slice(-160);
      const updated = await db(
        path + "&version=eq." + row.version + "&select=id",
        "PATCH",
        {
          version: row.version + 1,
          state: s,
          user_ids: s.keys.filter(Boolean),
          updated_at: new Date().toISOString(),
        },
      );
      if (updated.length)
        return reply({
          ...snapshot(s, uid, room, row.version + 1),
          title: row.title,
        });
    }
    throw new GameError("Deux joueurs agissent en même temps. Réessaie.", 409);
  } catch (e) {
    return reply(
      {
        error:
          e instanceof GameError ? e.message : "Requête de campagne invalide.",
      },
      e instanceof GameError ? e.status : 400,
    );
  }
});
