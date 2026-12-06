"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Layers,
  Ruler,
  CloudFog,
  Crosshair,
  Maximize2,
  Minimize2,
  MousePointer2,
  X,
  Hand,
} from "lucide-react";
import { heroes, type Game } from "../lib/game";
export type Item = "journal" | "maps" | "dice";
export const items: Record<Item, { label: string; action: string }> = {
  journal: { label: "Journal de table", action: "Ouvrir le journal" },
  maps: { label: "Cartes", action: "Consulter les cartes" },
  dice: { label: "Piste de dés", action: "Utiliser la piste de dés" },
};
type Props = {
  game: Game;
  seat: number;
  ready: boolean;
  focus: Item | null;
  locked: boolean;
  onFocus: (id: Item | null) => void;
  onPeople: () => void;
  move: (token: number, x: number, y: number) => Promise<void>;
  changeFog: (x: number, y: number, cover: boolean) => Promise<void>;
  moveActor: (id: string, x: number, y: number) => Promise<void>;
  notify: (msg: string) => void;
  content: Record<Item, ReactNode>;
};
type Engine = ReturnType<typeof import("./tabletop").mountTable>;
export function Board({
  game,
  seat,
  ready,
  focus,
  locked,
  onFocus,
  onPeople,
  move,
  moveActor,
  changeFog,
  notify,
  content,
}: Props) {
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<Engine | null>(null);
  const [targets, setTargets] = useState<Partial<Record<Item, HTMLElement>>>(
      {},
    ),
    [selected, select] = useState<number | null>(null),
    [full, setFull] = useState(false),
    [failure, setFailure] = useState(false);
  const [overhead, setOverhead] = useState(false);
  const [actor, setActor] = useState<string | null>(null);
  const activeActor = game.actors.find((v) => v.id === actor);
  const [mapTool, setMapTool] = useState<"measure" | "fog" | null>(null),
    [origin, setOrigin] = useState<number[] | null>(null),
    [distance, setDistance] = useState("");
  useEffect(() => {
    setOrigin(null);
    setDistance("");
    setMapTool(null);
  }, [overhead, game.map, seat]);
  function tile(x: number, y: number) {
    if (mapTool === "fog" && seat === 0) {
      changeFog(x, y, !game.fog[game.map].includes(y * 12 + x)).catch((e) =>
        notify(e.message),
      );
      return;
    }
    if (!origin) {
      setOrigin([x, y]);
      setDistance("Choisis la case d’arrivée.");
      return;
    }
    const n = Math.max(Math.abs(x - origin[0]), Math.abs(y - origin[1]));
    setDistance(
      n +
        " case" +
        (n > 1 ? "s" : "") +
        " · " +
        (n * 1.5).toLocaleString("fr-FR") +
        " m",
    );
    setOrigin(null);
  }
  const prevFocus = useRef<Item | null>(null);
  function open(id: Item) {
    select(null);
    setActor(null);
    onFocus(id);
  }
  function pick(i: number) {
    if (seat < 0) {
      notify("Prends une place pour déplacer ton pion.");
      return;
    }
    if (seat !== 0 && seat !== i) {
      notify("Ce pion appartient à " + game.members[i].name + ".");
      return;
    }
    setActor(null);
    select((k) => (k === i ? null : i));
  }
  async function go(x: number, y: number) {
    if (activeActor) {
      try {
        await moveActor(activeActor.id, x, y);
        setActor(null);
      } catch (e) {
        notify((e as Error).message);
      }
      return;
    }
    if (selected === null) return;
    try {
      await move(selected, x, y);
      select(null);
    } catch (e) {
      notify((e as Error).message);
    }
  }
  const state = {
    game,
    seat,
    ready,
    focus,
    locked,
    selected,
    overhead,
    mapTool,
    onTile: tile,
    moving: selected !== null || Boolean(activeActor),
    actor: activeActor?.id,
    onActor: (id: string) => {
      if (seat !== 0) {
        notify("Le MJ contrôle cette créature.");
        return;
      }
      select(null);
      setActor((v) => (v === id ? null : id));
    },
    colors: heroes.map((h) => h.color),
    onPeople,
    onOpen: open,
    onPick: pick,
    onMove: go,
    onSettled: (id: Item | null) => {
      if (id) {
        host.current
          ?.querySelector<HTMLButtonElement>(
            '[data-prop="' + id + '"] .rest-object',
          )
          ?.focus({ preventScroll: true });
      } else if (prevFocus.current) {
        host.current
          ?.querySelector<HTMLButtonElement>(
            '[data-prop="' + prevFocus.current + '"] .idle-object',
          )
          ?.focus({ preventScroll: true });
      }
      prevFocus.current = id;
    },
  };
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    let active = true;
    import("./tabletop")
      .then(({ mountTable }) => {
        if (!active || !host.current) return;
        const e = mountTable(host.current, latest.current);
        engine.current = e;
        setTargets(e.surfaces);
      })
      .catch(() => {
        if (active) setFailure(true);
      });
    return () => {
      active = false;
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.update(state);
  });
  useEffect(() => {
    select(null);
    setActor(null);
  }, [seat, game.map]);
  useEffect(() => {
    const fn = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", fn);
    return () => document.removeEventListener("fullscreenchange", fn);
  }, []);
  useEffect(() => {
    if (!focus) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onFocus(null);
      } else if (e.key === "Tab") {
        const el = host.current?.querySelector(
          '[data-prop="' + focus + '"] .inspected',
        );
        if (!el) return;
        const nodes = Array.from(
          el.querySelectorAll<HTMLElement>(
            "button:not(:disabled),input,select,textarea,[tabindex='0']",
          ),
        );
        if (!nodes.length) return;
        const i = nodes.indexOf(document.activeElement as HTMLElement);
        if (
          (e.shiftKey && i <= 0) ||
          (!e.shiftKey && (i === nodes.length - 1 || i === -1))
        ) {
          e.preventDefault();
          nodes[e.shiftKey ? nodes.length - 1 : 0].focus({
            preventScroll: true,
          });
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [focus, onFocus]);
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify("Le plein écran est indisponible dans ce navigateur.");
    }
  }
  return (
    <>
      <div
        className="game-world"
        ref={host}
        tabIndex={0}
        role="region"
        aria-label="Vue depuis ta chaise, flèches pour regarder autour de toi"
      />
      {failure && (
        <div className="scene-failure" role="alert">
          La table nécessite WebGL 2. Vérifie que ton navigateur utilise son
          accélération graphique.{" "}
          <button onClick={() => location.reload()}>Recharger la table</button>
        </div>
      )}
      {(Object.keys(items) as Item[]).map(
        (id) =>
          targets[id] &&
          createPortal(
            focus === id ? (
              <section
                className={"inspected inspect-" + id}
                role="dialog"
                aria-modal="true"
                aria-label={items[id].label}
              >
                <header className="item-head">
                  <h2>{items[id].label}</h2>
                  <button
                    className="rest-object"
                    onClick={() => onFocus(null)}
                    aria-label={
                      "Reposer " +
                      (id === "journal"
                        ? "le journal"
                        : id === "dice"
                          ? "la piste de dés"
                          : "les cartes")
                    }
                  >
                    <X size={17} />
                    Reposer
                  </button>
                </header>
                {content[id]}
              </section>
            ) : (
              <button
                className={"idle-object idle-" + id}
                aria-label={items[id].action}
                title={items[id].action}
                onClick={() => open(id)}
              >
                <span>{items[id].label}</span>
              </button>
            ),
            targets[id]!,
            id,
          ),
      )}
      {!focus && (
        <>
          <div className="look-hint">
            <MousePointer2 size={14} />
            <span>
              {overhead ? (
                mapTool === "measure" ? (
                  distance || "Choisis la case de départ."
                ) : mapTool === "fog" ? (
                  "Clique sur une case pour la masquer ou la révéler."
                ) : (
                  "Vue du dessus · Clique sur un pion"
                )
              ) : (
                <>
                  Glisse pour regarder <i /> Clique sur un objet
                </>
              )}
            </span>
          </div>
          <div className="view-tools">
            {overhead && (
              <>
                <button
                  title="Mesurer une distance"
                  aria-label="Mesurer une distance"
                  aria-pressed={mapTool === "measure"}
                  onClick={() => {
                    setMapTool(mapTool === "measure" ? null : "measure");
                    setOrigin(null);
                    setDistance("");
                  }}
                >
                  <Ruler size={17} />
                </button>
                {seat === 0 && (
                  <button
                    aria-label="Masquer ou révéler des cases"
                    title="Masquer ou révéler des cases"
                    aria-pressed={mapTool === "fog"}
                    onClick={() => setMapTool(mapTool === "fog" ? null : "fog")}
                  >
                    <CloudFog size={17} />
                  </button>
                )}
              </>
            )}
            <button
              title={
                overhead ? "Revenir à ma chaise" : "Voir la carte du dessus"
              }
              aria-label={
                overhead ? "Revenir à ma chaise" : "Voir la carte du dessus"
              }
              aria-pressed={overhead}
              onClick={() => setOverhead(!overhead)}
            >
              <Layers size={18} />
            </button>
            <button
              title="Recentrer le regard"
              aria-label="Recentrer le regard"
              onClick={() => engine.current?.reset()}
            >
              <Crosshair size={19} />
            </button>
            <button
              aria-label="Plein écran"
              title="Plein écran"
              onClick={fullscreen}
            >
              {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          </div>
        </>
      )}
      {(selected !== null || activeActor) && !focus && (
        <div className="move-instruction">
          <Hand size={17} />
          <label>
            {activeActor?.name ?? game.members[selected ?? 0].name} · Choisis
            une case{" "}
            <select
              aria-label="Destination du pion"
              defaultValue=""
              onChange={(e) => {
                const n = Number(e.target.value);
                go(n % 12, Math.floor(n / 12));
              }}
            >
              <option value="" disabled>
                Case…
              </option>
              {Array.from({ length: 96 }, (_, n) => (
                <option key={n} value={n}>
                  {String.fromCharCode(65 + (n % 12))}
                  {1 + Math.floor(n / 12)}
                </option>
              ))}
            </select>
          </label>
          <button
            aria-label="Annuler le déplacement"
            onClick={() => {
              select(null);
              setActor(null);
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
