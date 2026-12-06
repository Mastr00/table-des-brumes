export const heroes = [
  { name: "Aldric", role: "Maître du jeu", color: "#933c43", portrait: "mj" },
  { name: "Lyra", role: "Rôdeuse elfe", color: "#4e775d", portrait: "elfe" },
  { name: "Brom", role: "Guerrier nain", color: "#b0833c", portrait: "nain" },
  { name: "Sélène", role: "Magicienne", color: "#78648e", portrait: "mage" },
  { name: "Gaspard", role: "Barde", color: "#a65063", portrait: "mj" },
  { name: "Ysée", role: "Druidesse", color: "#438b87", portrait: "elfe" },
  { name: "Torvald", role: "Clerc", color: "#a18a48", portrait: "nain" },
  { name: "Néria", role: "Ensorceleuse", color: "#647bb0", portrait: "mage" },
];
export const maps = [
  "Les ruines de Valbrume",
  "Le gué des Brumes",
  "Le cercle des anciens",
];
export const sides = [4, 6, 8, 10, 12, 20];
export const abilities = [
  "Force",
  "Dextérité",
  "Constitution",
  "Intelligence",
  "Sagesse",
  "Charisme",
];
export const skills: [string, number][] = [
  ["Acrobaties", 1],
  ["Arcanes", 3],
  ["Athlétisme", 0],
  ["Discrétion", 1],
  ["Dressage", 4],
  ["Escamotage", 1],
  ["Histoire", 3],
  ["Intimidation", 5],
  ["Intuition", 4],
  ["Investigation", 3],
  ["Médecine", 4],
  ["Nature", 3],
  ["Perception", 4],
  ["Persuasion", 5],
  ["Religion", 3],
  ["Représentation", 5],
  ["Survie", 4],
  ["Tromperie", 5],
];
export type Member = {
  name: string;
  role: string;
  occupied: boolean;
  seen: number;
};
export type Position = { x: number; y: number };
export type Entry = {
  id: string;
  time: number;
  type: "event" | "message" | "roll";
  seat: number;
  text: string;
  total?: number;
  formula?: string;
};
export type Sheet = {
  level: number;
  hp: number;
  maxHp: number;
  temp: number;
  ac: number;
  speed: number;
  scores: number[];
  skills: number[];
  saves: number[];
  inventory: string;
  spells: string;
  conditions: string;
  notes: string;
  slots: number[];
  maxSlots: number[];
  deathWins: number;
  deathFails: number;
};
export type Actor = {
  id: string;
  name: string;
  mod: number;
  hp: number;
  ac: number;
  x: number;
  y: number;
};
export type Combat = {
  round: number;
  turn: number;
  order: { id: string; name: string; score: number }[];
};
export type Game = {
  members: Member[];
  tokens: Position[];
  map: number;
  log: Entry[];
  sheets: Sheet[];
  actors: Actor[];
  fog: number[][];
  combat: Combat;
  notes: string;
};
export type Stored = {
  game: Game;
  keys: (string | null)[];
  requests: string[];
  gmNotes?: string;
  invites?: string[];
};
export const initialTokens = [
  [3, 4],
  [7, 3],
  [5, 5],
  [8, 5],
  [2, 2],
  [5, 2],
  [9, 3],
  [8, 6],
];
export function sheet(): Sheet {
  return {
    level: 1,
    hp: 10,
    maxHp: 10,
    temp: 0,
    ac: 10,
    speed: 9,
    scores: [10, 10, 10, 10, 10, 10],
    skills: [],
    saves: [],
    inventory: "",
    spells: "",
    conditions: "",
    notes: "",
    slots: Array(9).fill(0),
    maxSlots: Array(9).fill(0),
    deathWins: 0,
    deathFails: 0,
  };
}
export const mod = (score: number) => Math.floor((score - 10) / 2);
export const prof = (level: number) => 2 + Math.floor((level - 1) / 4);
export function entry(type: Entry["type"], seat: number, text: string): Entry {
  return { id: crypto.randomUUID(), time: Date.now(), type, seat, text };
}
export function initialGame(): Game {
  return {
    members: heroes.map((h, i) => ({
      name: h.name,
      role: h.role,
      occupied: i === 0,
      seen: i === 0 ? Date.now() : 0,
    })),
    tokens: initialTokens.map(([x, y]) => ({ x, y })),
    map: 0,
    log: [],
    sheets: heroes.map(sheet),
    actors: [],
    fog: [[], [], []],
    combat: { round: 0, turn: 0, order: [] },
    notes: "",
  };
}
export function normalize(s: Stored) {
  const defaults = initialGame();
  for (let i = 0; i < heroes.length; i++) {
    s.game.members[i] ??= defaults.members[i];
    s.game.tokens[i] ??= defaults.tokens[i];
    s.keys[i] ??= null;
  }
  s.game.sheets ??= defaults.sheets;
  s.game.combat ??= defaults.combat;
  s.game.actors ??= [];
  s.game.fog ??= [[], [], []];
  s.game.notes ??= "";
  return s;
}
export function createState(key: string): Stored {
  const g = initialGame();
  g.log.push(entry("event", 0, "La campagne est ouverte."));
  return {
    game: g,
    keys: heroes.map((_, i) => (i === 0 ? key : null)),
    requests: [],
    gmNotes: "",
    invites: [],
  };
}
export function snapshot(
  s: Stored,
  uid: string,
  room: string,
  version: number,
) {
  const seat = s.keys.indexOf(uid);
  return {
    game:
      seat === 0
        ? s.game
        : {
            ...s.game,
            actors: s.game.actors.filter(
              (a) => !s.game.fog[s.game.map].includes(a.y * 12 + a.x),
            ),
          },
    room,
    seat,
    version,
    ...(seat === 0
      ? { gmNotes: s.gmNotes || "", invites: s.invites || [] }
      : {}),
  };
}
export class GameError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
const fail = (s: string): never => {
  throw new GameError(s);
};
const int = (n: unknown, min: number, max: number) => {
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max)
    throw new GameError("Valeur hors limites.");
  return n;
};
const str = (v: unknown, n: number) =>
  typeof v === "string" ? v.trim().slice(0, n) : "";
const name = (v: unknown) => str(v, 60) || fail("Indique un nom.");
const vec = (v: unknown, n: number, lo: number, hi: number) => {
  if (!Array.isArray(v) || v.length !== n)
    throw new GameError("Série de valeurs invalide.");
  return v.map((x) => int(x, lo, hi));
};
export function die(n: number) {
  const buf = new Uint32Array(1),
    limit = 2 ** 32 - (2 ** 32 % n);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return 1 + (buf[0] % n);
}
export function mutate(
  s: Stored,
  uid: string,
  p: Record<string, unknown>,
  confirmedEmail?: string,
) {
  normalize(s);
  const g = s.game;
  let seat = s.keys.indexOf(uid);
  const a = p.action;
  if (seat < 0 && a !== "join")
    throw new GameError("Cette campagne est réservée à ses membres.", 403);
  if (s.requests.includes(uid + "/" + p.requestId)) return;
  const event = (t: string) => g.log.push(entry("event", seat, t));
  const gm = () => {
    if (seat !== 0)
      throw new GameError("Cette commande est réservée au MJ.", 403);
  };
  const target = () => {
    const i = int(p.target ?? seat, 0, heroes.length - 1);
    if (seat !== 0 && seat !== i)
      throw new GameError("Cette fiche appartient à un autre joueur.", 403);
    return i;
  };
  const cell = () => ({ x: int(p.x, 0, 11), y: int(p.y, 0, 7) });
  if (a === "join" && seat < 0) {
    if (confirmedEmail !== undefined && !s.invites?.includes(confirmedEmail))
      throw new GameError(
        "Demande une invitation au MJ pour cette adresse.",
        403,
      );
    const i = int(p.seat, 1, heroes.length - 1);
    if (s.keys[i]) throw new GameError("Cette place est déjà prise.", 409);
    s.keys[i] = uid;
    seat = i;
    g.members[i].name = name(p.name);
    g.members[i].occupied = true;
    if (confirmedEmail)
      s.invites = s.invites?.filter((v) => v !== confirmedEmail);
    event(g.members[i].name + " rejoint la table.");
  } else
    switch (a) {
      case "join":
      case "ping":
        break;
      case "message": {
        const t = str(p.text, 500);
        if (!t) fail("Message vide.");
        g.log.push(entry("message", seat, t));
        break;
      }
      case "map":
        gm();
        g.map = int(p.map, 0, maps.length - 1);
        event("Carte déployée · " + maps[g.map]);
        break;
      case "profile":
        g.members[seat].name = name(p.name);
        g.members[seat].role = name(p.role);
        break;
      case "move": {
        const i = int(p.token, 0, heroes.length - 1);
        if (seat !== 0 && seat !== i)
          throw new GameError("Ce pion appartient à un autre joueur.", 403);
        g.tokens[i] = cell();
        break;
      }
      case "roll": {
        const d = int(p.die, 4, 20);
        if (!sides.includes(d)) fail("Dé inconnu.");
        const count = int(p.count, 1, 10),
          values = Array.from({ length: count }, () => die(d));
        g.log.push({
          ...entry("roll", seat, values.join(" + ")),
          formula: count + "d" + d,
          total: values.reduce((a, b) => a + b, 0),
        });
        break;
      }
      case "sheet": {
        const i = target(),
          x = p.sheet as Sheet;
        if (!x || typeof x !== "object") fail("Fiche invalide.");
        const maxHp = int(x.maxHp, 1, 9999),
          maxSlots = vec(x.maxSlots, 9, 0, 20);
        const picks = (a: unknown, max: number) => {
          if (!Array.isArray(a) || a.length > max + 1)
            throw new GameError("Maîtrises invalides.");
          return [...new Set(a.map((n) => int(n, 0, max)))];
        };
        g.sheets[i] = {
          level: int(x.level, 1, 20),
          maxHp,
          hp: int(x.hp, 0, maxHp),
          temp: int(x.temp, 0, 9999),
          ac: int(x.ac, 0, 99),
          speed: int(x.speed, 0, 300),
          scores: vec(x.scores, 6, 1, 30),
          saves: picks(x.saves, 5),
          skills: picks(x.skills, 17),
          inventory: str(x.inventory, 5000),
          spells: str(x.spells, 5000),
          notes: str(x.notes, 5000),
          conditions: str(x.conditions, 500),
          maxSlots,
          slots: vec(x.slots, 9, 0, 20).map((v, j) => Math.min(v, maxSlots[j])),
          deathWins: int(x.deathWins, 0, 3),
          deathFails: int(x.deathFails, 0, 3),
        };
        event("Fiche mise à jour · " + g.members[i].name);
        break;
      }
      case "test": {
        const i = target(),
          sh = g.sheets[i],
          ability = int(p.ability, 0, 5),
          mode = p.mode;
        if (!["normal", "avantage", "désavantage"].includes(String(mode)))
          fail("Mode de jet inconnu.");
        const skill =
            p.skill === undefined || p.skill === -1 ? -1 : int(p.skill, 0, 17),
          kind = String(p.kind);
        if (!["test", "sauvegarde", "attaque"].includes(kind))
          fail("Test inconnu.");
        const score = skill >= 0 ? skills[skill][1] : ability,
          rolls = [die(20)];
        if (mode !== "normal") rolls.push(die(20));
        const natural =
          mode === "avantage" ? Math.max(...rolls) : Math.min(...rolls);
        const trained =
          kind === "sauvegarde"
            ? sh.saves.includes(score)
            : skill >= 0
              ? sh.skills.includes(skill)
              : kind === "attaque" && p.trained === true;
        const bonus =
          mod(sh.scores[score]) +
          (trained ? prof(sh.level) : 0) +
          int(p.bonus ?? 0, -50, 50);
        const total = natural + bonus,
          dc = p.dc == null ? null : int(p.dc, 0, 99);
        const label =
          skill >= 0 ? skills[skill][0] : kind + " de " + abilities[score];
        const result =
          kind === "attaque" && natural === 20
            ? " · critique"
            : kind === "attaque" && natural === 1
              ? " · échec automatique"
              : dc === null
                ? ""
                : total >= dc
                  ? " · réussite"
                  : " · échec";
        event(
          g.members[i].name +
            " · " +
            label +
            " · " +
            mode +
            " [" +
            rolls.join(", ") +
            "] " +
            (bonus >= 0 ? "+" : "") +
            bonus +
            " = " +
            total +
            (dc === null ? "" : " / " + dc) +
            result,
        );
        break;
      }
      case "vitals": {
        const i = target(),
          sh = g.sheets[i],
          amount = int(p.amount, 0, 9999);
        if (p.kind === "soin") {
          if (sh.deathFails >= 3)
            fail(
              "Ce personnage est mort. Le MJ peut modifier sa fiche après une résurrection.",
            );
          sh.hp = Math.min(sh.maxHp, sh.hp + amount);
          if (sh.hp > 0) sh.deathWins = sh.deathFails = 0;
        } else if (p.kind === "dégâts") {
          const absorbed = Math.min(sh.temp, amount);
          sh.temp -= absorbed;
          const damage = amount - absorbed,
            oldHp = sh.hp;
          if (damage > 0 && oldHp === 0) {
            if (sh.deathWins >= 3) {
              sh.deathWins = 0;
              sh.deathFails = 0;
            }
            sh.deathFails = Math.min(
              3,
              sh.deathFails + (p.critical === true ? 2 : 1),
            );
          }
          if (damage - oldHp >= sh.maxHp) sh.deathFails = 3;
          sh.hp = Math.max(0, oldHp - damage);
        } else if (p.kind === "temporaires")
          sh.temp = Math.max(sh.temp, amount);
        else fail("Effet inconnu.");
        event(
          g.members[i].name +
            " · " +
            p.kind +
            " " +
            amount +
            " · " +
            sh.hp +
            " PV",
        );
        break;
      }
      case "slot": {
        const sh = g.sheets[target()],
          n = int(p.level, 1, 9) - 1;
        if (sh.slots[n] <= 0) fail("Aucun emplacement disponible.");
        sh.slots[n]--;
        event("Emplacement de sort dépensé · niveau " + (n + 1));
        break;
      }
      case "notes": {
        if (p.private) {
          gm();
          s.gmNotes = str(p.text, 16000);
        } else g.notes = str(p.text, 16000);
        break;
      }
      case "invite": {
        gm();
        const email = str(p.email, 254).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          fail("Adresse e-mail invalide.");
        s.invites ??= [];
        if (p.remove) s.invites = s.invites.filter((v) => v !== email);
        else if (!s.invites.includes(email)) {
          if (s.invites.length >= 100)
            fail("Limite de 100 invitations actives.");
          s.invites.push(email);
        }
        break;
      }
      case "fog": {
        gm();
        const { x, y } = cell();
        const n = y * 12 + x;
        const hidden = new Set(g.fog[g.map]);
        if (p.cover === true) hidden.add(n);
        else if (p.cover === false) hidden.delete(n);
        else fail("État du brouillard invalide.");
        g.fog[g.map] = [...hidden];
        break;
      }
      case "deathSave": {
        const i = target(),
          sh = g.sheets[i];
        if (sh.hp !== 0 || sh.deathFails >= 3 || sh.deathWins >= 3)
          fail("Ce personnage ne fait pas de sauvegarde contre la mort.");
        const roll = die(20);
        if (roll === 20) {
          sh.hp = 1;
          sh.deathWins = 0;
          sh.deathFails = 0;
        } else if (roll >= 10) sh.deathWins++;
        else sh.deathFails = Math.min(3, sh.deathFails + (roll === 1 ? 2 : 1));
        event(
          g.members[i].name +
            " · Sauvegarde contre la mort : " +
            roll +
            " · " +
            (sh.hp
              ? "reprend 1 PV"
              : sh.deathFails === 3
                ? "mort"
                : sh.deathWins === 3
                  ? "stable"
                  : sh.deathWins + " réussites, " + sh.deathFails + " échecs"),
        );
        break;
      }
      case "actorMove": {
        gm();
        const actor = g.actors.find((v) => v.id === p.id);
        if (!actor) throw new GameError("Créature inconnue.");
        Object.assign(actor, cell());
        break;
      }
      case "actor": {
        gm();
        const id = str(p.id, 60);
        let actor = g.actors.find((v) => v.id === id);
        if (!actor && p.remove) fail("Créature inconnue.");
        if (p.remove) {
          g.actors = g.actors.filter((v) => v.id !== id);
          break;
        }
        const data = {
          name: name(p.name),
          mod: int(p.mod, -20, 20),
          hp: int(p.hp, 0, 9999),
          ac: int(p.ac, 0, 99),
          ...cell(),
        };
        if (actor) Object.assign(actor, data);
        else {
          if (g.actors.length >= 32) fail("Limite de 32 créatures.");
          g.actors.push({ id: crypto.randomUUID(), ...data });
        }
        break;
      }
      case "combat": {
        gm();
        const c = g.combat;
        if (p.step === "start") {
          const order = g.members
            .flatMap((m, i) =>
              i > 0 && m.occupied
                ? [
                    {
                      id: "seat" + i,
                      name: m.name,
                      score: die(20) + mod(g.sheets[i].scores[1]),
                    },
                  ]
                : [],
            )
            .concat(
              g.actors.map((m) => ({
                id: m.id,
                name: m.name,
                score: die(20) + m.mod,
              })),
            );
          if (!order.length)
            fail("Ajoute une créature ou un joueur au combat.");
          c.order = order.sort((a, b) => b.score - a.score);
          c.turn = 0;
          c.round = 1;
          event(
            "Initiative · " +
              c.order.map((t) => t.name + " " + t.score).join(", "),
          );
        } else if (p.step === "next" && c.round) {
          c.turn = (c.turn + 1) % c.order.length;
          if (!c.turn) c.round++;
          event("Round " + c.round + " · " + c.order[c.turn].name);
        } else if (p.step === "end") {
          g.combat = { round: 0, turn: 0, order: [] };
          event("Fin du combat.");
        } else fail("Combat inactif.");
        break;
      }
      case "leave": {
        if (seat === 0) fail("Le maître du jeu conserve sa place.");
        event(g.members[seat].name + " quitte la table.");
        g.members[seat] = initialGame().members[seat];
        g.sheets[seat] = sheet();
        s.keys[seat] = null;
        break;
      }
      default:
        fail("Action inconnue.");
    }
  if (s.keys[seat]) g.members[seat].seen = Date.now();
  s.requests = [...s.requests.slice(-127), uid + "/" + p.requestId];
}
