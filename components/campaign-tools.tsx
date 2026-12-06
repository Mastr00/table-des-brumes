import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  abilities,
  skills,
  mod,
  prof,
  type Game,
  type Sheet,
  type Actor,
  type Entry,
} from "../lib/game";
import { cloud } from "../lib/cloud";

type Send = (
  action: string,
  data?: Record<string, unknown>,
) => Promise<unknown>;
type Props = {
  game: Game;
  seat: number;
  send: Send;
  room: string;
  gmNotes: string;
  online: boolean;
  onLobby?: () => void;
};
const pdf = "./regles/srd-5.2.1-fr.pdf";
const signs = (v: number) => (v >= 0 ? "+" + v : String(v));
const cellName = (x: number, y: number) =>
  String.fromCharCode(65 + x) + (y + 1);
const cells = Array.from({ length: 96 }, (_, i) => (
  <option key={i} value={i}>
    {cellName(i % 12, Math.floor(i / 12))}
  </option>
));
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="kit-field">
      {label}
      {children}
    </label>
  );
}
function RuleBook() {
  const [pages, setPages] = useState<string[]>([]);
  const [entries, setEntries] = useState<[string, number][]>([]),
    [query, setQuery] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("./regles/recherche.json")
      .then((r) => r.json())
      .then((x) => setPages(x as string[]))
      .catch(() => setFailed(true));
    fetch("./regles/sommaire.json")
      .then((r) => r.json())
      .then((x) => setEntries(x as [string, number][]))
      .catch(() => setFailed(true));
  }, []);
  const fold = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const found = entries.filter(([t]) => fold(t).includes(fold(query)));
  const q = fold(query.trim());
  const matches =
    q.length < 2
      ? []
      : pages.flatMap((page, i) => {
          const ix = fold(page).indexOf(q);
          return ix < 0
            ? []
            : [
                {
                  page: i + 1,
                  snippet: page.slice(Math.max(0, ix - 28), ix + 80),
                },
              ];
        });
  return (
    <>
      <h3>Règles de la cinquième édition</h3>
      <a className="kit-link" href={pdf} target="_blank" rel="noreferrer">
        Ouvrir le SRD 5.2.1 intégral en français ↗
      </a>
      <Field label="Chercher une règle, un sort ou une créature">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Initiative, conditions, sorts…"
        />
      </Field>
      <div className="rule-list">
        {found.map(([t, p], i) => (
          <a key={i} href={pdf + "#page=" + p} target="_blank" rel="noreferrer">
            {t}
            <small>p. {p}</small>
          </a>
        ))}
        {matches.map((m) => (
          <a
            key={"p" + m.page}
            href={pdf + "#page=" + m.page}
            target="_blank"
            rel="noreferrer"
          >
            <span>{m.snippet}…</span>
            <small>p. {m.page}</small>
          </a>
        ))}
        {!found.length && !matches.length && (
          <p>
            {failed
              ? "Le PDF intégral reste accessible ci-dessus."
              : entries.length
                ? "Aucune rubrique trouvée."
                : "Chargement du sommaire…"}
          </p>
        )}
      </div>
      <details>
        <summary>Licence et attribution</summary>
        <p>
          Cette œuvre inclut du matériel issu du System Reference Document 5.2.1
          (« SRD 5.2.1 ») de Wizards of the Coast LLC, disponible à l’adresse{" "}
          <a href="https://www.dndbeyond.com/srd">
            https://www.dndbeyond.com/srd
          </a>
          . Le SRD 5.2.1 est régi par la Licence Creative Commons Attribution
          4.0 International, disponible à l’adresse{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/legalcode">
            https://creativecommons.org/licenses/by/4.0/legalcode
          </a>
          .
        </p>
        <p>Le sommaire a été indexé pour cette table.</p>
      </details>
    </>
  );
}
function SheetEditor({
  initial,
  save,
}: {
  initial: Sheet;
  save: (s: Sheet) => void;
}) {
  const [s, set] = useState<Sheet>(() => structuredClone(initial));
  const field = (k: keyof Sheet, v: unknown) => set({ ...s, [k]: v });
  const num = (
    k:
      | "level"
      | "hp"
      | "maxHp"
      | "temp"
      | "ac"
      | "speed"
      | "deathWins"
      | "deathFails",
    label: string,
    min: number,
    max: number,
  ) => (
    <Field key={k} label={label}>
      <input
        type="number"
        min={min}
        max={max}
        required
        value={s[k]}
        onChange={(e) => field(k, e.target.valueAsNumber || 0)}
      />
    </Field>
  );
  const list = (k: "skills" | "saves", i: number) =>
    field(k, s[k].includes(i) ? s[k].filter((v) => v !== i) : [...s[k], i]);
  const vector = (k: "scores" | "slots" | "maxSlots", i: number, n: number) =>
    field(
      k,
      s[k].map((v, j) => (j === i ? n : v)),
    );
  return (
    <form
      className="kit-form"
      onSubmit={(e) => {
        e.preventDefault();
        save(s);
      }}
    >
      <div className="kit-grid">
        {num("level", "Niveau", 1, 20)}
        {num("hp", "PV actuels", 0, s.maxHp)}
        {num("maxHp", "PV maximum", 1, 9999)}
        {num("temp", "PV temporaires", 0, 9999)}
        {num("ac", "Classe d’armure", 0, 99)}
        {num("speed", "Vitesse (m)", 0, 300)}
      </div>
      <div className="kit-grid">
        {abilities.map((a, i) => (
          <Field key={a} label={a + " (" + signs(mod(s.scores[i])) + ")"}>
            <input
              type="number"
              min="1"
              max="30"
              value={s.scores[i]}
              onChange={(e) => vector("scores", i, e.target.valueAsNumber || 1)}
            />
          </Field>
        ))}
      </div>
      <details>
        <summary>Maîtrises · bonus {signs(prof(s.level))}</summary>
        <h4>Jets de sauvegarde</h4>
        <div className="check-list">
          {abilities.map((a, i) => (
            <label key={a}>
              <input
                type="checkbox"
                checked={s.saves.includes(i)}
                onChange={() => list("saves", i)}
              />
              {a}
            </label>
          ))}
        </div>
        <h4>Compétences</h4>
        <div className="check-list">
          {skills.map(([a], i) => (
            <label key={a}>
              <input
                type="checkbox"
                checked={s.skills.includes(i)}
                onChange={() => list("skills", i)}
              />
              {a}
            </label>
          ))}
        </div>
      </details>
      <details>
        <summary>Équipement, magie et états</summary>
        {(
          [
            ["inventory", "Inventaire et monnaie"],
            ["spells", "Grimoire et sorts préparés"],
            ["conditions", "États et concentration"],
            ["notes", "Historique et notes de personnage"],
          ] as const
        ).map(([k, l]) => (
          <Field key={k} label={l}>
            <textarea
              maxLength={k === "conditions" ? 500 : 5000}
              value={s[k]}
              onChange={(e) => field(k, e.target.value)}
            />
          </Field>
        ))}
        <h4>Emplacements par niveau</h4>
        <div className="slot-grid">
          {s.maxSlots.map((n, i) => (
            <div key={i}>
              <b>Niv. {i + 1}</b>
              <Field label="Restants">
                <input
                  type="number"
                  min="0"
                  max={n}
                  value={s.slots[i]}
                  onChange={(e) =>
                    vector("slots", i, e.target.valueAsNumber || 0)
                  }
                />
              </Field>
              <Field label="Maximum">
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={n}
                  onChange={(e) =>
                    vector("maxSlots", i, e.target.valueAsNumber || 0)
                  }
                />
              </Field>
            </div>
          ))}
        </div>
        <div className="kit-grid">
          {num("deathWins", "Sauvegardes contre la mort réussies", 0, 3)}
          {num("deathFails", "Échecs", 0, 3)}
        </div>
      </details>
      <button className="primary">Enregistrer la fiche</button>
    </form>
  );
}
function ActorEditor({
  actor,
  run,
}: {
  actor?: Actor;
  run: (a: string, d: Record<string, unknown>) => Promise<boolean>;
}) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f),
      cell = Number(d.get("cell"));
    if (
      (await run("actor", {
        id: actor?.id,
        name: d.get("name"),
        hp: Number(d.get("hp")),
        ac: Number(d.get("ac")),
        mod: Number(d.get("mod")),
        x: cell % 12,
        y: Math.floor(cell / 12),
      })) &&
      !actor
    )
      f.reset();
  }
  return (
    <form onSubmit={submit} className="kit-form">
      <Field label="Nom de la créature">
        <input name="name" required maxLength={60} defaultValue={actor?.name} />
      </Field>
      <div className="kit-grid">
        {(
          [
            ["hp", "PV", actor?.hp ?? 7, 0, 9999],
            ["ac", "CA", actor?.ac ?? 12, 0, 99],
            ["mod", "Mod. d’initiative", actor?.mod ?? 1, -20, 20],
          ] as const
        ).map(([k, t, n, min, max]) => (
          <Field key={k} label={t}>
            <input
              name={k}
              type="number"
              required
              min={min}
              max={max}
              defaultValue={n}
            />
          </Field>
        ))}
        <Field label="Case">
          <select name="cell" defaultValue={actor ? actor.y * 12 + actor.x : 4}>
            {cells}
          </select>
        </Field>
      </div>
      <div className="kit-actions">
        <button className="primary">
          {actor ? "Modifier la créature" : "Placer la créature"}
        </button>
        {actor && (
          <button
            type="button"
            onClick={() => run("actor", { id: actor.id, remove: true })}
          >
            Retirer du plateau
          </button>
        )}
      </div>
    </form>
  );
}
function Notes({
  initial,
  label,
  save,
}: {
  initial: string;
  label: string;
  save: (s: string) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(String(new FormData(e.currentTarget).get("notes")));
      }}
    >
      <Field label={label}>
        <textarea
          name="notes"
          maxLength={16000}
          rows={6}
          defaultValue={initial}
        />
      </Field>
      <button className="primary">Enregistrer les notes</button>
    </form>
  );
}
export function CampaignTools({
  game,
  seat,
  send,
  room,
  gmNotes,
  online,
  onLobby,
}: Props) {
  const [tab, setTab] = useState("Fiche"),
    [target, setTarget] = useState(Math.max(0, seat)),
    [edit, setEdit] = useState(false),
    [feedback, setFeedback] = useState(""),
    [kind, setKind] = useState("test"),
    [spec, setSpec] = useState("a0");
  const [history, setHistory] = useState<{ seq: number; event: Entry }[]>([]),
    [end, setEnd] = useState(false),
    [loading, setLoading] = useState(false);
  const sh = game.sheets[target],
    c = game.combat;
  async function run(a: string, data: Record<string, unknown>) {
    try {
      await send(a, data);
      setFeedback("Enregistré.");
      return true;
    } catch (e) {
      setFeedback((e as Error).message);
      return false;
    }
  }
  async function older() {
    if (loading) return;
    setLoading(true);
    try {
      const rows = await cloud<{ seq: number; event: Entry }[]>("history", {
        room,
        before: history.at(-1)?.seq,
      });
      setHistory([...history, ...rows]);
      setEnd(rows.length < 80);
    } catch (e) {
      setFeedback((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  function migrate() {
    try {
      sessionStorage.setItem("brumes-import", JSON.stringify(game));
      location.href = location.pathname + "?importer=1";
    } catch {
      setFeedback("La copie locale de cette campagne a échoué.");
    }
  }
  return (
    <div className="kit">
      <nav aria-label="Outils du grimoire">
        {["Fiche", "Jets", "Combat", "Mémoire", "Règles"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t);
              setFeedback("");
              setEdit(false);
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      {(tab === "Fiche" || tab === "Jets") && (
        <Field label="Personnage">
          <select
            value={target}
            disabled={seat !== 0}
            onChange={(e) => {
              setTarget(+e.target.value);
              setEdit(false);
            }}
          >
            {game.members.map((m, i) => (
              <option key={i} value={i}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {tab === "Fiche" &&
        sh &&
        (edit ? (
          <SheetEditor
            key={target}
            initial={sh}
            save={async (s) => {
              if (await run("sheet", { target, sheet: s })) setEdit(false);
            }}
          />
        ) : (
          <>
            <div className="sheet-stats">
              <span>
                <small>Niveau</small>
                <b>{sh.level}</b>
              </span>
              <span>
                <small>Points de vie</small>
                <b>
                  {sh.hp} / {sh.maxHp}
                </b>
              </span>
              <span>
                <small>Armure</small>
                <b>{sh.ac}</b>
              </span>
              <span>
                <small>Maîtrise</small>
                <b>{signs(prof(sh.level))}</b>
              </span>
            </div>
            <div className="ability-strip">
              {abilities.map((a, i) => (
                <span key={a}>
                  {a.slice(0, 3)} <b>{signs(mod(sh.scores[i]))}</b>
                </span>
              ))}
            </div>
            <button onClick={() => setEdit(true)} disabled={seat < 0}>
              Modifier la fiche
            </button>
            <h3>Points de vie</h3>
            <form
              className="kit-actions"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run("vitals", {
                  target,
                  kind: f.get("kind"),
                  amount: Number(f.get("amount")),
                  critical: f.get("critical") === "on",
                });
              }}
            >
              <select aria-label="Effet" name="kind">
                <option>dégâts</option>
                <option>soin</option>
                <option>temporaires</option>
              </select>
              <input
                name="amount"
                aria-label="Quantité de PV"
                type="number"
                min={0}
                max={9999}
                defaultValue={1}
                required
              />
              <label>
                <input type="checkbox" name="critical" /> Critique
              </label>
              <button className="primary">Appliquer</button>
            </form>
            <p>
              {sh.temp} PV temporaires · Vitesse {sh.speed} m
            </p>
            {sh.hp === 0 && (
              <button
                disabled={sh.deathFails >= 3 || sh.deathWins >= 3}
                onClick={() => run("deathSave", { target })}
              >
                Sauvegarde contre la mort · {sh.deathWins} réussites /{" "}
                {sh.deathFails} échecs
              </button>
            )}
            {sh.conditions && <p>États · {sh.conditions}</p>}
            {sh.maxSlots.some(Boolean) && (
              <>
                <h3>Emplacements de sorts</h3>
                <div className="kit-actions">
                  {sh.maxSlots.map(
                    (n, i) =>
                      n > 0 && (
                        <button
                          key={i}
                          disabled={!sh.slots[i]}
                          onClick={() => run("slot", { level: i + 1, target })}
                        >
                          Niv. {i + 1} · {sh.slots[i]}/{n}
                        </button>
                      ),
                  )}
                </div>
              </>
            )}
            {[
              ["Inventaire", sh.inventory],
              ["Sorts", sh.spells],
              ["Notes", sh.notes],
            ].map(
              ([l, v]) =>
                v && (
                  <details key={l}>
                    <summary>{l}</summary>
                    <p className="keep-lines">{v}</p>
                  </details>
                ),
            )}
          </>
        ))}
      {tab === "Jets" && (
        <form
          className="kit-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              skill = spec.startsWith("s") ? +spec.slice(1) : -1;
            run("test", {
              target,
              kind,
              ability: skill >= 0 ? skills[skill][1] : +spec.slice(1),
              skill,
              mode: f.get("mode"),
              trained: f.get("trained") === "on",
              bonus: Number(f.get("bonus")),
              dc: f.get("dc") ? Number(f.get("dc")) : null,
            });
          }}
        >
          <div className="kit-grid">
            <Field label="Jet de d20">
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  setSpec("a0");
                }}
              >
                <option value="test">Test de caractéristique</option>
                <option value="sauvegarde">Jet de sauvegarde</option>
                <option value="attaque">Jet d’attaque</option>
              </select>
            </Field>
            <Field label="Caractéristique ou compétence">
              <select value={spec} onChange={(e) => setSpec(e.target.value)}>
                {abilities.map((a, i) => (
                  <option key={a} value={"a" + i}>
                    {a}
                  </option>
                ))}
                {kind === "test" &&
                  skills.map(([s], i) => (
                    <option key={s} value={"s" + i}>
                      {s}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Circonstances">
              <select name="mode">
                <option>normal</option>
                <option>avantage</option>
                <option>désavantage</option>
              </select>
            </Field>
            <Field label="Bonus supplémentaire">
              <input
                name="bonus"
                type="number"
                min={-50}
                max={50}
                defaultValue={0}
              />
            </Field>
            <Field
              label={
                kind === "attaque"
                  ? "CA de la cible (facultatif)"
                  : "DD (facultatif)"
              }
            >
              <input name="dc" type="number" min={0} max={99} />
            </Field>
          </div>
          {kind === "attaque" && (
            <label>
              <input type="checkbox" name="trained" /> Attaque maîtrisée
            </label>
          )}
          <button className="primary" disabled={seat < 0}>
            Lancer le test
          </button>
          <div className="kit-latest" aria-live="polite">
            {
              [...game.log]
                .reverse()
                .find((e) => e.type === "event" && e.text.includes(" ["))?.text
            }
          </div>
        </form>
      )}
      {tab === "Combat" && (
        <>
          <h3>{c.round ? "Round " + c.round : "Initiative"}</h3>
          {c.round > 0 ? (
            <ol className="turns">
              {c.order.map((t, i) => (
                <li key={t.id} className={i === c.turn ? "current" : ""}>
                  {t.name} · {t.score}
                  {i === c.turn ? " · À jouer" : ""}
                </li>
              ))}
            </ol>
          ) : (
            <p>
              Le MJ lance l’initiative pour les aventuriers présents et les
              créatures sur la carte.
            </p>
          )}
          {seat === 0 && (
            <div className="kit-actions">
              {!c.round ? (
                <button
                  className="primary"
                  onClick={() => run("combat", { step: "start" })}
                >
                  Lancer l’initiative
                </button>
              ) : (
                <>
                  <button
                    className="primary"
                    onClick={() => run("combat", { step: "next" })}
                  >
                    Tour suivant
                  </button>
                  <button onClick={() => run("combat", { step: "end" })}>
                    Fin du combat
                  </button>
                </>
              )}
            </div>
          )}
          <h3>Créatures sur le plateau</h3>
          {game.actors.map((a) => (
            <details key={a.id}>
              <summary>
                {a.name} · {cellName(a.x, a.y)} · {a.hp} PV
              </summary>
              {seat === 0 ? (
                <ActorEditor actor={a} run={run} />
              ) : (
                <p>CA {a.ac}</p>
              )}
            </details>
          ))}
          {seat === 0 && (
            <details>
              <summary>Ajouter une créature</summary>
              <ActorEditor run={run} />
            </details>
          )}
        </>
      )}
      {tab === "Mémoire" && (
        <>
          <Notes
            key={room + "shared"}
            label="Carnet partagé de la campagne"
            initial={game.notes}
            save={(text) => run("notes", { text })}
          />
          {seat === 0 && (
            <details>
              <summary>Notes secrètes du MJ</summary>
              <Notes
                label="Visibles uniquement par le MJ"
                initial={gmNotes}
                save={(text) => run("notes", { private: true, text })}
              />
            </details>
          )}
          {online && (
            <details>
              <summary>Archives du journal</summary>
              {history.map(({ seq, event }) => (
                <p key={seq}>
                  <small>{new Date(event.time).toLocaleString("fr-FR")}</small>{" "}
                  · {event.text}
                  {event.formula ? " = " + event.total : ""}
                </p>
              ))}
              {!end && (
                <button disabled={loading} onClick={older}>
                  {history.length
                    ? "Entrées plus anciennes"
                    : "Lire les archives"}
                </button>
              )}
            </details>
          )}
          {online ? (
            <button onClick={onLobby}>Retour à mes campagnes</button>
          ) : seat === 0 ? (
            <button onClick={migrate}>
              Copier cette salle dans mon compte Supabase
            </button>
          ) : (
            <a href="./">Mes campagnes en ligne</a>
          )}
        </>
      )}
      {tab === "Règles" && <RuleBook />}
      {feedback && (
        <p role="status" className="kit-feedback">
          {feedback}
        </p>
      )}
    </div>
  );
}
