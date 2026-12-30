// module/rules/effect-presets.js
//
// Des valeurs de départ pour les effets du catalogue (effect-library.js).
//
// Le catalogue ne porte que des noms : choisir « Brûlure » laissait vingt champs
// à zéro. Un préréglage les remplit au niveau du groupe, et tout reste
// modifiable ensuite. Trois endroits s'en servent : la fiche de sort, l'éditeur
// d'état, et le générateur (generator.js), qui les dose avec `power`.
//
// Un état personnalisé (custom-states.js) porte son propre modèle ; il passe
// avant la table d'ici.

import { getEffectDef, normalizeEffectTag } from "./effect-library.js";

const P = "pct", F = "flat";

/**
 * good : profite à qui le porte. dur : tours. tn : seuil de retrait.
 * tick : dégâts (+) ou soins (−) par tour. fat : fatigue par tour.
 * mods : [stat, mode, valeur]. dmgRes : [type, %]. aura : [rayon, cible].
 * atk : bonus aux attaques. move : type de déplacement accordé.
 *
 * Les caractéristiques semblent généreuses à dessein : le seuil de touché
 * compare (100 + attaque) à (100 + défense) et les dégâts comptent un point par
 * tranche de 10. Un « +3 Force pendant 3 tours » ne changeait donc rien.
 */
const PRESETS = {
  // Feu
  ardeur:        { good: 1, dur: 3, mods: [["force", F, 9], ["toucherPhysique", F, 1]] },
  combustion:    { dur: 2, tn: 12, tick: 4 },
  brulure:       { dur: 3, tn: 11, tick: 3 },
  surchauffe:    { dur: 3, tn: 11, fat: 2, mods: [["resistanceFixe", F, -1]] },
  braises:       { dur: 5, tn: 10, tick: 1 },
  fournaise:     { good: 1, dur: 3, tick: 2, aura: [3, "enemies"], dmgRes: ["feu", 25] },
  cendres:       { dur: 2, tn: 11, mods: [["acuite", F, -9], ["toucherPhysique", F, -1]] },
  incandescence: { good: 1, dur: 3, atk: { flat: 2, tag: "feu" } },
  // Air
  asphyxie:      { dur: 2, tn: 12, tick: 2, fat: 2 },
  levitation:    { good: 1, dur: 3, move: "volant" },
  acceleration:  { good: 1, dur: 3, mods: [["vitesse", P, 40]] },
  legerete:      { good: 1, dur: 3, mods: [["dexterite", F, 9], ["vitesse", F, 2]] },
  bourrasque:    { dur: 1, tn: 10, mods: [["vitesse", P, -50], ["dexterite", F, -6]] },
  vent_contraire:{ dur: 2, tn: 10, mods: [["toucherPhysique", F, -2]] },
  second_souffle:{ good: 1, dur: 3, fat: -2 },
  insaisissable: { good: 1, dur: 2, mods: [["dexterite", F, 12], ["acuite", F, 12]] },
  // Eau
  purification:  { good: 1, dur: 3, mods: [["retraitMod", F, -3]] },
  dissolution:   { dur: 3, tn: 11, mods: [["scoreArmure", F, -15]] },
  regeneration:  { good: 1, dur: 4, tick: -2 },
  benediction_eau:{ good: 1, dur: 3, tick: -1, mods: [["resistanceFixe", F, 1]] },
  noyade:        { dur: 2, tn: 12, tick: 3, fat: 1 },
  fluidite:      { good: 1, dur: 3, mods: [["dexterite", F, 9], ["vitesse", F, 1]] },
  flux_mystique: { good: 1, dur: 4, mods: [["regenMana", F, 1]] },
  courant:       { dur: 2, tn: 10, mods: [["vitesse", P, -40]] },
  // Glace
  engourdissement:{ dur: 2, tn: 10, mods: [["dexterite", F, -9]] },
  gel:           { dur: 1, tn: 12, mods: [["vitesse", P, -100], ["dexterite", F, -12]] },
  engelure:      { dur: 3, tn: 10, tick: 2, mods: [["vitesse", P, -20]] },
  armure_glace:  { good: 1, dur: 3, mods: [["armureFixe", F, 1], ["scoreArmure", F, 10]], dmgRes: ["glace", 25] },
  givre:         { dur: 2, tn: 10, mods: [["vitesse", P, -40]] },
  frisson:       { dur: 3, tn: 10, fat: 1, mods: [["regenPv", F, -1]] },
  cristallisation:{ dur: 1, tn: 12, mods: [["vitesse", P, -100], ["armureFixe", F, 3]] },
  hypothermie:   { dur: 4, tn: 12, tick: 2, fat: 1 },
  // Éclair
  conduction:    { dur: 3, tn: 11, dmgRes: ["eclair", -25] },
  choc:          { dur: 1, tn: 10, mods: [["toucherPhysique", F, -2], ["toucherMagique", F, -2]] },
  surtension:    { dur: 2, tn: 11, tick: 3 },
  paralysie:     { dur: 1, tn: 13, mods: [["vitesse", P, -100], ["dexterite", F, -15]] },
  statique:      { good: 1, dur: 3, tick: 2, aura: [2, "enemies"] },
  celerite:      { good: 1, dur: 3, mods: [["initiativeMod", F, 10], ["vitesse", F, 3]] },
  court_circuit: { dur: 3, tn: 11, mods: [["regenMana", F, -1], ["toucherMagique", F, -1]] },
  arc_electrique:{ good: 1, dur: 3, atk: { dice: "1d4", tag: "eclair" } },
  // Terre
  empoisonnement:{ dur: 4, tn: 12, tick: 2 },
  carapace:      { good: 1, dur: 3, mods: [["armureFixe", F, 1], ["scoreArmure", F, 15]] },
  enlisement:    { dur: 2, tn: 11, mods: [["vitesse", P, -60]] },
  endurance_tellurique: { good: 1, dur: 4, mods: [["endurance", F, 10], ["pvMax", F, 5]] },
  ancrage:       { good: 1, dur: 3, mods: [["scoreArmure", F, 15], ["vitesse", P, -30]] },
  racines:       { dur: 2, tn: 12, mods: [["vitesse", P, -100]] },
  petrification: { dur: 1, tn: 14, mods: [["vitesse", P, -100], ["dexterite", F, -15], ["armureFixe", F, 3]] },
  poussiere:     { dur: 2, tn: 10, mods: [["acuite", F, -12]] },
  // Neutre
  dissipation:   { dur: 2, tn: 11, mods: [["toucherMagique", F, -2]] },
  silence:       { dur: 1, tn: 12, mods: [["toucherMagique", F, -5]] },
  renforcement:  { good: 1, dur: 3, mods: [["force", F, 9], ["intelligence", F, 9]] },
  drain:         { dur: 3, tn: 11, tick: 2, mods: [["regenMana", F, -1]] },
  amelioration:  { good: 1, dur: 3, mods: [["toucherPhysique", F, 1], ["toucherMagique", F, 1]] },
  affaiblissement:{ dur: 3, tn: 11, mods: [["force", F, -12], ["intelligence", F, -12]] },
  malediction:   { dur: 5, tn: 14, mods: [["dexterite", F, -6], ["acuite", F, -6], ["endurance", F, -6]] },
  marque:        { dur: 3, tn: 12, dmgRes: ["physique", -20] },
  barriere:      { good: 1, dur: 3, mods: [["armureFixe", F, 1], ["resistanceFixe", F, 1]] },
  // Physique
  hemorragie:    { dur: 3, tn: 13, tick: 4 },
  adrenaline:    { good: 1, dur: 2, fat: -1, mods: [["vitesse", F, 3], ["force", F, 9]] },
  saignement:    { dur: 3, tn: 11, tick: 2 },
  etourdissement:{ dur: 1, tn: 12, mods: [["toucherPhysique", F, -3], ["toucherMagique", F, -3], ["vitesse", P, -50]] },
  rage:          { good: 1, dur: 3, atk: { pct: 25, scope: "arme" }, mods: [["scoreArmure", F, -15]] },
  contusion:     { dur: 2, tn: 10, mods: [["force", F, -9]] },
  desarmement:   { dur: 1, tn: 12, mods: [["toucherPhysique", F, -4]] },
  fracture:      { dur: 4, tn: 14, mods: [["dexterite", F, -9], ["vitesse", P, -30]] },
  entrave:       { dur: 2, tn: 12, mods: [["vitesse", P, -100]] },
  renversement:  { dur: 1, tn: 10, mods: [["dexterite", F, -12], ["vitesse", P, -50]] },
  garde:         { good: 1, dur: 2, mods: [["armureFixe", F, 2], ["vitesse", P, -30]] },
  provocation:   { dur: 2, tn: 11, mods: [["acuite", F, -6], ["toucherPhysique", F, -1]] },
  // Lumière
  serenite:      { good: 1, dur: 3, mods: [["acuite", F, 9], ["retraitMod", F, -2]] },
  rayonnement:   { good: 1, dur: 3, tick: -1, aura: [3, "allies"] },
  eblouissement: { dur: 1, tn: 11, mods: [["toucherPhysique", F, -3], ["acuite", F, -9]] },
  nyctalope:     { good: 1, dur: 5, mods: [["acuite", F, 9]] },
  sanctuaire:    { good: 1, dur: 3, mods: [["armureFixe", F, 1], ["resistanceFixe", F, 1]], aura: [3, "allies"] },
  guerison:      { good: 1, dur: 3, tick: -3 },
  jugement:      { dur: 3, tn: 12, dmgRes: ["lumiere", -30] },
  revelation:    { dur: 3, tn: 11, mods: [["dexterite", F, -9]] },
  // Obscurité
  cecite:        { dur: 1, tn: 12, mods: [["toucherPhysique", F, -4], ["toucherMagique", F, -2]] },
  terreur:       { dur: 2, tn: 12, mods: [["toucherPhysique", F, -2], ["toucherMagique", F, -2]] },
  corruption:    { dur: 4, tn: 13, tick: 2, mods: [["endurance", F, -6]] },
  tenebre:       { dur: 2, tn: 11, mods: [["acuite", F, -12]] },
  necrose:       { dur: 3, tn: 13, tick: 2, mods: [["regenPv", F, -2]] },
  ombre:         { good: 1, dur: 3, mods: [["dexterite", F, 12]] },
  desespoir:     { dur: 3, tn: 12, mods: [["force", F, -9], ["intelligence", F, -9]] },
  cauchemar:     { dur: 3, tn: 12, tick: 2, mods: [["regenMana", F, -1]] }
};

const n = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

// Un point d'armure fixe ou de toucher vaut le même prix à tout niveau : ces
// stats ne montent que d'un cran tous les cinq niveaux. Un pourcentage, une
// vitesse ou une régénération ne montent pas du tout.
const STEP_STATS = new Set(["armureFixe", "resistanceFixe", "toucherPhysique", "toucherMagique"]);
const STILL_STATS = new Set(["vitesse", "regenPv", "regenMana", "retraitMod", "initiativeMod"]);

const signedRound = (v) => Math.sign(v) * Math.max(1, Math.round(Math.abs(v)));

/** Valeur d'un modificateur à ce niveau, dosée. */
export function scaleMod(stat, mode, value, level, power) {
  if (!value) return 0;
  if (mode === P) return Math.sign(value) * Math.min(100, Math.max(5, Math.round(Math.abs(value) * power / 5) * 5));
  if (STILL_STATS.has(stat)) return signedRound(value * power);
  if (STEP_STATS.has(stat)) return signedRound(value * power + Math.sign(value) * Math.floor((level - 1) / 5));
  return signedRound(value * power * (1 + 0.15 * (level - 1)));
}

export const hasPreset = (key) => !!(PRESETS[key] || getEffectDef(key)?.model);
export const isGoodEffect = (key) => !!PRESETS[key]?.good;

/** Clés du catalogue pourvues d'un préréglage, filtrées. */
export function presetKeys({ tag = null, good = null, aura = null } = {}) {
  return Object.keys(PRESETS).filter(k => {
    const p = PRESETS[k];
    return (tag === null || normalizeEffectTag(getEffectDef(k)?.tag) === tag)
      && (good === null || !!p.good === good)
      && (aura === null || !!p.aura === aura);
  });
}

/** Un effet de sort vierge : la seule liste de ses champs. */
export function blankFx() {
  return {
    id: foundry.utils.randomID(),
    effectKey: "", label: "", target: "target", when: "hit",
    duration: 3, permanent: false,
    isAura: false, auraMin: 0, auraMax: 3, auraTarget: "allies",
    details: "", tag: "",
    tick: { mode: "none", flat: 0, dice: "", stat: "", per: 10, perStep: 0, livraison: "magique" },
    fatigueDot: 0, removeBaseTN: 0, movementTypeGrant: "",
    resistDamageTag: "", resistDamagePct: 0,
    // Bonus aux attaques : éteint tant qu'aucune portée n'est choisie.
    atkScope: "", atkCategories: [], atkSpellTags: [], atkFlat: 0, atkPct: 0, atkDice: "",
    atkLivraison: "", atkTag: "",
    atkFxLabel: "", atkFxWhen: "hit", atkFxDuration: 1, atkFxRemoveTN: 0,
    atkFxTag: "", atkFxDotMode: "none", atkFxDotBase: 0, atkFxDotStat: "", atkFxDotPer: 10,
    mods: [], resists: []
  };
}

/** Rien n'y est encore réglé ? Un préréglage ne remplace jamais une saisie. */
export function fxIsEmpty(fx) {
  return !(fx?.mods ?? []).length && !(fx?.resists ?? []).length
    && !n(fx?.tick?.flat) && !String(fx?.tick?.dice ?? "").trim() && !n(fx?.tick?.perStep)
    && !n(fx?.fatigueDot) && !fx?.resistDamagePct && !fx?.atkScope && !fx?.movementTypeGrant;
}

/**
 * Un effet du catalogue rempli, au format de la fiche de sort (`effectsUI[]`).
 * Rend null si le catalogue ne connaît pas la clé.
 */
export function presetFx(key, { level = 1, power = 1 } = {}) {
  const def = getEffectDef(key);
  if (!def) return null;
  const fx = { ...blankFx(), effectKey: key, label: def.label, tag: normalizeEffectTag(def.tag) };
  if (def.model) return { ...fx, ...fxFromState(def.model), id: fx.id, effectKey: key, label: def.label };
  const p = PRESETS[key];
  if (!p) return fx;

  fx.duration = p.dur;
  fx.removeBaseTN = p.tn ?? 0;
  fx.target = p.good ? "self" : "target";
  if (p.tick) {
    const v = Math.max(1, Math.round(Math.abs(p.tick) * power * (1 + 0.15 * (level - 1))));
    fx.tick = { ...fx.tick, mode: p.tick > 0 ? "damage" : "heal", flat: v };
  }
  if (p.fat) fx.fatigueDot = signedRound(p.fat * power);
  fx.mods = (p.mods ?? []).map(([stat, mode, value]) => {
    const v = scaleMod(stat, mode, value, level, power);
    return { stat, mode, sens: v < 0 ? "malus" : "bonus", value: v };
  });
  if (p.dmgRes) {
    fx.resistDamageTag = p.dmgRes[0];
    fx.resistDamagePct = scaleMod("", P, p.dmgRes[1], level, power);
  }
  if (p.aura) Object.assign(fx, { isAura: true, auraMax: p.aura[0], auraTarget: p.aura[1] });
  if (p.move) fx.movementTypeGrant = p.move;
  if (p.atk) {
    fx.atkScope = p.atk.scope ?? "toutes";
    fx.atkFlat = p.atk.flat ? scaleMod("", F, p.atk.flat, level, power) : 0;
    fx.atkPct = p.atk.pct ? scaleMod("", P, p.atk.pct, level, power) : 0;
    fx.atkDice = p.atk.dice ?? "";
    fx.atkTag = p.atk.tag ?? "";
  }
  return fx;
}

/** Un état (forme de `etatsActifs`) relu comme un effet de sort. */
export function fxFromState(st) {
  const per = n(st?.dot?.perTick ?? st?.dot?.flat);
  const atk = st?.attackBonus ?? null;
  const rows = [];
  for (const [stat, m] of Object.entries(st?.mods ?? {})) {
    if (stat === "movementTypeGrant") continue;
    for (const mode of [F, P]) {
      const v = n(m?.[mode]);
      if (v) rows.push({ stat, mode, sens: v < 0 ? "malus" : "bonus", value: v });
    }
  }
  const fx = {
    label: st?.label ?? "", tag: normalizeEffectTag(st?.tag),
    duration: Math.max(1, n(st?.duration, 1)), permanent: !!st?.permanent,
    isAura: !!st?.isAura, auraMin: n(st?.aura?.min), auraMax: n(st?.aura?.max, 3),
    auraTarget: st?.aura?.target ?? "allies",
    tick: {
      mode: per < 0 ? "heal" : (per > 0 || st?.dot?.formula ? "damage" : "none"),
      flat: Math.abs(per), dice: st?.dot?.formula ?? "", stat: "", per: 10, perStep: 0,
      livraison: st?.dot?.livraison ?? ""
    },
    fatigueDot: n(st?.dot?.fatiguePerTick),
    removeBaseTN: n(st?.removeBaseTN) || n(st?.removeDifficulty) || n(st?.cleanseDC),
    movementTypeGrant: st?.mods?.movementTypeGrant ?? "",
    mods: rows,
    resists: foundry.utils.deepClone(st?.resistances ?? (st?.resistance ? [st.resistance] : [])),
    resistDamageTag: st?.resistanceDamage?.tag ?? "",
    resistDamagePct: n(st?.resistanceDamage?.pct)
  };
  if (atk) Object.assign(fx, {
    atkScope: atk.scope ?? "arme", atkCategories: atk.categories ?? [], atkSpellTags: atk.spellTags ?? [],
    atkFlat: n(atk.flat), atkPct: n(atk.pct), atkDice: atk.dice ?? "",
    atkLivraison: atk.livraison ?? "", atkTag: atk.tag ?? "",
    ...(atk.effect ? {
      atkFxLabel: atk.effect.label, atkFxWhen: atk.effect.when, atkFxDuration: atk.effect.duration,
      atkFxRemoveTN: n(atk.effect.removeBaseTN), atkFxTag: atk.effect.tag ?? "",
      atkFxDotMode: atk.effect.dot?.mode ?? "none", atkFxDotBase: n(atk.effect.dot?.base),
      atkFxDotStat: atk.effect.dot?.stat ?? "", atkFxDotPer: n(atk.effect.dot?.per, 10),
      atkFxMods: atk.effect.mods ?? []
    } : {})
  });
  return fx;
}
