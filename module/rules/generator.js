// module/rules/generator.js
//
// Générateur : équipements, sorts, talents, objets, personnages, monstres et
// rencontres, prêts à jouer.
//
// Il ne fait que PROPOSER des données : rien n'est créé ici, c'est la fenêtre
// (sheets/generator-dialog.js) qui montre, laisse choisir, puis crée. Rien n'est
// inventé non plus côté équilibre :
//   - le socle d'une pièce suit le groupe de référence (partyRefFor) ;
//   - ce qui la rend spéciale est un BUDGET de points de pesée (STAT_WEIGHTS) ;
//   - un sort est dosé jusqu'à peser ce qu'il doit peser (computeSpellValue) ;
//   - un monstre sort des archétypes (monster-archetypes.js).
// Changer ces barèmes change donc ce que le générateur produit.
//
// `opts.rng` remplace Math.random pour les tests.

import {
  STAT_WEIGHTS, RESIST_WEIGHTS, partyRefFor, peseeLevel,
  computeItemValue, computeSpellValue
} from "./item-value.js";
import {
  ARCHETYPES, getArchetype, archetypeProfile, buildBand, recommendedAbilities, abilityItemData, scoreForPct
} from "./monster-archetypes.js";
import { presetFx, presetKeys, isGoodEffect } from "./effect-presets.js";
import { getEffectDef } from "./effect-library.js";
import { iconForTag } from "./status-icons.js";
import { BASE_VITESSE } from "./base-speed.js";

const n = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const uid = () => foundry.utils.randomID();

export const QUALITIES = {
  ordinaire:  { label: "Ordinaire",  gear: 0,  affixes: 0, spell: 1.0, mana: 0, talent: 8 },
  soignee:    { label: "Soignée",    gear: 8,  affixes: 1, spell: 1.2, mana: 1, talent: 12 },
  rare:       { label: "Rare",       gear: 18, affixes: 2, spell: 1.5, mana: 2, talent: 18 },
  epique:     { label: "Épique",     gear: 35, affixes: 3, spell: 2.0, mana: 3, talent: 28 },
  legendaire: { label: "Légendaire", gear: 58, affixes: 4, spell: 2.7, mana: 4, talent: 42 }
};
const QUALITY_KEYS = Object.keys(QUALITIES);

/** Thèmes : un élément, et les mots qui vont avec. */
export const THEMES = {
  neutre:    { label: "Aucun",     of: ["du Voyageur", "du Vétéran", "du Vieux Roi", "de l'Artisan", "du Serment"], noun: "Arcanes", mats: ["Cuir tanné", "Lingot de fer", "Rune effacée"] },
  physique:  { label: "Physique",  of: ["du Bourreau", "de l'Ours", "du Titan", "du Champion", "du Rempart"], noun: "Acier", mats: ["Griffe acérée", "Os massif", "Lingot d'acier"] },
  feu:       { label: "Feu",       of: ["des Braises", "de la Fournaise", "du Phénix", "des Cendres", "du Brasier"], noun: "Flammes", mats: ["Braise éternelle", "Écaille ardente", "Cendre rouge"] },
  eau:       { label: "Eau",       of: ["des Marées", "des Abysses", "de l'Écume", "du Torrent", "des Profondeurs"], noun: "Marée", mats: ["Perle trouble", "Corail bleu", "Écaille lisse"] },
  glace:     { label: "Glace",     of: ["du Givre", "de l'Hiver", "du Blizzard", "des Glaciers", "du Gel éternel"], noun: "Givre", mats: ["Éclat de glace noire", "Fourrure blanche", "Cristal froid"] },
  eclair:    { label: "Éclair",    of: ["de l'Orage", "de la Foudre", "des Tempêtes", "du Tonnerre", "de l'Étincelle"], noun: "Foudre", mats: ["Fulgurite", "Plume chargée", "Cuivre vibrant"] },
  air:       { label: "Air",       of: ["des Vents", "du Zéphyr", "des Cimes", "de la Bourrasque", "du Faucon"], noun: "Vents", mats: ["Plume légère", "Soie des cimes", "Flacon de brume"] },
  terre:     { label: "Terre",     of: ["des Racines", "de la Montagne", "du Roc", "de l'Argile", "des Mousses"], noun: "Pierre", mats: ["Racine noueuse", "Géode", "Venin épais"] },
  lumiere:   { label: "Lumière",   of: ["de l'Aube", "du Sanctuaire", "de la Grâce", "du Soleil", "des Saints"], noun: "Aube", mats: ["Larme dorée", "Cire bénite", "Éclat solaire"] },
  obscurite: { label: "Obscurité", of: ["des Ombres", "du Corbeau", "de la Crypte", "du Néant", "de la Nuit"], noun: "Ombres", mats: ["Poussière d'os", "Encre noire", "Croc de spectre"] }
};
const ELEMENTS = Object.keys(THEMES).filter(k => k !== "neutre" && k !== "physique");
const OPPOSITE = { feu: "glace", glace: "feu", eau: "eclair", eclair: "terre", terre: "air", air: "terre", lumiere: "obscurite", obscurite: "lumiere", physique: "magique" };

/* ------------------------------------------------------------ */
/* Hasard et petits outils                                      */
/* ------------------------------------------------------------ */

function makeCtx(opts = {}) {
  const rng = opts.rng ?? Math.random;
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const level = Math.max(1, Math.min(20, Math.round(n(opts.level, peseeLevel()))));
  const quality = QUALITIES[opts.quality] ? opts.quality : pick(["ordinaire", "ordinaire", "soignee", "soignee", "rare", "epique"]);
  const theme = THEMES[opts.theme] ? opts.theme : pick(["neutre", "physique", ...ELEMENTS]);
  return { rng, pick, shuffle, level, quality, q: QUALITIES[quality], theme, t: THEMES[theme], chosen: opts.sub || "" };
}

/** Moyenne voulue → dés. Toujours un vrai dé, et peu de plat à bas niveau. */
export function diceFor(avg) {
  const a = Math.max(1, avg);
  if (a < 3) return { dice: "1d4", flat: Math.round(a - 2.5) };
  if (a < 6.5) return { dice: "1d6", flat: Math.round(a - 3.5) };
  const c = Math.min(12, Math.max(2, Math.round(a / 4.5)));
  return { dice: `${c}d6`, flat: Math.max(0, Math.round(a - 3.5 * c)) };
}

/** Un prix en cuivre rendu en pièces (100 cuivre = 1 argent, 100 argent = 1 or). */
export function coins(total) {
  const c = Math.max(1, Math.round(total));
  return { or: Math.floor(c / 10000), argent: Math.floor((c % 10000) / 100), cuivre: c % 100 };
}
// Un objet deux fois plus fort coûte nettement plus que le double.
const priceOf = (score) => coins(150 + 40 * Math.pow(Math.max(0, score), 1.4));

const named = (ctx, base) => (ctx.quality === "ordinaire" ? base : `${base} ${ctx.pick(ctx.t.of)}`);

/* ------------------------------------------------------------ */
/* Bonus : un budget de points, dépensé en quelques lignes       */
/* ------------------------------------------------------------ */

// Plafond par pièce. Ce sont les champs sans frein : dix pièces les cumulent.
const CAP = {
  armureFixe: 1, resistanceFixe: 1, toucherPhysique: 1, toucherMagique: 1, vitesse: 1,
  regenPv: 1, regenMana: 1, fatigueMax: 2, initiativeMod: 10, podsMax: 30, pvMax: 10, manaMax: 4,
  force: 8, intelligence: 8, dexterite: 6, acuite: 6, endurance: 8, scoreArmure: 20, scoreResistance: 20
};

const AFFIX_POOLS = {
  physique: ["force", "dexterite", "endurance", "pvMax", "toucherPhysique", "fatigueMax", "initiativeMod"],
  magique:  ["intelligence", "acuite", "manaMax", "regenMana", "toucherMagique", "pvMax", "initiativeMod"],
  defense:  ["endurance", "pvMax", "armureFixe", "resistanceFixe", "scoreArmure", "scoreResistance", "regenPv"],
  mobile:   ["vitesse", "dexterite", "initiativeMod", "fatigueMax", "acuite", "podsMax"]
};

/** Dépense `budget` points : au plus `count` lignes, puis le reste où il en reste. */
function spend(ctx, budget, count, pool) {
  const bonus = {};
  let left = budget;
  const top = ctx.quality === "legendaire" ? 2 : 1;
  const keys = ctx.shuffle([...new Set(pool)]).slice(0, Math.max(1, count));
  keys.forEach((k, i) => {
    const share = left / (keys.length - i);
    const v = Math.min(CAP[k] * top, Math.floor(share / STAT_WEIGHTS[k] + 0.25));
    if (v < 1) return;
    bonus[k] = v;
    left -= v * STAT_WEIGHTS[k];
  });
  // Le reste va en vie, la valeur sûre : jamais un point de budget perdu.
  if (left >= STAT_WEIGHTS.pvMax) bonus.pvMax = (bonus.pvMax ?? 0) + Math.floor(left / STAT_WEIGHTS.pvMax);
  return bonus;
}

/** Une part du budget va à la résistance du thème. Rend ce qui a été dépensé. */
function themeResist(ctx, share, cap) {
  if (ctx.theme === "neutre" || share <= 0) return { res: {}, cost: 0 };
  const pct = Math.min(cap, Math.floor(share / RESIST_WEIGHTS[ctx.theme] / 5) * 5);
  return pct < 5 ? { res: {}, cost: 0 } : { res: { [ctx.theme]: pct }, cost: pct * RESIST_WEIGHTS[ctx.theme] };
}

function finishItem(ctx, kind, data, extras = []) {
  const value = computeItemValue(data, { level: ctx.level });
  if (data.system.prix === undefined) data.system.prix = priceOf(value.total);
  return { kind, data, extras, level: ctx.level, quality: ctx.quality, score: Math.round(value.total), tier: value.tier?.label ?? "", warnings: value.warnings ?? [] };
}

/* ------------------------------------------------------------ */
/* Armes                                                        */
/* ------------------------------------------------------------ */

// avg : dégâts comparés à l'arme d'une main du niveau. per : tranche de stat.
export const WEAPONS = {
  epee:       { label: "Épée",               avg: 1,    stat: "force", per: 8, poids: 1.5 },
  hache:      { label: "Hache",              avg: 1.15, stat: "force", per: 8, poids: 2, difficulte: 1 },
  masse:      { label: "Masse",              avg: 1.1,  stat: "force", per: 7, poids: 2.5, difficulte: 1 },
  dague:      { label: "Dague",              avg: 0.75, stat: "dexterite", per: 8, poids: 0.5, difficulte: -1 },
  rapiere:    { label: "Rapière",            avg: 0.95, stat: "dexterite", per: 9, poids: 1 },
  lance:      { label: "Lance",              avg: 1,    stat: "force", per: 10, poids: 2, allonge: 2 },
  espadon:    { label: "Espadon",            avg: 2,    stat: "force", per: 6, poids: 4, two: true, allonge: 2 },
  marteau:    { label: "Marteau de guerre",  avg: 2.2,  stat: "force", per: 5, poids: 5, two: true, difficulte: 1, fatigue: 2 },
  hallebarde: { label: "Hallebarde",         avg: 1.8,  stat: "force", per: 7, poids: 4, two: true, allonge: 3 },
  arc:        { label: "Arc",                avg: 1.6,  stat: "dexterite", per: 8, poids: 1.5, two: true, cat: "tir", range: 30, efficace: 15, ammo: "flèche" },
  arbalete:   { label: "Arbalète",           avg: 2.6,  stat: "dexterite", per: 10, poids: 4, two: true, cat: "tir", range: 40, efficace: 20, ammo: "carreau", cooldown: 1 },
  couteaux:   { label: "Couteaux de lancer", avg: 0.8,  stat: "dexterite", per: 8, poids: 0.3, cat: "jet", range: 12, efficace: 6, self: 6 },
  baton:      { label: "Bâton de mage",      avg: 1.7,  stat: "intelligence", per: 6, poids: 2, two: true, magic: true, cat: "tir", range: 15, efficace: 10 },
  baguette:   { label: "Baguette",           avg: 0.9,  stat: "intelligence", per: 8, poids: 0.3, magic: true, cat: "tir", range: 12, efficace: 8 },
  sceptre:    { label: "Sceptre béni",       avg: 1,    stat: "intelligence", per: 8, poids: 1.5, magic: true }
};

const AMMO_NAMES = { "flèche": "Flèches", carreau: "Carreaux" };

/** Dégâts moyens d'une arme d'une main ordinaire à ce niveau (GUIDE_PROGRESSION, §1). */
export const oneHandAverage = (level) => 3.5 + 0.5 * (level - 1);

export function generateWeapon(opts = {}) {
  const ctx = makeCtx(opts);
  const key = WEAPONS[ctx.chosen] ? ctx.chosen : ctx.pick(Object.keys(WEAPONS));
  const w = WEAPONS[key];
  const stars = QUALITY_KEYS.indexOf(ctx.quality);
  let budget = ctx.q.gear * (w.two ? 1.5 : 1);

  // Une bonne arme frappe d'abord plus fort : jusqu'à +1 par cran de qualité.
  // Un point de dégâts pèse ~4 (DAMAGE_POINT × chance de toucher).
  const extra = Math.min(stars * (w.two ? 1.5 : 1), Math.floor(budget / 8));
  budget -= extra * 4;
  const dmg = diceFor(oneHandAverage(ctx.level) * w.avg + extra);

  const effects = [];
  const bad = presetKeys({ tag: ctx.theme, good: false });
  if (stars >= 3 && bad.length) {
    const fx = presetFx(ctx.pick(bad), { level: ctx.level, power: 0.6 });
    if (fx.tick.mode === "damage") {
      effects.push({
        id: uid(), label: fx.label, tag: fx.tag, when: "hit", duration: Math.min(3, fx.duration),
        cleanseDC: fx.removeBaseTN, stacking: "replace",
        dot: { mode: "damage", base: fx.tick.flat, stat: w.stat, per: 10, livraison: w.magic ? "magique" : "physique" },
        modsFlat: { principales: {} }, modsPct: { principales: {} }
      });
      budget -= fx.tick.flat * Math.min(3, fx.duration) * 4;
    }
  }
  const pool = [...AFFIX_POOLS[w.magic ? "magique" : "physique"]];
  const bonus = budget > 0 && ctx.q.affixes ? spend(ctx, budget, ctx.q.affixes - effects.length, pool) : {};

  const itemName = named(ctx, w.label);
  const extras = [];
  if (w.ammo) extras.push({
    name: AMMO_NAMES[w.ammo], type: "loot", img: "icons/svg/thrust.svg",
    system: { qte: 20, poids: 0.05, ammoKind: w.ammo, prix: coins(5) }
  });
  const scaling = { stat: w.stat, per: w.per, perStep: 1 };
  return finishItem(ctx, "arme", {
    name: itemName, type: "weapon", img: w.magic ? iconForTag(ctx.theme) : (w.range ? "icons/svg/target.svg" : "icons/svg/sword.svg"),
    system: {
      emplacement: "mainDroite", categorie: w.cat ?? "melee", twoHands: !!w.two,
      livraison: w.magic ? "magique" : "physique", tag: ELEMENTS.includes(ctx.theme) ? ctx.theme : "",
      poids: w.poids, qte: w.self ?? 1, difficulte: w.difficulte ?? 0, fatigueCost: w.fatigue ?? 1,
      allonge: w.allonge ?? 1,
      range: { min: 0, max: w.range ?? w.allonge ?? 1, efficace: w.efficace ?? 0, tranche: 5 },
      cooldown: { max: w.cooldown ?? 0, restant: 0 },
      ammo: { mode: w.ammo ? "item" : (w.self ? "self" : "none"), kind: w.ammo ?? "", enabled: false, name: "", uuid: "", source: "", img: "", type: "loot", perShot: 1 },
      damage: { dice: dmg.dice, flat: dmg.flat, scaling },
      crit: { mode: "max+die", damage: { dice: "1d6", flat: 0, scaling: { ...scaling, perStep: 0 } } },
      bonus, effects
    }
  }, extras);
}

/* ------------------------------------------------------------ */
/* Armures et reliques                                          */
/* ------------------------------------------------------------ */

// part : portion du score d'armure du niveau. Un jeu complet en fait 7.
export const ARMOR_SLOTS = {
  tete:       { part: 0.9, poids: 1 }, torse:  { part: 2.0, poids: 4 }, taille: { part: 0.6, poids: 0.5 },
  bras:       { part: 0.8, poids: 1 }, mains:  { part: 0.6, poids: 0.5 }, jambes: { part: 1.3, poids: 2 },
  pieds:      { part: 0.8, poids: 1 }, mainGauche: { part: 1.2, poids: 3 }
};
export const ARMOR_MATERIALS = {
  tissu:  { label: "Tissu (mage)",   phys: 0.6, mag: 1.4, poids: 0.5, pool: "magique",
    names: { tete: "Capuche", torse: "Robe", taille: "Ceinture de toile", bras: "Manches brodées", mains: "Mitaines", jambes: "Braies", pieds: "Sandales", mainGauche: "Orbe" } },
  cuir:   { label: "Cuir (agile)",   phys: 1.0, mag: 1.0, poids: 0.8, pool: "mobile",
    names: { tete: "Coiffe de cuir", torse: "Tunique de cuir", taille: "Ceinturon", bras: "Brassards de cuir", mains: "Gants de cuir", jambes: "Jambières de cuir", pieds: "Bottes de cuir", mainGauche: "Targe" } },
  metal:  { label: "Métal (guerrier)", phys: 1.4, mag: 0.6, poids: 1.6, pool: "defense",
    names: { tete: "Heaume", torse: "Cuirasse", taille: "Ceinture cloutée", bras: "Canons d'avant-bras", mains: "Gantelets", jambes: "Grèves", pieds: "Solerets", mainGauche: "Bouclier" } }
};

export function generateArmor(opts = {}) {
  const ctx = makeCtx(opts);
  const slot = ARMOR_SLOTS[ctx.chosen] ? ctx.chosen : ctx.pick(Object.keys(ARMOR_SLOTS));
  const matKey = ARMOR_MATERIALS[opts.material] ? opts.material : ctx.pick(Object.keys(ARMOR_MATERIALS));
  const s = ARMOR_SLOTS[slot], m = ARMOR_MATERIALS[matKey];
  // Le socle : ce qu'il faut porter pour que la mitigation du niveau soit là.
  const need = scoreForPct(partyRefFor(ctx.level).reductionPct) * s.part / 7;
  const { res, cost } = themeResist(ctx, ctx.q.gear * 0.3, ctx.quality === "legendaire" ? 25 : 15);
  const bonus = ctx.q.affixes ? spend(ctx, ctx.q.gear - cost, ctx.q.affixes, AFFIX_POOLS[m.pool]) : {};
  bonus.scoreArmure = (bonus.scoreArmure ?? 0) + Math.max(1, Math.round(need * m.phys));
  bonus.scoreResistance = (bonus.scoreResistance ?? 0) + Math.max(1, Math.round(need * m.mag));
  return finishItem(ctx, "armure", {
    name: named(ctx, m.names[slot]), type: "armor", img: "icons/svg/shield.svg",
    system: { emplacement: slot, poids: Math.round(s.poids * m.poids * 10) / 10, qte: 1, bonus, resistancesElem: res }
  });
}

const RELICS = ["Anneau", "Amulette", "Talisman", "Médaillon", "Broche", "Idole", "Sceau"];

export function generateRelic(opts = {}) {
  const ctx = makeCtx(opts);
  const pools = { physique: "Combat", magique: "Magie", defense: "Protection", mobile: "Agilité" };
  const pool = pools[ctx.chosen] ? ctx.chosen : ctx.pick(Object.keys(pools));
  const budget = Math.max(4, ctx.q.gear);
  const { res, cost } = themeResist(ctx, budget * 0.4, 30);
  const data = {
    name: named(ctx, ctx.pick(RELICS)), type: "relic", img: "icons/svg/aura.svg",
    system: {
      emplacement: "artefact", poids: 0.1, qte: 1, resistancesElem: res,
      bonus: spend(ctx, budget - cost, Math.max(1, ctx.q.affixes), AFFIX_POOLS[pool])
    }
  };
  // Une grande relique protège aussi d'un état de son thème, un seul.
  const bad = presetKeys({ tag: ctx.theme, good: false });
  if (["epique", "legendaire"].includes(ctx.quality) && bad.length) {
    data.system.resistances = [{
      id: uid(), tag: "", effectKey: getEffectDef(ctx.pick(bad)).label,
      durationReduction: 0, dotReductionPct: 0, immune: true
    }];
  }
  return finishItem(ctx, "relique", data);
}

/* ------------------------------------------------------------ */
/* Sorts                                                        */
/* ------------------------------------------------------------ */

// share : poids visé par tour, en part d'une attaque à l'arme du niveau.
export const SPELL_KINDS = {
  attaque:     { label: "Attaque",              share: 1.1 },
  zone:        { label: "Zone de dégâts",       share: 1.35, cost: 1, cooldown: 1 },
  persistante: { label: "Zone qui reste",       share: 1.35, cost: 1, cooldown: 3 },
  soin:        { label: "Soin",                 share: 1.0, cost: 1 },
  soinZone:    { label: "Soin de zone",         share: 1.2, cost: 2, cooldown: 2 },
  benediction: { label: "Bénédiction (bonus)",  share: 0.9 },
  malediction: { label: "Malédiction (malus)",  share: 0.9 },
  auraAllies:  { label: "Aura pour les alliés", share: 1.0, cost: 1, cooldown: 2 },
  auraEnnemis: { label: "Aura contre les ennemis", share: 1.0, cost: 1, cooldown: 2 },
  passif:      { label: "Passif",               share: 0.12 }
};

const SPELL_NAMES = {
  attaque: ["Trait", "Lance", "Frappe", "Éclat", "Morsure"], zone: ["Déflagration", "Nova", "Explosion", "Pluie"],
  persistante: ["Mur", "Champ", "Nuée", "Tapis"], soin: ["Baume", "Soin", "Souffle vital"], soinZone: ["Fontaine", "Cercle de soin", "Grâce"],
  benediction: ["Bénédiction", "Don", "Faveur"], malediction: ["Malédiction", "Sceau", "Entrave"],
  auraAllies: ["Aura", "Bannière", "Présence"], auraEnnemis: ["Aura hostile", "Halo", "Couronne"], passif: ["Voie", "Esprit", "Maîtrise"]
};

const blankSpell = () => ({
  speed: "normal", range: { min: 0, max: 9 }, targetCount: { min: 1, max: 1 },
  zoneRadius: 0, zoneTargets: "tous", zoneSelf: "auto", zoneCap: 0, zoneTurns: 0, zoneSlow: 1,
  fatigueCost: 1, coutMana: 0, difficulte: 0, moveSelf: 0, livraison: "magique",
  cooldown: { max: 0, restant: 0 }, damages: [], restores: [], effectsUI: [], tag: "neutre", description: ""
});

const damageRow = (avg, { stat, livraison, tag }) => {
  const d = diceFor(avg);
  const crit = diceFor(avg * 1.7);
  return {
    id: uid(), dice: d.dice, flat: d.flat, stat, per: 10, perStep: 1,
    critDice: crit.dice, critFlat: crit.flat, siphon: 0, livraison, tag: tag === "neutre" ? null : tag
  };
};

/** Un effet du thème, à défaut un effet neutre du même camp. */
function pickEffect(ctx, filter, extra = () => true) {
  for (const tag of [ctx.theme, "neutre", null]) {
    const keys = presetKeys({ ...filter, tag }).filter(extra);
    if (keys.length) return ctx.pick(keys);
  }
  return null;
}

/** Le tirage des effets tombe parfois mal : on recommence, et on garde le plus juste. */
export function generateSpell(opts = {}) {
  let best = null;
  const quality = makeCtx(opts).quality;   // tirée une fois, sinon les ordinaires gagneraient toujours
  for (let i = 0; i < 6; i++) {
    const r = drawSpell({ ...opts, quality });
    if (!best || Math.abs(1 - r.fit) < Math.abs(1 - best.fit)) best = r;
    if (Math.abs(1 - best.fit) < 0.2) break;
  }
  return best;
}

/**
 * Sort dosé : on construit le même sort à plusieurs puissances et on garde
 * celui dont le poids par tour est le plus proche de la cible.
 */
function drawSpell(opts) {
  const ctx = makeCtx(opts);
  const kindKey = SPELL_KINDS[ctx.chosen] ? ctx.chosen : ctx.pick(Object.keys(SPELL_KINDS));
  const kind = SPELL_KINDS[kindKey];
  const phys = ctx.theme === "physique";
  const stat = phys ? "force" : "intelligence";
  const livraison = phys ? "physique" : "magique";
  const base = oneHandAverage(ctx.level) * 2;
  const row = { stat, livraison, tag: ctx.theme };
  const radius = ctx.pick([2, 3, 4]);
  const twist = ctx.rng() < 0.5 || ctx.quality !== "ordinaire";
  // Certains effets ne valent rien seuls (lévitation), ou coûtent plus qu'ils
  // ne rapportent : on ne bâtit pas un sort dessus.
  const useful = (k) => computeSpellValue({
    type: "spell",
    system: { ...blankSpell(), fatigueCost: 0, effectsUI: [{ ...presetFx(k, { level: ctx.level }), target: "target" }] }
  }, { level: ctx.level }).perTurn > 2;
  const good = pickEffect(ctx, { good: true, aura: false }, useful);
  // Un effet qui n'est que contrôle ne se « dose » pas : on évite d'en faire le
  // cœur d'une malédiction répétable à volonté.
  const hard = new Set(["gel", "paralysie", "petrification", "racines", "entrave", "cristallisation"]);
  const bad = pickEffect(ctx, { good: false }, k => !hard.has(k) && useful(k));
  const dot = pickEffect(ctx, { good: false }, k => presetFx(k).tick.mode === "damage");
  const mainKey = { benediction: good, passif: good, auraAllies: good, malediction: bad, auraEnnemis: dot }[kindKey] ?? null;

  // Un seul effet pèse souvent moins qu'une attaque : le sort en cumule alors
  // deux ou trois (voir la boucle de dosage), puis vise plusieurs personnes.
  const keys = mainKey ? [mainKey] : [];
  let reach = 1;
  const effect = (key, power, over = {}) => ({ ...presetFx(key, { level: ctx.level, power }), ...over });
  const build = (k) => {
    const s = blankSpell();
    s.tag = ctx.theme; s.livraison = livraison;
    s.coutMana = Math.round((ctx.q.mana + n(kind.cost)) * 1);
    s.cooldown.max = n(kind.cooldown);
    switch (kindKey) {
      case "attaque":
        s.range.max = phys ? 1.5 : 12;
        if (phys && twist) { s.moveSelf = 5; s.range.max = 6; }
        s.damages = [damageRow(base * k, row)];
        if (twist && bad) s.effectsUI = [effect(bad, 0.6, { target: "target", when: ctx.quality === "ordinaire" ? "crit" : "hit" })];
        break;
      case "zone":
        s.range.max = phys ? 0 : 15; s.zoneRadius = radius;
        s.zoneTargets = phys ? "ennemis" : "tous";
        s.damages = [damageRow(base * k * 0.6, row)];
        break;
      case "persistante":
        s.range.max = 12; s.zoneRadius = Math.max(2, radius - 1); s.zoneTurns = 3; s.zoneSlow = 0.7;
        s.damages = [damageRow(base * k * 0.4, row)];
        break;
      case "soin": case "soinZone": {
        const d = diceFor(base * k * (kindKey === "soin" ? 1 : 0.6));
        s.livraison = "magique"; s.range.max = 9;
        s.restores = [{ id: uid(), resource: "pv", dice: d.dice, flat: d.flat, stat: "intelligence", per: 10, perStep: 1, critFlat: Math.ceil(base / 2), cible: "target" }];
        if (kindKey === "soinZone") { s.range.max = 0; s.zoneRadius = radius; s.zoneTargets = "allies"; s.zoneSelf = "oui"; }
        break;
      }
      case "benediction":
        s.livraison = "magique"; s.range.max = 9;
        s.targetCount.max = reach;
        s.effectsUI = keys.map(e => effect(e, k, { target: "target", when: "hit" }));
        break;
      case "malediction":
        s.range.max = phys ? 1.5 : 12;
        s.targetCount.max = reach;
        s.effectsUI = keys.map(e => effect(e, k, { target: "target", when: "hit" }));
        break;
      case "auraAllies": case "auraEnnemis":
        s.range.max = 0; s.targetCount = { min: 0, max: 1 };
        s.effectsUI = keys.map(e => effect(e, k * 0.7, {
          target: "self", when: "hit", duration: 3, isAura: true, auraMin: 0, auraMax: radius,
          auraTarget: kindKey === "auraAllies" ? "allies" : "enemies"
        }));
        break;
      case "passif":
        Object.assign(s, { speed: "passif", fatigueCost: 0, coutMana: Math.min(3, 1 + ctx.q.mana), range: { min: 0, max: 0 } });
        s.effectsUI = keys.map(e => effect(e, k * 0.6, { target: "self", permanent: true, removeBaseTN: 0 }));
        break;
    }
    return s;
  };

  const probe = computeSpellValue({ type: "spell", system: build(1) }, { level: ctx.level });
  const target = probe.weaponRef * kind.share * ctx.q.spell;
  let best = null;
  const dose = () => {
    // Un effet ne se gonfle pas au-delà du double de sa valeur conseillée.
    const top = mainKey ? 2 : 3;
    for (let k = 0.3; k <= top + 0.001; k += 0.1) {
      const system = build(k);
      const v = computeSpellValue({ type: "spell", system }, { level: ctx.level });
      const gap = Math.abs(v.perTurn - target);
      if (!best || gap < best.gap - 0.01) best = { gap, system, v };
    }
  };
  dose();
  if (mainKey) {
    const camp = isGoodEffect(mainKey);
    while (keys.length < 3 && best.v.perTurn < target * 0.8) {
      const more = pickEffect(ctx, { good: camp, aura: false }, k => !keys.includes(k) && !hard.has(k) && useful(k));
      if (!more) break;
      keys.push(more);
      dose();
    }
    while (["benediction", "malediction"].includes(kindKey) && reach < 3 && best.v.perTurn < target * 0.8) { reach++; dose(); }
  }
  const name = `${ctx.pick(SPELL_NAMES[kindKey])} ${ctx.pick(ctx.t.of)}`;
  const icon = mainKey && !getEffectDef(mainKey)?.custom ? `systems/rpg/assets/effects/${mainKey}.svg`
    : (kindKey.startsWith("soin") ? "icons/svg/heal.svg" : iconForTag(ctx.theme));
  best.system.prix = priceOf(best.v.perTurn);
  return {
    kind: "sort", data: { name, type: "spell", img: icon, system: best.system }, extras: [],
    level: ctx.level, quality: ctx.quality, sub: kindKey, fit: best.v.perTurn / target,
    score: Math.round(best.v.perTurn), tier: best.v.tier?.label ?? "",
    vsWeapon: best.v.vsWeapon, warnings: best.v.warnings ?? []
  };
}

/* ------------------------------------------------------------ */
/* Talents, consommables, butin                                 */
/* ------------------------------------------------------------ */

const TALENTS = {
  physique: ["Bras de fer", "Maître d'armes", "Sang de guerrier"], magique: ["Esprit vif", "Don arcanique", "Œil intérieur"],
  defense: ["Peau dure", "Cœur vaillant", "Inébranlable"], mobile: ["Pied léger", "Réflexes félins", "Toujours prêt"]
};

export function generateTalent(opts = {}) {
  const ctx = makeCtx(opts);
  const pool = TALENTS[ctx.chosen] ? ctx.chosen : ctx.pick(Object.keys(TALENTS));
  const { res, cost } = themeResist(ctx, ctx.q.talent * 0.25, 20);
  const bonus = spend(ctx, ctx.q.talent - cost, Math.max(1, ctx.q.affixes), AFFIX_POOLS[pool]);
  const mods = Object.entries(bonus).map(([stat, value]) => ({ stat, mode: "flat", sens: "bonus", value }));
  const score = Object.entries(bonus).reduce((t, [k, v]) => t + v * STAT_WEIGHTS[k], cost);
  return {
    kind: "talent", extras: [], level: ctx.level, quality: ctx.quality, score: Math.round(score), tier: ctx.q.label, warnings: [],
    data: { name: ctx.pick(TALENTS[pool]), type: "talent", img: "icons/svg/upgrade.svg", system: { mods, resistancesElem: res, prix: priceOf(score) } }
  };
}

export const CONSUMABLES = {
  soin: "Potion de soin", mana: "Potion de mana", repos: "Tonique", bonus: "Élixir", bombe: "Fiole explosive", antidote: "Antidote"
};

export function generateConsumable(opts = {}) {
  const ctx = makeCtx(opts);
  const key = CONSUMABLES[ctx.chosen] ? ctx.chosen : ctx.pick(Object.keys(CONSUMABLES));
  const P = partyRefFor(ctx.level);
  const k = ctx.q.spell;
  const rank = 1 + Math.floor((ctx.level - 1) / 4);
  const say = (d) => `${d.dice}${d.flat > 0 ? ` + ${d.flat}` : d.flat < 0 ? ` − ${-d.flat}` : ""}`;
  let effet = "", img = "systems/rpg/assets/icons/potion.svg", name = named(ctx, CONSUMABLES[key]);
  if (key === "soin") effet = `Rend ${say(diceFor(P.pv * 0.22 * k))} PV.`;
  if (key === "mana") effet = `Rend ${Math.max(1, Math.round(2 * k + ctx.level / 4))} points de mana.`;
  if (key === "repos") effet = `Retire ${Math.round(4 * k)} points de fatigue.`;
  if (key === "bombe") { effet = `Lancée à 9 m : ${say(diceFor(oneHandAverage(ctx.level) * 1.6 * k))} dégâts${ELEMENTS.includes(ctx.theme) ? ` de type ${ctx.t.label.toLowerCase()}` : ""} dans un rayon de 2 m.`; img = "icons/svg/explosion.svg"; }
  if (key === "antidote") { effet = `Retire un état négatif dont le seuil de retrait est ${Math.min(16, 11 + QUALITY_KEYS.indexOf(ctx.quality))} ou moins.`; name = CONSUMABLES.antidote; }
  if (key === "bonus") {
    const fx = presetFx(pickEffect(ctx, { good: true, aura: false }), { level: ctx.level, power: 0.8 * k });
    if (ctx.quality === "ordinaire") name = `${CONSUMABLES.bonus} (${fx.label})`;
    const parts = fx.mods.map(m => `${m.value > 0 ? "+" : "−"}${Math.abs(m.value)}${m.mode === "pct" ? " %" : ""} ${STAT_NAMES[m.stat] ?? m.stat}`);
    if (fx.tick.mode === "heal") parts.push(`${fx.tick.flat} PV rendus par tour`);
    effet = `Donne l'état « ${fx.label} » pendant ${fx.duration} tours${parts.length ? ` : ${parts.join(", ")}` : ""}.`;
  }
  // Le rang évite que deux potions de force différente s'empilent sous un même nom.
  if (rank > 1) name += ` (rang ${rank})`;
  return {
    kind: "consommable", extras: [], level: ctx.level, quality: ctx.quality, score: null, tier: ctx.q.label, warnings: [],
    data: { name, type: "consumable", img, system: { qte: 1, poids: 0.2, effet, description: effet, prix: coins(80 * k * k * (1 + 0.3 * (ctx.level - 1))) } }
  };
}

export function generateLoot(opts = {}) {
  const ctx = makeCtx(opts);
  const stars = QUALITY_KEYS.indexOf(ctx.quality);
  return {
    kind: "butin", extras: [], level: ctx.level, quality: ctx.quality, score: null, tier: ctx.q.label, warnings: [],
    data: {
      name: ctx.pick(ctx.t.mats), type: "loot", img: "icons/svg/item-bag.svg",
      system: { qte: 1, poids: 0.3, prix: coins(20 * Math.pow(3, stars) * (1 + 0.25 * (ctx.level - 1))) }
    }
  };
}

export const STAT_NAMES = {
  force: "Force", intelligence: "Intelligence", dexterite: "Dextérité", acuite: "Acuité", endurance: "Endurance",
  pvMax: "PV max", manaMax: "Mana max", fatigueMax: "Fatigue max", vitesse: "Vitesse", initiativeMod: "Initiative", podsMax: "Pods max",
  armureFixe: "Armure fixe", resistanceFixe: "Résistance fixe", scoreArmure: "Score d'armure", scoreResistance: "Score de résistance",
  regenPv: "Régén PV", regenMana: "Régén mana", retraitMod: "Retrait d'état", toucherPhysique: "Toucher physique", toucherMagique: "Toucher magique"
};

/* ------------------------------------------------------------ */
/* Personnages                                                  */
/* ------------------------------------------------------------ */

// stats : total 20, soit 25 au niveau 1 (le niveau en rend 1 à chacune) — le
// même total que le personnage de référence, réparti autrement.
export const CLASSES = {
  guerrier: { label: "Guerrier", stats: [7, 1, 4, 2, 6], arme: ["epee", "hache", "masse"], bouclier: true, tenue: "metal", theme: "physique", sorts: ["attaque", "malediction"], talent: "defense", skills: ["athletisme", "forge"] },
  berserker:{ label: "Berserker", stats: [9, 0, 4, 2, 5], arme: ["espadon", "marteau"], tenue: "cuir", theme: "physique", sorts: ["attaque", "zone"], talent: "physique", skills: ["athletisme", "survie"] },
  paladin:  { label: "Paladin", stats: [6, 4, 2, 3, 5], arme: ["masse", "epee"], bouclier: true, tenue: "metal", theme: "lumiere", sorts: ["soin", "auraAllies"], talent: "defense", skills: ["survie", "intuition"] },
  rodeur:   { label: "Rôdeur", stats: [3, 1, 8, 5, 3], arme: ["arc", "arbalete"], tenue: "cuir", theme: "air", sorts: ["attaque", "malediction"], talent: "mobile", skills: ["perception", "discretion"] },
  voleur:   { label: "Voleur", stats: [3, 1, 9, 4, 3], arme: ["dague", "rapiere", "couteaux"], seconde: "dague", tenue: "cuir", theme: "obscurite", sorts: ["malediction", "benediction"], talent: "mobile", skills: ["crochetage", "larcin", "discretion"] },
  mage:     { label: "Mage", stats: [0, 9, 3, 6, 2], arme: ["baton", "baguette"], tenue: "tissu", theme: null, sorts: ["attaque", "zone", "persistante"], talent: "magique", skills: ["connaissance", "detection"] },
  pretre:   { label: "Prêtre", stats: [1, 7, 2, 6, 4], arme: ["sceptre"], bouclier: true, tenue: "tissu", theme: "lumiere", sorts: ["soin", "soinZone", "benediction"], talent: "magique", skills: ["intuition", "connaissance"] },
  druide:   { label: "Druide", stats: [2, 7, 3, 4, 4], arme: ["baton"], tenue: "cuir", theme: "terre", sorts: ["persistante", "soin", "auraEnnemis"], talent: "magique", skills: ["survie", "perception"] }
};
const PRINCIPALES = ["force", "intelligence", "dexterite", "acuite", "endurance"];

const FIRST = ["Aldric", "Brune", "Cael", "Doria", "Edwin", "Fenn", "Garance", "Hector", "Isaure", "Joran", "Kaya", "Liam", "Maelis", "Nérys", "Orin", "Perrin", "Quill", "Rowan", "Sélène", "Tristan", "Ulric", "Vesna", "Wren", "Ysolde", "Zéphyr"];
const LAST = ["Brisefer", "des Marais", "Corvin", "Durand", "Feuillenoire", "Grisombre", "Hautval", "Lameclaire", "Montrouge", "Noiraube", "Pierrelune", "Roncevert", "Tisserand", "Valombre", "Ventelame"];
const TRAITS = ["parle peu mais retient tout", "rit trop fort quand la peur monte", "ne refuse jamais un pari", "déteste les nobles et le cache mal", "collectionne des objets sans valeur", "tient toujours parole, même donnée à un ennemi", "ment avec une aisance troublante", "protège les plus faibles sans réfléchir", "compte chaque pièce deux fois", "cherche à racheter une faute ancienne"];
const HOOKS = ["Cherche quelqu'un disparu depuis l'hiver dernier.", "Doit une grosse somme à la guilde locale.", "Sait où mène le passage sous le vieux moulin.", "Porte une lettre qui ne lui était pas destinée.", "Travaille en secret pour l'adversaire du groupe.", "A vu ce qui s'est réellement passé cette nuit-là."];
const LINES = ["« On ne passe pas ici sans raison. La vôtre ? »", "« J'ai connu pire. Pas souvent, mais j'ai connu pire. »", "« Donnez-moi une bonne nouvelle, pour changer. »", "« Je peux vous aider. La question, c'est ce que ça vous coûte. »"];

/** Qualité d'équipement attendue d'un personnage de ce niveau. */
const kitQuality = (level) => (level >= 9 ? "epique" : level >= 6 ? "rare" : level >= 3 ? "soignee" : "ordinaire");

export function generateCharacter(opts = {}) {
  const ctx = makeCtx(opts);
  const key = CLASSES[ctx.chosen] ? ctx.chosen : ctx.pick(Object.keys(CLASSES));
  const c = CLASSES[key];
  const npc = !!opts.npc;
  const theme = opts.theme && THEMES[opts.theme] ? opts.theme : (c.theme ?? ctx.pick(ELEMENTS));
  const quality = QUALITIES[opts.quality] ? opts.quality : kitQuality(ctx.level);
  const common = { rng: ctx.rng, level: ctx.level, quality, theme };
  const items = [];
  const add = (r, over = {}) => { Object.assign(r.data.system, over); items.push(r.data, ...r.extras); return r; };

  const weapon = add(generateWeapon({ ...common, sub: ctx.pick(c.arme) }), { equipe: true });
  if (!weapon.data.system.twoHands) {
    if (c.bouclier) add(generateArmor({ ...common, sub: "mainGauche", material: c.tenue }), { equipe: true });
    else if (c.seconde) add(generateWeapon({ ...common, quality: "ordinaire", sub: c.seconde }), { equipe: true, emplacement: "mainGauche" });
  }
  for (const slot of Object.keys(ARMOR_SLOTS)) {
    if (slot === "mainGauche") continue;
    // Une ou deux pièces marquantes, le reste ordinaire : comme un vrai butin.
    const q = ["torse", "tete"].includes(slot) ? quality : "ordinaire";
    add(generateArmor({ ...common, quality: q, sub: slot, material: c.tenue }), { equipe: true });
  }
  if (ctx.level >= 3) add(generateRelic({ ...common, sub: c.talent }), { equipe: true });

  // Deux sorts au début, un de plus tous les trois niveaux.
  const spells = c.sorts.concat(["attaque", "benediction", "malediction"]).slice(0, Math.min(5, 2 + Math.floor((ctx.level - 1) / 3)));
  spells.forEach((sub, i) => add(generateSpell({ ...common, quality: i ? "ordinaire" : quality, sub })));
  add(generateSpell({ ...common, quality: "ordinaire", sub: "passif" }), { equipe: true, aura: { active: true } });
  add(generateTalent({ ...common, quality: "ordinaire", sub: c.talent }), { equipe: true });
  add(generateConsumable({ ...common, quality: "ordinaire", theme: "neutre", sub: "soin" }), { qte: 2 });

  const principales = Object.fromEntries(PRINCIPALES.map((k, i) => [k, c.stats[i]]));
  const skills = Object.fromEntries(c.skills.map(k => [k, 1 + Math.floor(ctx.level / 3)]));
  const name = `${ctx.pick(FIRST)} ${ctx.pick(LAST)}`;
  const trait = ctx.pick(TRAITS);
  return {
    kind: npc ? "pnj" : "personnage", extras: [], level: ctx.level, quality, score: null, tier: `${c.label} niv. ${ctx.level}`, warnings: [], skills,
    data: {
      name, type: "character", img: "icons/svg/mystery-man.svg",
      system: {
        niveau: ctx.level, classe: c.label, principales,
        description: `<p>${name}, ${c.label.toLowerCase()} : ${trait}.</p>`,
        monnaie: coins(1500 * ctx.level), pnjView: npc ? "always" : "auto",
        ...(npc ? { mj: { caractere: trait, dialogues: ctx.pick(LINES), secrets: ctx.pick(HOOKS) } } : {})
      },
      prototypeToken: { name, actorLink: true, disposition: npc ? 0 : 1 },
      items
    }
  };
}

/* ------------------------------------------------------------ */
/* Monstres et rencontres                                       */
/* ------------------------------------------------------------ */

const CREATURES = {
  pietaille: ["Rat géant", "Gobelin", "Larve", "Squelette", "Essaim"], soldat: ["Orque", "Garde maudit", "Homme-lézard", "Guerrier-os"],
  brute: ["Ogre", "Golem", "Troll", "Ours furieux"], rodeur: ["Loup", "Harpie", "Araignée chasseuse", "Archer spectral"],
  mage: ["Chaman", "Sorcier", "Liche mineure", "Oracle"], elite: ["Champion", "Capitaine", "Minotaure", "Manticore"],
  boss: ["Dragon", "Seigneur-démon", "Hydre", "Roi déchu"]
};

export function generateMonster(opts = {}) {
  const ctx = makeCtx(opts);
  const key = ARCHETYPES.some(a => a.key === ctx.chosen) ? ctx.chosen : ctx.pick(ARCHETYPES).key;
  const a = getArchetype(key);
  const profile = archetypeProfile(ctx.level, key);
  const band = buildBand(ctx.level, key);
  const elem = ELEMENTS.includes(ctx.theme);
  // Résiste à son élément, craint l'opposé. Les deux s'équilibrent, et la
  // faiblesse récompense un groupe qui s'est renseigné.
  if (ctx.theme !== "neutre") {
    band.resistancesElem[ctx.theme] = elem ? [30, 50] : [10, 15];
    const opp = OPPOSITE[ctx.theme];
    if (opp) band.resistancesElem[opp] = elem ? [-40, -25] : [-15, -10];
  }

  const bad = presetKeys({ tag: ctx.theme, good: false });
  const items = recommendedAbilities(ctx.level, key).map((spec, i) => {
    const d = abilityItemData(spec, { img: elem ? iconForTag(ctx.theme) : "icons/svg/sword.svg" });
    d.name = i ? `${spec.label} ${ctx.pick(ctx.t.of)}` : (a.livraison === "magique" ? `Trait ${ctx.pick(ctx.t.of)}` : ctx.pick(["Griffes", "Morsure", "Frappe", "Lame"]));
    d.system.tag = elem ? ctx.theme : "neutre";
    d.system.damages = d.system.damages.map(r => ({ ...r, id: uid() }));
    // L'état du thème : au critique sur l'attaque courante, à chaque touche
    // sur la grosse, qui ne sort qu'un tour sur trois.
    if (bad.length) d.system.effectsUI = [{ ...presetFx(ctx.pick(bad), { level: ctx.level, power: 0.6 }), target: "target", when: i ? "hit" : "crit" }];
    d.system.description = "";
    return d;
  });

  const lootQuality = { boss: "epique", elite: "rare" }[key] ?? "ordinaire";
  const loot = [];
  if (opts.loot !== false) {
    const base = { rng: ctx.rng, level: ctx.level, theme: ctx.theme };
    loot.push({ data: generateLoot({ ...base, quality: lootQuality }).data, pct: key === "pietaille" ? 35 : 60, qtyMin: 1, qtyMax: 2 });
    if (key !== "pietaille") loot.push({ data: generateConsumable({ ...base, quality: "ordinaire", theme: "neutre" }).data, pct: 20, qtyMin: 1, qtyMax: 1 });
    if (["elite", "boss"].includes(key)) {
      const gen = ctx.pick([generateWeapon, generateArmor, generateRelic]);
      loot.push({ data: gen({ ...base, quality: lootQuality }).data, pct: key === "boss" ? 100 : 40, qtyMin: 1, qtyMax: 1 });
    }
  }

  const name = `${ctx.pick(CREATURES[key] ?? CREATURES.soldat)}${ctx.theme === "neutre" ? "" : ` ${ctx.pick(ctx.t.of)}`}`;
  const mid = (r) => Math.round((r[0] + r[1]) / 2);
  return {
    kind: "monstre", extras: [], loot, sub: key, level: ctx.level, quality: ctx.quality, score: null,
    tier: `${a.icon} ${a.label} niv. ${ctx.level}`, warnings: [],
    advice: `à jouer par ${a.count}`,
    data: {
      name, type: "monster", img: elem ? iconForTag(ctx.theme) : "icons/svg/skull.svg",
      system: {
        niveau: ctx.level, allonge: a.portee > 3 ? 1 : Math.max(1, a.portee),
        // La fiche d'origine porte déjà une créature moyenne : lisible telle
        // quelle, et chaque token en tire sa propre version dans les plages.
        principales: Object.fromEntries(PRINCIPALES.map(k => [k, mid(band.stats[k])])),
        defenses: Object.fromEntries(Object.entries(band.defenses).map(([k, r]) => [k, mid(r)])),
        resistancesElem: Object.fromEntries(Object.entries(band.resistancesElem).map(([k, r]) => [k, mid(r)])),
        ressources: { pv: { valeur: profile.pv, max: profile.pv }, mana: { valeur: 0, max: 0 }, fatigue: { valeur: 0, max: profile.fatigueMax } },
        pvMax: profile.pv, regeneration: { pv: profile.regenPv, mana: 0 },
        deplacement: { vitesse: profile.vitesse || BASE_VITESSE }, recompenses: { xp: profile.xp },
        gen: { levelsCsv: String(ctx.level), bands: { [String(ctx.level)]: band }, generated: false }
      },
      prototypeToken: { name, actorLink: false, disposition: -1 },
      items
    }
  };
}

export const DIFFICULTIES = {
  facile:    { label: "Facile",    weight: 0.5 },
  normale:   { label: "Normale",   weight: 0.75 },
  difficile: { label: "Difficile", weight: 0.9 },
  boss:      { label: "Boss",      weight: 2.5 }
};

/**
 * Une rencontre : des créatures d'un même thème dont les poids (`fight`, la
 * fraction de combat que vaut un exemplaire) font le total voulu.
 */
export function composeEncounter(opts = {}) {
  const ctx = makeCtx(opts);
  const diff = DIFFICULTIES[ctx.chosen] ? ctx.chosen : "normale";
  const weightOf = (k) => getArchetype(k).fight;
  // Un groupe nombreux encaisse plus de créatures. Leurs PV suivent déjà la
  // taille du groupe (partyRefFor), d'où une racine plutôt qu'un rapport entier.
  let left = DIFFICULTIES[diff].weight * Math.sqrt(partyRefFor(ctx.level).size / 3);
  const counts = {};
  const put = (k) => { counts[k] = (counts[k] ?? 0) + 1; left -= weightOf(k); };
  if (diff === "boss") {
    // Au niveau 1-2, un boss est à la limite du massacre (GUIDE_PROGRESSION, 2 bis).
    put(ctx.level < 3 ? "elite" : "boss");
    if (ctx.level < 3) { put("pietaille"); put("pietaille"); }
    return { counts, difficulty: diff };
  }
  const lead = ctx.shuffle(["soldat", "brute", "rodeur", "mage", ...(DIFFICULTIES[diff].weight >= 1 ? ["elite"] : [])])
    .find(k => weightOf(k) <= left + 0.05);
  if (lead) put(lead);
  // Trois sortes de créatures au plus : au-delà, le MJ ne s'y retrouve plus.
  let guard = 0;
  while (left > 0.1 && guard++ < 30) {
    const known = Object.keys(counts);
    const pool = (known.length >= 3 ? known : ["pietaille", "soldat", "rodeur", "mage", "brute"])
      .filter(k => weightOf(k) <= left + 0.05);
    if (!pool.length) break;
    put(ctx.pick(pool));
  }
  return { counts, difficulty: diff };
}

export function generateEncounter(opts = {}) {
  const ctx = makeCtx(opts);
  const { counts } = composeEncounter({ ...opts, theme: ctx.theme, level: ctx.level });
  return Object.entries(counts).map(([sub, count]) => {
    const m = generateMonster({ ...opts, sub, theme: ctx.theme, level: ctx.level });
    m.advice = `en placer ${count}`;
    m.count = count;
    return m;
  });
}

/* ------------------------------------------------------------ */
/* Entrée unique                                                */
/* ------------------------------------------------------------ */

const labels = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v : v.label]));
const POOLS = { physique: "Combat", magique: "Magie", defense: "Protection", mobile: "Agilité" };

/** Ce que la fenêtre propose : type → sous-types et réglages utiles. */
export const KINDS = {
  arme:        { label: "⚔️ Arme", gen: generateWeapon, subs: () => labels(WEAPONS), quality: true, theme: true },
  armure:      { label: "🛡️ Armure", gen: generateArmor, quality: true, theme: true,
    subs: () => ({ tete: "Tête", torse: "Torse", taille: "Taille", bras: "Bras", mains: "Mains", jambes: "Jambes", pieds: "Pieds", mainGauche: "Bouclier" }), materials: () => labels(ARMOR_MATERIALS) },
  relique:     { label: "💍 Relique", gen: generateRelic, subs: () => POOLS, quality: true, theme: true },
  sort:        { label: "✨ Sort", gen: generateSpell, subs: () => labels(SPELL_KINDS), quality: true, theme: true },
  talent:      { label: "🎭 Talent", gen: generateTalent, subs: () => POOLS, quality: true, theme: true },
  consommable: { label: "🧪 Consommable", gen: generateConsumable, subs: () => CONSUMABLES, quality: true, theme: true },
  butin:       { label: "🎒 Matériau", gen: generateLoot, subs: () => ({}), quality: true, theme: true },
  personnage:  { label: "🧙 Personnage", gen: generateCharacter, subs: () => labels(CLASSES), quality: true, theme: true, actor: true },
  pnj:         { label: "🗣️ PNJ", gen: (o) => generateCharacter({ ...o, npc: true }), subs: () => labels(CLASSES), quality: true, theme: true, actor: true },
  monstre:     { label: "👹 Monstre", gen: generateMonster, subs: () => labels(Object.fromEntries(ARCHETYPES.map(a => [a.key, a]))), theme: true, actor: true },
  rencontre:   { label: "🔥 Rencontre", gen: generateEncounter, subs: () => labels(DIFFICULTIES), theme: true, actor: true }
};

/** Génère `count` résultats. Une rencontre en rend un par sorte de créature. */
export function generate(kind, opts = {}) {
  const k = KINDS[kind];
  if (!k) return [];
  const out = [];
  const times = kind === "rencontre" ? 1 : Math.max(1, Math.min(30, n(opts.count, 1)));
  for (let i = 0; i < times; i++) out.push(...[k.gen(opts)].flat());
  return out;
}
