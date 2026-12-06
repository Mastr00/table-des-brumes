"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BookOpen,
  Box,
  Check,
  ChevronDown,
  Clipboard,
  Dices,
  Flag,
  HelpCircle,
  Map,
  MessageSquare,
  Minus,
  Plus,
  Send,
  Shield,
  UserRoundPlus,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { heroes, maps, sides, type Entry, type Member } from "../lib/game";
import { type useTable, previewGame } from "../lib/use-table";
import { CampaignTools } from "./campaign-tools";
import { pagesUrl } from "../lib/cloud";
import { Board, type Item } from "../components/board";
import { Die } from "../components/dice";
import { Dialog } from "../components/dialog";

type Panel = "tools" | "people" | "invite" | "help" | "profile" | "join" | null;
const portraits = (i: number) => "./art/" + heroes[i].portrait + ".webp";
function Avatar({
  index,
  active = false,
}: {
  index: number;
  active?: boolean;
}) {
  return (
    <span className="avatar">
      <img src={portraits(index)} alt="" />
      {active && <i />}
    </span>
  );
}
function EventLine({ e, members }: { e: Entry; members: Member[] }) {
  const Icon =
    e.type === "roll"
      ? Dices
      : e.type === "message"
        ? MessageSquare
        : e.text.includes("carte") || e.text.includes("Carte")
          ? Map
          : Flag;
  const time = new Date(e.time).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div className={"event event-" + e.type}>
      <span className="event-icon">
        <Icon size={15} />
      </span>
      <div className="event-content">
        <div className="event-caption">
          <b>{e.type === "event" ? "Table de jeu" : members[e.seat]?.name}</b>
          <time>{time}</time>
        </div>
        {e.type === "roll" ? (
          <div className="roll-line">
            <span>Lance {e.formula}</span>
            <strong title={e.text}>{e.total}</strong>
          </div>
        ) : (
          <p>{e.text}</p>
        )}
      </div>
    </div>
  );
}

export default function GameScreen({
  table,
  online = false,
  onLobby,
}: {
  table: ReturnType<typeof useTable>;
  online?: boolean;
  onLobby?: () => void;
}) {
  const { game: remote, seat, status, room, error, send } = table,
    game = remote || previewGame;
  const [panel, setPanel] = useState<Panel>(null),
    [chosen, setChosen] = useState(20),
    [count, setCount] = useState(1),
    [busy, setBusy] = useState(false),
    [roll, setRoll] = useState<Entry | null>(null);
  const [toast, setToast] = useState(""),
    [chat, setChat] = useState(""),
    [filter, setFilter] = useState("all"),
    [focus, setFocus] = useState<Item | null>(null),
    [muted, setMuted] = useState(true);
  const [name, setName] = useState(""),
    [role, setRole] = useState(""),
    [joinSeat, setJoinSeat] = useState(1),
    [copied, setCopied] = useState(false),
    [modalError, setModalError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null),
    toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null),
    logEnd = useRef<HTMLDivElement>(null),
    joinPrompted = useRef(false);
  const connected = status === "Connecté",
    mine = seat >= 0 ? seat : 0,
    occupied = game.members.filter((m) => m.occupied).length;
  function notify(s: string) {
    setToast(s);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3600);
  }
  function open(p: Panel) {
    setModalError("");
    setCopied(false);
    setPanel(p);
    if (p) setFocus(null);
    if (p === "profile") {
      setName(game.members[mine].name);
      setRole(game.members[mine].role);
    }
    if (p === "join") {
      const s = game.members.findIndex((m, i) => i > 0 && !m.occupied);
      setJoinSeat(s);
      setName(s >= 0 ? game.members[s].name : "");
    }
  }
  useEffect(() => {
    if (remote && seat < 0 && !joinPrompted.current) {
      joinPrompted.current = true;
      open("join");
    }
  }, [remote, seat]);
  useEffect(() => {
    if (logEnd.current) {
      const p = logEnd.current.parentElement;
      if (p) p.scrollTop = p.scrollHeight;
    }
  }, [game.log.length, game.log.at(-1)?.id, filter, focus]);
  useEffect(() => {
    setMuted(localStorage.getItem("brumes-son") !== "oui");
  }, []);
  const close = () => {
    setPanel(null);
    setModalError("");
  };
  const ensure = () => {
    if (!connected) {
      notify(error || "Connexion à la table en cours.");
      return false;
    }
    if (seat < 0) {
      open("join");
      return false;
    }
    return true;
  };
  const audio = useRef<AudioContext | null>(null);
  function clickSound() {
    try {
      const a = audio.current || (audio.current = new AudioContext());
      void a.resume();
      for (let i = 0; i < 5; i++) {
        const osc = a.createOscillator(),
          gain = a.createGain(),
          t = a.currentTime + i * 0.06;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(190 + i * 37, t);
        gain.gain.setValueAtTime(0.055, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
        osc.connect(gain);
        gain.connect(a.destination);
        osc.start(t);
        osc.stop(t + 0.04);
      }
    } catch {}
  }
  async function doRoll() {
    if (!ensure() || busy) return;
    setBusy(true);
    if (!muted) clickSound();
    try {
      const r = await send("roll", { die: chosen, count });
      setFocus(null);
      setRoll(
        [...r.game.log]
          .reverse()
          .find((e) => e.type === "roll" && e.seat === seat) || null,
      );
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submitChat(e: FormEvent) {
    e.preventDefault();
    const msg = chat.trim();
    if (!msg || !ensure()) return;
    try {
      await send("message", { text: msg });
      setChat((v) => (v === msg ? "" : v));
      if (filter === "roll") setFilter("all");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  async function submitProfile(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (panel === "join") await send("join", { name, seat: joinSeat });
      else await send("profile", { name, role });
      close();
      notify(
        panel === "join"
          ? "Tu as rejoint la compagnie."
          : "Personnage enregistré.",
      );
    } catch (e) {
      setModalError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const inviteUrl =
    room && typeof window !== "undefined"
      ? online
        ? pagesUrl + "?campagne=" + room
        : location.origin + location.pathname + "?salle=" + room
      : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      inputRef.current?.select();
      notify("Le lien est sélectionné. Copie-le avec ton navigateur.");
    }
  }
  const entries = game.log.filter((e) => filter === "all" || e.type === filter);
  const journal = (expanded = false) => (
    <div className={"journal-body" + (expanded ? " expanded-journal" : "")}>
      <div className="tabs" aria-label="Filtrer le journal">
        {[
          ["all", "Tout"],
          ["roll", "Jets de dés"],
          ["message", "Messages"],
        ].map(([key, label]) => (
          <button
            key={key}
            className={filter === key ? "current" : ""}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="log-list" role="log" aria-label="Événements de la partie">
        {entries.map((e) => (
          <EventLine e={e} members={game.members} key={e.id} />
        ))}
        {!entries.length && (
          <p className="empty-log">
            {filter === "roll"
              ? "Les prochains jets apparaîtront ici."
              : filter === "message"
                ? "Écris le premier message de la partie."
                : "La table se prépare…"}
          </p>
        )}
        <div ref={logEnd} />
      </div>
      <form className="chat-input" onSubmit={submitChat}>
        <input
          aria-label="Message pour la table"
          placeholder="Écrire à la table…"
          maxLength={500}
          value={chat}
          onChange={(e) => setChat(e.target.value)}
        />
        <button
          type="submit"
          title="Envoyer"
          aria-label="Envoyer le message"
          disabled={!chat.trim()}
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
  const me = game.members[mine];
  const lastRoll =
    roll ||
    game.log
      .slice()
      .reverse()
      .find((e) => e.type === "roll" && e.seat === seat);
  const accessories: Record<Item, React.ReactNode> = {
    journal: journal(true),
    dice: (
      <div className="tray-interior">
        <div
          className={"tray-outcome" + (busy ? " tumbling" : "")}
          aria-live="polite"
        >
          <Die n={Number(lastRoll?.formula?.split("d")[1]) || chosen} />
          <div>
            <span>{lastRoll ? "Dernier jet" : "Dé sélectionné"}</span>
            <strong>{lastRoll ? lastRoll.total : "D" + chosen}</strong>
            {lastRoll && (
              <small>
                {lastRoll.formula}
                {lastRoll.text.includes("+") ? " · " + lastRoll.text : ""}
              </small>
            )}
          </div>
        </div>
        <div className="gem-choices">
          {sides.map((n) => (
            <button
              key={n}
              className={chosen === n ? "chosen" : ""}
              aria-label={"Sélectionner le D" + n}
              aria-pressed={chosen === n}
              onClick={() => setChosen(n)}
            >
              <Die n={n} />
              <span>D{n}</span>
            </button>
          ))}
        </div>
        <div className="throw-controls">
          <div className="qty">
            <button
              disabled={count === 1}
              aria-label="Un dé de moins"
              onClick={() => setCount((c) => c - 1)}
            >
              <Minus size={15} />
            </button>
            <span>{count}</span>
            <button
              disabled={count === 10}
              aria-label="Un dé de plus"
              onClick={() => setCount((c) => c + 1)}
            >
              <Plus size={15} />
            </button>
          </div>
          <button className="brass-button" onClick={doRoll} disabled={busy}>
            <Dices size={16} />
            {busy ? "Les dés roulent…" : "Lancer " + count + "d" + chosen}
          </button>
        </div>
      </div>
    ),
    maps: (
      <div className="atlas">
        <div className="map-cards">
          {maps.map((m, i) => (
            <button
              key={m}
              disabled={seat !== 0 || busy}
              className={i === game.map ? "drawn" : ""}
              aria-pressed={i === game.map}
              onClick={async () => {
                if (!ensure()) return;
                setBusy(true);
                try {
                  await send("map", { map: i });
                  setFocus(null);
                } catch (e) {
                  notify((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <img
                alt=""
                src={"./art/" + ["valbrume", "gue", "cercle"][i] + ".webp"}
              />
              <span>{m}</span>
              <small>
                {i === game.map ? (
                  <>
                    <Check size={12} />
                    Sur la table
                  </>
                ) : seat === 0 ? (
                  "Déployer"
                ) : (
                  "En réserve"
                )}
              </small>
            </button>
          ))}
        </div>
        {seat !== 0 && <p>Le maître du jeu choisit le terrain.</p>}
      </div>
    ),
  };
  return (
    <main className="tavern" data-inspecting={focus ? "true" : "false"}>
      <Board
        game={game}
        seat={seat}
        ready={Boolean(remote)}
        focus={focus}
        locked={Boolean(panel)}
        onFocus={setFocus}
        onPeople={() => open("people")}
        move={async (token, x, y) => {
          await send("move", { token, x, y });
        }}
        changeFog={async (x, y, cover) => {
          await send("fog", { x, y, cover });
        }}
        moveActor={async (id, x, y) => {
          await send("actorMove", { id, x, y });
        }}
        notify={notify}
        content={accessories}
      />
      <div className="edge-shade" />
      <header className="session-hud" inert={!!focus}>
        <div className="campaign">
          <div className="masthead">
            <span className="mini-emblem">
              <Die n={20} />
            </span>
            Table des Brumes
          </div>
          <h1>{table.title}</h1>
        </div>
        <div className="session-actions">
          <button
            title="Outils de campagne"
            aria-label="Outils de campagne"
            onClick={() => open("tools")}
          >
            <BookOpen size={16} />
            <span>Grimoire</span>
          </button>
          <button
            className="party-link"
            title="La compagnie"
            onClick={() => open("people")}
          >
            <i className={connected ? "online" : ""} />
            <Users size={15} />
            {occupied}
            <span> / {heroes.length}</span>
          </button>
          <button
            aria-label="Inviter des joueurs"
            className="invite-friends"
            disabled={!remote}
            onClick={() => open("invite")}
          >
            <UserRoundPlus size={16} />
            <span>Inviter</span>
          </button>
          <button
            className="round-control"
            aria-label="Aide de jeu"
            title="Aide de jeu"
            onClick={() => open("help")}
          >
            <HelpCircle size={19} />
          </button>
        </div>
      </header>
      {error && (
        <div className="error-banner" role="alert">
          {error} <button onClick={() => location.reload()}>Reconnecter</button>
          {error.includes("introuvable") && (
            <button
              onClick={() => {
                localStorage.removeItem("brumes-derniere-salle");
                location.href = location.pathname;
              }}
            >
              Créer ma table
            </button>
          )}
        </div>
      )}
      {!focus && (
        <div className="identity-hud">
          <button
            className="seat-profile"
            onClick={() => open(seat < 0 ? "join" : "profile")}
          >
            <Avatar index={mine} />
            <span>
              <b>
                {seat < 0 ? (remote ? "Prendre place" : "À la table") : me.name}
              </b>
              <small>{seat < 0 ? status : me.role}</small>
            </span>
            <ChevronDown size={14} />
          </button>
          <button
            className="sound-control"
            aria-label={muted ? "Activer le son" : "Couper le son"}
            title={muted ? "Activer le son" : "Couper le son"}
            onClick={() => {
              localStorage.setItem("brumes-son", muted ? "oui" : "non");
              if (muted) clickSound();
              setMuted(!muted);
            }}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {panel && (
        <Dialog
          title={
            {
              people: "Les personnages",
              invite: "Inviter à la table",
              help: "Aide de jeu",
              profile: "Mon personnage",
              tools: "Grimoire de campagne",
              join: "Rejoindre la compagnie",
            }[panel]
          }
          onClose={close}
        >
          {panel === "invite" && (
            <>
              <p>
                Partage ce lien avec tes amis pour les retrouver dans la même
                salle.
              </p>
              <label className="field">
                Lien de la salle
                <input
                  ref={inputRef}
                  readOnly
                  value={inviteUrl}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <p className="note">
                <Shield size={17} />
                {online
                  ? "Le MJ autorise chaque adresse e-mail avant de partager le lien."
                  : "Autorise tes amis dans le menu Partager de Sites."}
              </p>
              {online && seat === 0 && (
                <form
                  className="invite-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = e.currentTarget;
                    try {
                      await send("invite", {
                        email: new FormData(f).get("email"),
                      });
                      f.reset();
                      notify("Adresse autorisée.");
                    } catch (err) {
                      notify((err as Error).message);
                    }
                  }}
                >
                  <label className="field">
                    Autoriser un ami
                    <input
                      required
                      type="email"
                      name="email"
                      placeholder="ami@exemple.fr"
                    />
                  </label>
                  <button className="primary">Autoriser</button>
                </form>
              )}
              {online &&
                seat === 0 &&
                table.invites.map((email) => (
                  <p key={email}>
                    {email}{" "}
                    <button
                      onClick={() =>
                        send("invite", { email, remove: true }).catch((e) =>
                          notify(e.message),
                        )
                      }
                    >
                      Retirer
                    </button>
                  </p>
                ))}
              <button className="primary" onClick={copy}>
                {copied ? <Check size={17} /> : <Clipboard size={17} />}{" "}
                {copied ? "Lien copié" : "Copier le lien"}
              </button>
            </>
          )}
          {panel === "tools" && (
            <CampaignTools
              game={game}
              seat={seat}
              send={send}
              online={online}
              room={room}
              gmNotes={table.gmNotes}
              onLobby={onLobby}
            />
          )}
          {panel === "people" && (
            <div className="character-list">
              {game.members.map((m, i) => (
                <div className="character" key={i}>
                  <Avatar index={i} />
                  <div>
                    <h3>{m.name}</h3>
                    <span>{m.role}</span>
                  </div>
                  <small>
                    {i === seat
                      ? "Vous"
                      : m.occupied
                        ? Date.now() - m.seen < 75000
                          ? "En ligne"
                          : "Absent"
                        : "Place libre"}
                  </small>
                </div>
              ))}
              <button
                className="primary"
                onClick={() => open(seat >= 0 ? "profile" : "join")}
              >
                {seat >= 0 ? "Modifier mon personnage" : "Prendre une place"}
              </button>
            </div>
          )}
          {(panel === "profile" || panel === "join") &&
            (panel === "join" && joinSeat < 0 ? (
              <p>
                Les huit places sont occupées. Tu peux suivre la partie en
                spectateur.
              </p>
            ) : (
              <form className="profile-form" onSubmit={submitProfile}>
                {panel === "join" ? (
                  <>
                    <p>Choisis un personnage pour prendre place à la table.</p>
                    <div className="seat-options">
                      {game.members.map(
                        (m, i) =>
                          !m.occupied && (
                            <button
                              key={i}
                              type="button"
                              className={joinSeat === i ? "seat-selected" : ""}
                              onClick={() => {
                                setJoinSeat(i);
                                setName(m.name);
                              }}
                            >
                              <Avatar index={i} />
                              {m.name}
                            </button>
                          ),
                      )}
                    </div>
                  </>
                ) : (
                  <div className="profile-summary">
                    <Avatar index={mine} />
                    <span>{me.role}</span>
                  </div>
                )}
                <label className="field">
                  Nom du personnage
                  <input
                    required
                    maxLength={28}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                {panel === "profile" && (
                  <label className="field">
                    Rôle ou classe
                    <input
                      required
                      maxLength={32}
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    />
                  </label>
                )}
                <button className="primary" disabled={busy}>
                  {panel === "join" ? "Prendre place" : "Enregistrer"}
                </button>
                {panel === "profile" && seat > 0 && (
                  <button
                    className="text-button"
                    type="button"
                    onClick={async () => {
                      try {
                        await send("leave");
                        close();
                        notify("Ta place est à nouveau libre.");
                      } catch (e) {
                        setModalError((e as Error).message);
                      }
                    }}
                  >
                    Libérer ma place
                  </button>
                )}
              </form>
            ))}
          {panel === "help" && (
            <div className="help-list">
              {[
                [
                  Users,
                  "Réunir la compagnie",
                  "Autorise tes amis sur Sites, puis envoie-leur le lien depuis « Inviter ». Chaque ami choisit une place et un nom.",
                ],
                [
                  Box,
                  "Explorer le plateau",
                  "Ta chaise détermine ton point de vue. Fais glisser la scène ou utilise les flèches pour tourner la tête. La molette rapproche le regard et le viseur le recentre.",
                ],
                [
                  BookOpen,
                  "Utiliser les objets",
                  "Ouvre le grimoire pour lire les événements et écrire à la compagnie. Touche les cartes pour consulter les terrains. Reposer ou Échap remet l’objet à sa place.",
                ],
                [
                  Map,
                  "Déplacer les pions",
                  "Clique sur ton pion, puis sur une case. Le maître du jeu contrôle tous les pions et peut changer la carte.",
                ],
                [
                  Dices,
                  "Lancer les dés",
                  "Touche la piste en bois devant toi, sélectionne un dé et une quantité, puis lance-les. Le résultat est partagé dans le journal de toute la compagnie.",
                ],
              ].map(([I, t, body]) => {
                const Icon = I as typeof Users;
                return (
                  <section key={String(t)}>
                    <Icon size={20} />
                    <div>
                      <h3>{String(t)}</h3>
                      <p>{String(body)}</p>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
          {modalError && (
            <p className="form-error" role="alert">
              {modalError}
            </p>
          )}
        </Dialog>
      )}
    </main>
  );
}
