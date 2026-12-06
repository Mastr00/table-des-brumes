"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { BookOpen, ChevronRight, LogOut, Shield, Dices } from "lucide-react";
import { client, cloud, type TableReply } from "../lib/cloud";
import type { Game } from "../lib/game";
import GameScreen from "./game-screen";

type Campaign = {
  id: string;
  title: string;
  owner_id: string;
  updated_at: string;
};
function Room({ id, exit }: { id: string; exit: () => void }) {
  const [reply, setReply] = useState<TableReply | null>(null),
    [error, setError] = useState(""),
    [status, setStatus] = useState("Connexion…");
  const latest = useRef(-1),
    alive = useRef(true);
  const accept = useCallback((r: TableReply) => {
    if (!alive.current) return;
    if (r.version > latest.current) {
      latest.current = r.version;
      setReply(r);
    }
    setError("");
    setStatus("Connecté");
  }, []);
  const send = useCallback(
    async (action: string, params: Record<string, unknown> = {}) => {
      const r = await cloud<TableReply>(action, {
        ...params,
        room: id,
        requestId: crypto.randomUUID(),
      });
      accept(r);
      return r;
    },
    [id, accept],
  );
  useEffect(() => {
    alive.current = true;
    let h: ReturnType<typeof setTimeout>,
      lastSeen = 0;
    const read = async () => {
      try {
        const r = await cloud<TableReply>("read", { room: id });
        if (!alive.current) return;
        accept(r);
        if (r.seat >= 0 && Date.now() - lastSeen > 55000) {
          lastSeen = Date.now();
          await send("ping");
        }
      } catch (e) {
        if (alive.current) {
          setError((e as Error).message);
          setStatus("Hors ligne");
        }
      } finally {
        if (alive.current) h = setTimeout(read, document.hidden ? 8000 : 2500);
      }
    };
    read();
    return () => {
      alive.current = false;
      clearTimeout(h);
    };
  }, [id, accept, send]);
  if (!reply)
    return (
      <main className="portal">
        <section className="portal-card">
          <h1>{error ? "Accès à la campagne" : "Ouverture de la table…"}</h1>
          {error && <p role="alert">{error}</p>}
          <button className="primary" onClick={exit}>
            Mes campagnes
          </button>
        </section>
      </main>
    );
  return (
    <GameScreen
      online
      onLobby={exit}
      table={{
        game: reply.game,
        seat: reply.seat,
        room: id,
        status,
        error,
        send,
        gmNotes: reply.gmNotes ?? "",
        invites: reply.invites ?? [],
        title: reply.title ?? "Table des Brumes",
      }}
    />
  );
}
export function CloudLobby() {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [room, setRoom] = useState(""),
    [campaigns, setCampaigns] = useState<Campaign[]>([]),
    [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<"login" | "signup" | "reset" | "newpass">(
      "login",
    ),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [creating, setCreating] = useState(false);
  const [imported, setImported] = useState<Game | null>(null);
  useEffect(() => {
    setRoom(new URLSearchParams(location.search).get("campagne") || "");
    if (new URLSearchParams(location.search).has("importer"))
      try {
        const s = sessionStorage.getItem("brumes-import");
        if (s) {
          setImported(JSON.parse(s));
          setCreating(true);
        }
      } catch {}
    const { data } = client.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setReady(true);
      if (event === "PASSWORD_RECOVERY") setMode("newpass");
      if (event === "SIGNED_OUT") {
        setCampaigns([]);
        setLoaded(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const navigate = (id: string) => {
    setRoom(id);
    setMessage("");
    const url = new URL(location.href);
    url.search = "";
    if (id) url.searchParams.set("campagne", id);
    history.replaceState(null, "", url);
  };
  useEffect(() => {
    if (!session || room) return;
    let active = true;
    setLoaded(false);
    cloud<Campaign[]>("list")
      .then((r) => {
        if (active) setCampaigns(r);
      })
      .catch((e) => {
        if (active) setMessage(e.message);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, room]);
  async function auth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const f = new FormData(e.currentTarget),
      email = String(f.get("email") || "").trim(),
      password = String(f.get("password") || "");
    try {
      const redirect = location.origin + location.pathname + location.search;
      if (mode === "newpass") {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        setMode("login");
        setMessage("Ton mot de passe est enregistré.");
      } else if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirect },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage(
            "Confirme ton adresse avec l’e-mail de Supabase, puis reviens ici te connecter.",
          );
          setMode("login");
        }
      } else if (mode === "reset") {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: redirect,
        });
        if (error) throw error;
        setMessage(
          "Si ce compte existe, un lien de récupération a été envoyé.",
        );
        setMode("login");
      } else {
        const { error } = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (e) {
      const text = (e as Error).message;
      setMessage(
        text === "Invalid login credentials"
          ? "Adresse ou mot de passe incorrect."
          : text === "Email not confirmed"
            ? "Confirme ton adresse e-mail avant de te connecter."
            : text,
      );
    } finally {
      setBusy(false);
    }
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const title = String(new FormData(e.currentTarget).get("title") || "");
    try {
      const id = crypto.randomUUID();
      await cloud("create", {
        room: id,
        title,
        ...(imported ? { importGame: imported } : {}),
      });
      sessionStorage.removeItem("brumes-import");
      setImported(null);
      setCreating(false);
      navigate(id);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (session && room && mode !== "newpass")
    return (
      <Room key={room + session.user.id} id={room} exit={() => navigate("")} />
    );
  const login = !session || mode === "newpass";
  return (
    <main className="portal">
      <header className="portal-brand">
        <Dices size={24} /> Table des Brumes
      </header>
      <div className="portal-grid">
        <div className="portal-intro">
          <h1>{login ? "Autour de la table." : "Mes campagnes"}</h1>
          <p>
            {login
              ? "Retrouve tes amis, ta fiche et le dernier tour de votre campagne."
              : session?.user.email}
          </p>
          {!login && (
            <button
              className="portal-link"
              onClick={async () => {
                await client.auth.signOut({ scope: "local" });
                navigate("");
              }}
            >
              <LogOut size={15} /> Se déconnecter
            </button>
          )}
        </div>
        <section className="portal-card">
          {!ready ? (
            <p>Chargement du compte…</p>
          ) : login ? (
            <>
              <h2>
                {mode === "signup"
                  ? "Créer un compte"
                  : mode === "reset"
                    ? "Retrouver mon compte"
                    : mode === "newpass"
                      ? "Nouveau mot de passe"
                      : "Prendre place"}
              </h2>
              <form onSubmit={auth}>
                {mode !== "newpass" && (
                  <label>
                    Adresse e-mail
                    <input
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                    />
                  </label>
                )}
                {mode !== "reset" && (
                  <label>
                    Mot de passe
                    <input
                      name="password"
                      type="password"
                      required
                      minLength={mode === "login" ? 1 : 8}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                    />
                  </label>
                )}
                <button disabled={busy} className="primary">
                  {busy
                    ? "Un instant…"
                    : mode === "login"
                      ? "Se connecter"
                      : mode === "signup"
                        ? "Créer mon compte"
                        : mode === "reset"
                          ? "Envoyer le lien"
                          : "Enregistrer"}
                </button>
              </form>
              {mode !== "newpass" && (
                <div className="portal-links">
                  <button
                    onClick={() => {
                      setMode(mode === "login" ? "signup" : "login");
                      setMessage("");
                    }}
                  >
                    {mode === "login"
                      ? "Créer un compte"
                      : "J’ai déjà un compte"}
                  </button>
                  {mode === "login" && (
                    <button
                      onClick={() => {
                        setMode("reset");
                        setMessage("");
                      }}
                    >
                      Mot de passe oublié
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <h2>
                {creating
                  ? imported
                    ? "Reprendre l’ancienne salle"
                    : "Nouvelle campagne"
                  : "À reprendre"}
              </h2>
              {creating ? (
                <form onSubmit={create}>
                  <label>
                    Nom de la campagne
                    <input
                      name="title"
                      maxLength={80}
                      required
                      defaultValue={imported ? "Les Ruines de Valbrume" : ""}
                      autoFocus
                    />
                  </label>
                  {imported && (
                    <p>
                      La carte, les fiches et le journal seront copiés. Tu
                      pourras inviter tes joueurs par leur adresse e-mail.
                    </p>
                  )}
                  <button className="primary" disabled={busy}>
                    Créer la table du MJ
                  </button>
                  <button
                    type="button"
                    className="portal-link"
                    onClick={() => setCreating(false)}
                  >
                    Retour
                  </button>
                </form>
              ) : (
                <>
                  {!loaded ? (
                    <p>Recherche de tes campagnes…</p>
                  ) : campaigns.length === 0 ? (
                    <p>
                      Crée ta première table ou ouvre le lien de ton maître du
                      jeu.
                    </p>
                  ) : (
                    <div className="campaign-list">
                      {campaigns.map((c) => (
                        <button key={c.id} onClick={() => navigate(c.id)}>
                          {c.owner_id === session?.user.id ? (
                            <Shield />
                          ) : (
                            <BookOpen />
                          )}
                          <span>
                            <b>{c.title}</b>
                            <small>
                              {c.owner_id === session?.user.id
                                ? "Maître du jeu"
                                : "Joueur"}{" "}
                              ·{" "}
                              {new Date(c.updated_at).toLocaleDateString(
                                "fr-FR",
                              )}
                            </small>
                          </span>
                          <ChevronRight />
                        </button>
                      ))}
                    </div>
                  )}
                  <button className="primary" onClick={() => setCreating(true)}>
                    Créer une campagne
                  </button>
                </>
              )}
            </>
          )}
          {message && (
            <p className="form-message" role="status">
              {message}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
