"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { initialGame, type Game } from "./game";

type Reply = {
  game: Game;
  seat: number;
  version: number;
  room?: string;
  error?: string;
  gmNotes?: string;
  invites?: string[];
};
export function useTable() {
  const [game, setGame] = useState<Game | null>(null),
    [seat, setSeat] = useState(-1),
    [room, setRoom] = useState(""),
    [status, setStatus] = useState("Connexion…"),
    [error, setError] = useState("");
  const [gmNotes, setGMNotes] = useState("");
  const ref = useRef({ room: "", key: "", version: -1, seat: -1 });
  const apply = useCallback((data: Reply) => {
    setStatus("Connecté");
    if (data.version <= ref.current.version) return;
    ref.current.version = data.version;
    ref.current.seat = data.seat;
    setGame(data.game);
    setGMNotes(data.gmNotes ?? "");
    setSeat(data.seat);
    setStatus("Connecté");
  }, []);
  const send = useCallback(
    async (action: string, params: Record<string, unknown> = {}) => {
      const { room, key } = ref.current;
      const res = await fetch("/api/table", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          room,
          key,
          requestId: crypto.randomUUID(),
          ...params,
        }),
      });
      if (!res.ok) {
        const msg = (await res.json().catch(() => ({}))) as { error?: string };
        throw Error(msg.error || "La table est indisponible.");
      }
      const data: Reply = await res.json();
      apply(data);
      return data;
    },
    [apply],
  );
  useEffect(() => {
    let live = true,
      timer: ReturnType<typeof setTimeout>,
      lastPing = 0;
    const query = new URL(location.href).searchParams;
    let id =
      query.get("salle") || localStorage.getItem("brumes-derniere-salle");
    const fresh = !id;
    if (!id) id = crypto.randomUUID();
    let key = localStorage.getItem("brumes-cle-" + id);
    if (!key) {
      key = crypto.randomUUID();
      localStorage.setItem("brumes-cle-" + id, key);
    }
    ref.current = { room: id, key, version: -1, seat: -1 };
    setRoom(id);
    if (fresh) {
      localStorage.setItem("brumes-creation", id);
      localStorage.setItem("brumes-derniere-salle", id);
    }
    const refresh = async () => {
      if (!live) return;
      try {
        const r = await fetch("/api/table?room=" + encodeURIComponent(id!), {
          cache: "no-store",
          headers: { "x-seat-key": key! },
        });
        if (!r.ok) {
          const err = (await r.json().catch(() => ({}))) as { error?: string };
          throw Error(err.error || "Connexion interrompue.");
        }
        const d = (await r.json()) as Reply;
        if (!live) return;
        apply(d);
        setError("");
        if (d.seat >= 0 && Date.now() - lastPing > 24000) {
          lastPing = Date.now();
          await send("ping");
        }
      } catch (e) {
        if (live) {
          setStatus("Hors ligne");
          setError(e instanceof Error ? e.message : "Connexion interrompue.");
        }
      } finally {
        if (live) timer = setTimeout(refresh, document.hidden ? 6000 : 1600);
      }
    };
    (async () => {
      try {
        if (fresh || localStorage.getItem("brumes-creation") === id) {
          localStorage.setItem("brumes-creation", id!);
          await send("create");
          localStorage.removeItem("brumes-creation");
        }
        localStorage.setItem("brumes-derniere-salle", id!);
        const url = new URL(location.href);
        url.searchParams.set("salle", id!);
        history.replaceState(null, "", url);
        if (live) await refresh();
      } catch (e) {
        if (live) {
          setStatus("Hors ligne");
          setError(e instanceof Error ? e.message : "Connexion impossible.");
        }
      }
    })();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [apply, send]);
  return {
    game,
    seat,
    room,
    status,
    error,
    send,
    gmNotes,
    invites: [] as string[],
    title: "Les Ruines de Valbrume",
  };
}
export const previewGame: Game = initialGame();
