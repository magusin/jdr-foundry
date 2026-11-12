// tools/simulation/boss-contre-groupe.mjs
//
// Un boss contre un groupe de 4 personnages ÉQUIPÉS, aux dés, sur plusieurs niveaux.
//
//   node tools/simulation/boss-contre-groupe.mjs [combats par case, défaut 600]
//
// Ce qui est RÉEL (code du système, non recopié) : le calcul des stats de chaque personnage
// à partir de son équipement et de ses états (prepareDerivedData), le seuil de touché
// (computeTN, esquive comprise), les dégâts encaissés (armure puis résistance élémentaire),
// l'épuisement par la fatigue, les plages et capacités du boss (archétype × thème).
//
// Ce qui est une HYPOTHÈSE de ce fichier, à adapter à ta table :
//   - les quatre personnages (ROLES + buildPJ) : stats, PV et armure suivent la table du
//     groupe de référence de GUIDE_PROGRESSION.md §1, réparties par rôle ;
//   - leurs attaques (mêmes dégâts moyens que cette table), le sort de soin du clerc
//     (≈ 0,8 × dégâts d'une attaque + 2 PV pour 2 mana), la brûlure du mage ;
//   - la tactique : soigner sous 50 % PV, potion sous 35 %, souffler avant l'épuisement,
//     se mettre en garde le tour où la capacité spéciale tombe, frapper l'élément faible.
// Non modélisé : déplacements et portées, couverture, agonie, sbires autour du boss.
import { makeMonster, ROOT } from "./moteur.mjs";
const { RPGActor } = await import(ROOT + "module/documents/actor.js");
const C = await import(ROOT + "module/rules/combat.js");
const A = await import(ROOT + "module/rules/monster-archetypes.js");
const V = await import(ROOT + "module/rules/item-value.js");
const DT = await import(ROOT + "module/rules/damage-types.js");

export const SET = { peseeGroupeTaille: 3, peseeDegatsAttaque: 7, peseeRegenGroupe: 1, peseeNiveauGroupe: 1 };   // réglages du monde simulés (défauts)
game.settings.get = (ns, k) => { if (k in SET) return SET[k]; throw new Error("unset"); };

const d = (n) => 1 + Math.floor(Math.random() * n);
const parse = (e) => { const m = String(e).match(/^(\d+)d(\d+)$/); return m ? [+m[1], +m[2]] : [0, 0]; };
const roll = (e) => { const [n, f] = parse(e); let t = 0; for (let i = 0; i < n; i++) t += d(f); return t; };
const maxOf = (e) => { const [n, f] = parse(e); return n * f; };

// ── Les quatre rôles : multiples de la principale de référence du niveau ──
const ROLES = {
  guerrier: { st: { force: 1.3, intelligence: 0.6, dexterite: 1.0, acuite: 0.8, endurance: 1.3 }, arm: 1.4, res: 0.8, pv: 1.1 },
  voleur:   { st: { force: 1.0, intelligence: 0.8, dexterite: 1.4, acuite: 1.0, endurance: 0.8 }, arm: 1.0, res: 0.9, pv: 1.0 },
  mage:     { st: { force: 0.7, intelligence: 1.4, dexterite: 0.8, acuite: 1.3, endurance: 0.8 }, arm: 0.5, res: 1.3, pv: 0.9 },
  clerc:    { st: { force: 0.8, intelligence: 1.1, dexterite: 0.8, acuite: 1.2, endurance: 1.1 }, arm: 0.9, res: 1.1, pv: 1.0 }
};

// Comme Foundry : chaque recalcul repart des données SOURCE (jamais du résultat précédent), en ne
// conservant que l'état courant (PV, mana, fatigue, états). Sans ça la régén s'auto-alimente.
function prep(a) {
  if (a._src) { const cur = a.system; const s = structuredClone(a._src);
    if (cur?.ressources?.pv?.valeur != null) { s.ressources.pv.valeur = cur.ressources.pv.valeur; }
    if (cur?.ressources?.mana?.valeur != null && s.ressources.mana) s.ressources.mana.valeur = cur.ressources.mana.valeur;
    if (cur?.ressources?.fatigue) s.ressources.fatigue = { valeur: cur.ressources.fatigue.valeur, max: 10 };
    s.etatsActifs = cur?.etatsActifs ?? [];
    a.system = s; }
  a.prepareDerivedData(); return a; }

export function buildPJ(role, lvl, potions = 0) {
  const R = V.partyRefFor(lvl), def = ROLES[role], ref = R.dexterite, D = R.damagePerHit;
  const principales = Object.fromEntries(Object.entries(def.st).map(([k, m]) => [k, Math.max(0, Math.round(ref * m) - lvl)]));
  const effEnd = principales.endurance + lvl, effFor = principales.force + lvl, effInt = principales.intelligence + lvl;
  const S = A.scoreForPct(R.reductionPct);                     // score total visé par le guide
  const items = [
    { type: "armor", name: "Armure", system: { equipe: true, emplacement: "torse", poids: 0, bonus: {
        scoreArmure: Math.max(0, Math.round(S * def.arm) - Math.floor(effEnd / 3)),
        scoreResistance: Math.max(0, Math.round(S * def.res) - Math.floor(effEnd / 3)),
        ...(role === "guerrier" ? { armureFixe: lvl >= 8 ? 2 : lvl >= 3 ? 1 : 0, vitesse: -1 } : {}) } } }
  ];
  if (role === "guerrier") items.push({ type: "armor", name: "Bouclier", system: { equipe: true, emplacement: "mainGauche", poids: 0, bonus: { esquive: 1, scoreArmure: Math.round(S * 0.1) } } });
  if (role === "voleur" && lvl >= 5) items.push({ type: "relic", name: "Amulette du duelliste", system: { equipe: true, poids: 0, bonus: { toucherPhysique: 1 } } });
  if (role === "mage" && lvl >= 5) items.push({ type: "relic", name: "Focalisateur", system: { equipe: true, poids: 0, bonus: { toucherMagique: 1 } } });
  if (role === "clerc" && lvl >= 5) items.push({ type: "relic", name: "Anneau de vigueur", system: { equipe: true, poids: 0, bonus: { pvMax: 5 } } });

  const src = {
    niveau: lvl, principales, defenses: { armureFixe: 0, resistanceFixe: 0, scoreArmure: 0, scoreResistance: 0 },
    base: { pvMax: Math.round(R.pv * def.pv) - Math.floor(effEnd / 5) }, regeneration: { pv: 1, mana: 1 },
    ressources: { pv: { valeur: null, max: null }, mana: { valeur: null, max: null }, fatigue: { valeur: 0, max: 10 } }, etatsActifs: [] };
  const a = new RPGActor({ type: "character", name: role, id: role, items, system: structuredClone(src) });
  a._src = src; a.prepareDerivedData();

  // Attaques : mêmes moyennes brutes que la table du guide (D = dégâts par attaque du niveau).
  const mk = (avg, stat, effStat, extra = {}) => { const dd = A.diceForAverage(Math.max(1, avg - Math.floor(effStat / 10)));
    return { dice: dd.dice, flat: dd.flat, stat, per: 10, ...extra }; };
  const kit = {
    guerrier: { main: { name: "Épée", livraison: "physique", weapon: true, ...mk(D * 0.85, "force", effFor) } },
    voleur:   { main: { name: "Deux lames", livraison: "physique", weapon: true, ...mk(D, "force", effFor) } },
    mage:     { main: { name: "Trait de feu", livraison: "magique", tag: "feu", mana: 1, ...mk(D, "intelligence", effInt),
                        dot: { label: "Brûlure", tag: "feu", perTick: Math.max(1, Math.round(D * 0.15)), duration: 2 } },
                alt:  { name: "Trait de givre", livraison: "magique", tag: "glace", mana: 1, ...mk(D, "intelligence", effInt) } },
    clerc:    { main: { name: "Masse", livraison: "physique", weapon: true, ...mk(D * 0.6, "force", effFor) },
                heal: { name: "Soin", mana: 2, dice: A.diceForAverage(D * 0.8 + 2).dice, flat: A.diceForAverage(D * 0.8 + 2).flat } }
  }[role];
  return { role, actor: a, kit, potions, cd: 0, guard: false };
}

const sys = (u) => u.actor.system;
const alive = (u) => sys(u).ressources.pv.valeur > 0;
const pvPct = (u) => sys(u).ressources.pv.valeur / sys(u).ressources.pv.max;
function hurt(u, n) { sys(u).ressources.pv.valeur = Math.max(0, sys(u).ressources.pv.valeur - Math.max(0, n)); }
function heal(u, n) { sys(u).ressources.pv.valeur = Math.min(sys(u).ressources.pv.max, sys(u).ressources.pv.valeur + n); }
function tire(u, n) { sys(u).ressources.fatigue.valeur = Math.max(0, sys(u).ressources.fatigue.valeur + n); prep(u.actor); }
function setState(u, st) {                                    // le dernier posé remplace (même libellé)
  const list = sys(u).etatsActifs.filter(s => s.label !== st.label); list.push(st); sys(u).etatsActifs = list; prep(u.actor); }
function dropState(u, label) { sys(u).etatsActifs = sys(u).etatsActifs.filter(s => s.label !== label); prep(u.actor); }

// Début de tour d'un combattant : DOT (résistance élémentaire opposée), durées, régénération.
function startTurn(u) {
  let changed = false;
  for (const st of [...sys(u).etatsActifs]) {
    const tick = Number(st.dot?.perTick) || 0;
    if (tick > 0) { const res = DT.resistanceFor(u.actor, { tag: st.tag, livraison: st.dot?.livraison });
      hurt(u, Math.max(0, Math.round(tick * (1 - (res.pct || 0) / 100)))); }
    if (Number(st.dot?.fatiguePerTick) > 0) sys(u).ressources.fatigue.valeur += st.dot.fatiguePerTick;
    if (!st.permanent && --st.remaining <= 0) { sys(u).etatsActifs = sys(u).etatsActifs.filter(s => s !== st); changed = true; }
  }
  if (changed) prep(u.actor); else prep(u.actor);
  if (alive(u)) { heal(u, sys(u).regeneration.pv);
    if (sys(u).ressources.mana) sys(u).ressources.mana.valeur = Math.min(sys(u).ressources.mana.max, sys(u).ressources.mana.valeur + (sys(u).regeneration.mana || 0)); }
}

function strike(att, def, atk, { isMonster = false } = {}) {
  const item = { type: isMonster ? "spell" : (atk.weapon ? "weapon" : "spell"), system: { livraison: atk.livraison, difficulte: 0 } };
  const tn = C.computeTN(att.actor, def.actor, item, { friendly: false, rangeDiff: 0 }).tnFinal;
  return { tn, item };
}
function rawOf(att, atk, crit) {
  const stat = Math.floor((sys(att).derived.effective.principales[atk.stat] ?? 0) / (atk.per || 10)) * (atk.perStep ?? 1);
  if (crit && atk.weapon) return maxOf(atk.dice) + roll(atk.dice) + atk.flat + stat;   // crit d'arme : dés au max + dé bonus
  return roll(atk.dice) + atk.flat + stat;
}

/** Un combat. opts : smart (tactique), targeting ("mixte"|"focus"), potions, theme. */
export function battle(lvl, opts = {}) {
  const theme = opts.theme ?? "aucun";
  const boss = { actor: makeMonster(lvl, "boss", theme, [lvl]), t: 0, isBoss: true };
  const abil = boss.actor.items.map(it => { const l = it.system.damages[0]; const fx = it.system.effectsUI?.[0];
    return { name: it.name, livraison: l.livraison, tag: it.system.tag, dice: l.dice, flat: l.flat, stat: l.stat, per: l.per, perStep: l.perStep,
             cd: it.system.cooldown.max, targets: it.system.targetCount.max, fatigue: it.system.fatigueCost, fx }; });
  const base = abil[0], special = abil[1] ?? null;
  const pjs = (opts.roles ?? ["guerrier", "voleur", "mage", "clerc"]).map(r => buildPJ(r, lvl, opts.potions ?? 0));
  const smart = !!opts.smart;
  const T = { heal: opts.heal ?? smart, guard: opts.guard ?? smart, recup: opts.recup ?? smart, element: opts.element ?? smart };
  let rounds = 0, bossCd = special ? special.cd : 0;            // la spéciale part au 3ᵉ tour puis tous les 3
  const stats = { guards: 0, heals: 0, potions: 0, exhausted: 0, dealt: 0, hits: 0, casts: 0, spec: 0 };

  const pjTurn = (u) => {
    startTurn(u); if (!alive(u)) return;
    u.guard = false;
    const s = sys(u), k = u.kit;
    let usedRecup = false;
    // ── action principale ──
    if (u.role === "clerc" && T.heal && s.ressources.mana.valeur >= k.heal.mana) {
      const low = pjs.filter(alive).sort((a, b) => pvPct(a) - pvPct(b))[0];
      if (low && pvPct(low) < 0.5) { s.ressources.mana.valeur -= k.heal.mana; heal(low, roll(k.heal.dice) + k.heal.flat); tire(u, 1); stats.heals++; return second(u, usedRecup, false); }
    }
    let atk = k.main;
    if (u.role === "mage") {
      if (T.element && k.alt) {                                    // lit le monstre : frappe là où il résiste le moins
        const r = (a) => DT.resistanceFor(boss.actor, { tag: a.tag, livraison: a.livraison }).pct || 0;
        if (r(k.alt) < r(k.main)) atk = k.alt;
      }
      if (s.ressources.mana.valeur < atk.mana) atk = null; else s.ressources.mana.valeur -= atk.mana;
    }
    if (atk) {
      const { tn } = strike(u, boss, atk); const d20 = d(20); const h = C.isHit(d20, tn);
      if (h.hit) { const raw = rawOf(u, atk, h.crit);
        hurt(boss, C.computeFinalDamage({ targetActor: boss.actor, livraison: atk.livraison, rawDamage: raw, tag: atk.tag ?? null }).final);
        if (atk.dot) setState(boss, { label: atk.dot.label, tag: atk.dot.tag, remaining: atk.dot.duration, dot: { perTick: atk.dot.perTick }, mods: {} }); }
      tire(u, 1);
    }
    second(u, usedRecup, !!atk && !atk.weapon);
  };
  // ── seconde action (tactique seulement) ──
  const second = (u, usedRecup, castSpell) => {
    if (!alive(u)) return;
    const s = sys(u);
    if (u.potions > 0 && pvPct(u) < 0.35) { u.potions--; heal(u, roll("2d6") + 2); stats.potions++; return; }
    if (T.recup && s.ressources.fatigue.valeur >= s.ressources.fatigue.max - 2) { tire(u, -(d(4) + 2)); return; }   // Récupération
    // Se défendre (slot sortNormal : impossible si on vient de lancer un sort) le tour où la spéciale tombe
    if (T.guard && !castSpell && special && bossCd <= 0) { setState(u, { label: "En garde", remaining: 1, mods: { esquive: { flat: 2, pct: 0 } } }); tire(u, 1); u.guard = true; stats.guards++; }
  };

  const pickTargets = (n) => {
    const live = pjs.filter(alive); if (!live.length) return [];
    let first;
    if (opts.targeting === "focus") first = live.slice().sort((a, b) => pvPct(a) - pvPct(b))[0];
    else { const tank = live.find(p => p.role === "guerrier"); first = (tank && Math.random() < 0.5) ? tank : live[Math.floor(Math.random() * live.length)]; }
    const rest = live.filter(p => p !== first).sort(() => Math.random() - 0.5);
    return [first, ...rest].slice(0, n);
  };
  const bossTurn = () => {
    startTurn(boss); if (!alive(boss)) return;
    const s = sys(boss);
    const a = (special && bossCd <= 0) ? special : base;
    bossCd = (a === special) ? special.cd : bossCd - 1;
    const targets = pickTargets(a.targets); if (!targets.length) return; stats.casts++; if (a === special) stats.spec++;
    const d20 = d(20); const raw = rawOf(boss, a, false);       // UN d20 et UN jet de dégâts pour toutes les cibles
    for (const t of targets) {
      const { tn } = strike(boss, t, a, { isMonster: true });
      if (!C.isHit(d20, tn).hit) continue;
      { const fin = C.computeFinalDamage({ targetActor: t.actor, livraison: a.livraison, rawDamage: raw, tag: a.tag }).final; stats.dealt += fin; stats.hits++; hurt(t, fin); }
      const fx = a.fx; if (fx && alive(t)) { const mods = {}; for (const m of fx.mods ?? []) mods[m.stat] = { flat: -Math.abs(m.value), pct: 0 };
        setState(t, { label: fx.label, tag: fx.tag, remaining: fx.duration, mods,
          dot: { perTick: fx.tick?.mode === "damage" ? fx.tick.flat : 0, livraison: fx.tick?.livraison, fatiguePerTick: fx.fatigueDot || 0 } }); }
    }
    tire(boss, a.fatigue || 1);
    if (s.ressources.fatigue.valeur >= s.ressources.fatigue.max - 2) tire(boss, -(d(4) + 2));   // le MJ le fait souffler
    if (s.derived.epuise) stats.exhausted++;
  };

  const pjFirst = Math.random() < 0.5;
  while (alive(boss) && pjs.some(alive) && rounds < 150) {
    rounds++;
    if (pjFirst) { for (const u of pjs) if (alive(u) && alive(boss)) pjTurn(u); if (alive(boss)) bossTurn(); }
    else { bossTurn(); for (const u of pjs) if (alive(u) && alive(boss)) pjTurn(u); }
  }
  const down = pjs.filter(p => !alive(p)).length;
  const lost = pjs.reduce((x, p) => x + (1 - pvPct(p)), 0) / pjs.length;
  return { win: !alive(boss) && down < pjs.length, rounds, down, lost, tpk: down === pjs.length, stats,
           bossPv: sys(boss).ressources.pv.max };
}

export function run(lvl, opts = {}, N = 1000) {
  let w = 0, r = 0, dn = 0, l = 0, tpk = 0, any = 0, bp = 0;
  for (let i = 0; i < N; i++) { const b = battle(lvl, opts); w += b.win; r += b.rounds; dn += b.down; l += b.lost; tpk += b.tpk; any += b.down > 0; bp = b.bossPv; }
  return { win: Math.round(100 * w / N), rounds: +(r / N).toFixed(1), down: +(dn / N).toFixed(1), lost: Math.round(100 * l / N), tpk: Math.round(100 * tpk / N), any: Math.round(100 * any / N), bossPv: bp };
}
export const fmt = (x) => `V ${String(x.win).padStart(3)} %  ${String(x.rounds).padStart(4)} t  ${x.down.toFixed(1)} à terre  PV ${String(x.lost).padStart(2)} %  anéanti ${String(x.tpk).padStart(2)} %`;

if (process.argv[1].endsWith("boss-contre-groupe.mjs")) {
  const LEVELS = [3, 5, 8, 10, 12];
  const N = Number(process.argv[2]) || 600;
  const cell = (x) => `${String(x.win).padStart(3)} % · ${String(x.rounds).padStart(4)} t · ${x.down.toFixed(1)}↓ · ${String(x.lost).padStart(2)} % PV`;
  console.log("Légende : victoires · tours · PJ à terre (sur 4) · PV du groupe perdus en fin de combat\n");
  for (const size of [3, 4]) {
    SET.peseeGroupeTaille = size;
    console.log(`═══ A${size - 2}. Boss calibré pour ${size} PJ, joué contre 4 PJ équipés ═══`);
    console.log("niv | PV boss | sans tactique                    | tactique complète + 1 potion/PJ");
    for (const l of LEVELS) console.log(`${String(l).padStart(3)} | ${String(run(l, {}, 1).bossPv).padStart(7)} | ${cell(run(l, {}, N))} | ${cell(run(l, { smart: true, potions: 1 }, N))}`);
    console.log("");
  }
  SET.peseeGroupeTaille = 4;
  console.log("═══ B. Ce que vaut chaque levier (boss calibré pour 4, sans thème) ═══");
  const abl = [["rien", {}], ["soigneur seul", { heal: true }], ["1 potion par PJ seule", { potions: 1 }], ["garde seule (tour de la spéciale)", { guard: true }],
               ["souffle (récupération) seul", { recup: true }], ["tout", { smart: true, potions: 1 }], ["tout, boss qui acharne le plus blessé", { smart: true, potions: 1, targeting: "focus" }],
               ["rien, boss qui acharne le plus blessé", { targeting: "focus" }]];
  console.log("levier".padEnd(40) + "| niveau 5                       | niveau 10");
  for (const [n, o] of abl) console.log(n.padEnd(40) + `| ${cell(run(5, o, N))} | ${cell(run(10, o, N))}`);
  console.log("\n═══ C. Selon le thème du boss (calibré pour 4) — sans tactique / tactique + 1 potion ═══");
  for (const th of ["aucun", "bete", "feu", "glace", "mortvivant", "spectre", "venin", "ombre", "abysse"]) {
    console.log(th.padEnd(11) + "| " + [5, 10].map(l => `niv ${l}: ${cell(run(l, { theme: th }, N))}  →  ${cell(run(l, { theme: th, smart: true, potions: 1 }, N))}`).join("\n           | "));
  }
  console.log("\n═══ D. Composition du groupe (niveau 8, boss calibré pour 4, tactique + 1 potion) ═══");
  for (const [n, roles] of [["guerrier, voleur, mage, clerc", ["guerrier","voleur","mage","clerc"]], ["sans soigneur : guerrier, voleur, voleur, mage", ["guerrier","voleur","voleur","mage"]],
                            ["sans guerrier : voleur, voleur, mage, clerc", ["voleur","voleur","mage","clerc"]], ["quatre guerriers", ["guerrier","guerrier","guerrier","guerrier"]], ["deux mages, deux clercs", ["mage","mage","clerc","clerc"]]])
    console.log(n.padEnd(48) + "| " + cell(run(8, { roles, smart: true, potions: 1 }, N)));
  console.log("\n═══ E. Réglage « régénération d'un PJ par tour » (durcit les monstres), tactique + 1 potion ═══");
  for (const rg of [1, 3, 5, 7]) { SET.peseeRegenGroupe = rg;
    console.log(`régén déclarée ${rg} | ` + [3, 5, 8, 10, 12].map(l => `n${l}: ${cell(run(l, { smart: true, potions: 1 }, N))}`).join(" | ")); }
  SET.peseeRegenGroupe = 1;
}
