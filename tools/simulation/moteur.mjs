// tools/simulation/moteur.mjs
//
// Fait tourner le VRAI moteur du système hors de Foundry : RPGActor.prepareDerivedData
// (stats dérivées, équipement, états, épuisement), computeTN, computeFinalDamage.
// Foundry est remplacé par des bouchons ; aucune formule n'est recopiée ici.
//
//   node tools/simulation/moteur.mjs              → chaque archétype face au PJ de référence
//   node tools/simulation/boss-contre-groupe.mjs  → boss contre 4 PJ équipés (voir ce fichier)
//
// À relancer après tout changement de formule de combat ou de calibrage : la pesée
// partage les hypothèses du calibrage et ne voit pas un écart avec le moteur.
import { fileURLToPath, pathToFileURL } from "url";
import path from "path";
export const ROOT = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")).href + "/";
const P = () => new Proxy(function(){}, { get:(t,k)=> k===Symbol.toPrimitive? ()=>0 : (k==="then"? undefined : P()), apply:()=>P(), construct:()=>P() });
for (const g of ["CONFIG","CONST","Hooks","ui","canvas","Item","ChatMessage","Roll","fromUuid","fromUuidSync","Handlebars","PIXI","Folder","JournalEntry"]) globalThis[g]=P();
globalThis.foundry = { utils: { deepClone: (o)=>structuredClone(o), randomID:()=>"x", getProperty:(o,p)=>p.split(".").reduce((a,k)=>a?.[k],o) } };
globalThis.game = { settings: { get: () => { throw 0; } }, user: { isGM: true } };
globalThis.Actor = class { constructor(d){ Object.assign(this, d); this.items = d.items ?? []; this.flags = d.flags ?? {}; } prepareDerivedData(){} getRollData(){ return {}; } getFlag(s,k){ return this.flags?.[s]?.[k]; } getActiveTokens(){ return []; } };
const { RPGActor } = await import(ROOT + "module/documents/actor.js");
const A = await import(ROOT + "module/rules/monster-archetypes.js");
const T = await import(ROOT + "module/rules/monster-themes.js");
const C = await import(ROOT + "module/rules/combat.js");
const V = await import(ROOT + "module/rules/item-value.js");
const midOf = (r) => Math.round((Number(r[0]) + Number(r[1])) / 2);
const diceAvg = (e) => { const m = String(e).match(/^(\d+)d(\d+)$/); return m ? m[1]*(+m[2]+1)/2 : 0; };

export function makeMonster(lvl, arch, theme = "aucun", levels = [lvl]) {
  const band = T.applyThemeToBand(A.buildBand(lvl, arch), theme, lvl, arch);
  const items = T.themedAbilitiesForLevels(levels, arch, theme).map(s => T.themedAbilityItemData(s));
  const sys = { niveau: lvl,
    principales: Object.fromEntries(Object.entries(band.stats).map(([k,r]) => [k, midOf(r)])),
    defenses: Object.fromEntries(Object.entries(band.defenses).map(([k,r]) => [k, midOf(r)])),
    base: { pvMax: midOf(band.pv), regenPv: midOf(band.regenPv), vitesse: midOf(band.vitesse), fatigueMax: midOf(band.fatigueMax),
            toucherPhysique: midOf(band.toucherPhysique), toucherMagique: midOf(band.toucherMagique) },
    regeneration: { pv: midOf(band.regenPv), mana: 0 }, deplacement: { vitesse: midOf(band.vitesse) },
    resistancesElem: Object.fromEntries(Object.entries(band.resistancesElem).map(([k,r]) => [k, midOf(r)])),
    ressources: { pv: { valeur: null, max: null }, mana: {valeur:0,max:0}, fatigue: {valeur:0,max:10} }, etatsActifs: [] };
  const a = new RPGActor({ type: "monster", name: arch, id: "m", system: sys, items });
  a._src = structuredClone(sys);
  a.prepareDerivedData(); return a;
}
export function makePJ(lvl) {
  const R = V.partyRefFor(lvl);
  const base = R.dexterite - lvl;                      // effectif = référence
  const end = base + lvl;
  // score d'armure tel que la réduction vaille celle de la référence
  const score = Math.round(160 * R.reductionPct / (100 - R.reductionPct)) - Math.floor(end / 3);
  const sys = { niveau: lvl, principales: { force: base, intelligence: base, dexterite: base, acuite: base, endurance: base },
    defenses: { armureFixe: 0, resistanceFixe: 0, scoreArmure: score, scoreResistance: score },
    base: { pvMax: R.pv - Math.floor(end / 5) }, regeneration: { pv: R.regenPv, mana: 1 },
    ressources: { pv: { valeur: null, max: null }, mana: {valeur:5,max:5}, fatigue: {valeur:0,max:10} }, etatsActifs: [] };
  const a = new RPGActor({ type: "character", name: "PJ", id: "p", system: sys, items: [] });
  a.prepareDerivedData(); return { actor: a, R };
}
const hitChance = (tn) => (21 - Math.min(16, Math.max(6, tn))) / 20;
export function duel(lvl, arch, theme = "aucun", levels = [lvl], mods = {}) {
  const M = makeMonster(lvl, arch, theme, levels); const { actor: PJ, R } = makePJ(lvl);
  if (mods.pjEsquive) PJ.system.derived.esquive = mods.pjEsquive;
  const a = A.getArchetype(arch);
  // groupe → monstre (arme physique)
  const sword = { type: "weapon", system: { livraison: "physique", difficulte: 0 } };
  const tnP = C.computeTN(PJ, M, sword, { friendly: false, rangeDiff: 0 }).tnFinal;
  const landP = C.computeFinalDamage({ targetActor: M, livraison: "physique", rawDamage: R.damagePerHit }).final;
  const dps = R.size * hitChance(tnP) * landP - M.system.regeneration.pv;
  const tours = M.system.ressources.pv.max / Math.max(0.01, dps);
  // monstre → PJ
  const per = M.items.map(it => { const d = it.system.damages[0];
    const tn = C.computeTN(M, PJ, it, { friendly: false, rangeDiff: 0 }).tnFinal;
    const raw = diceAvg(d.dice) + d.flat + Math.floor((M.system.derived.effective.principales[d.stat] ?? 0) / d.per) * d.perStep;
    const fx = it.system.effectsUI?.[0]; const dot = fx?.tick?.mode === "damage" ? fx.tick.flat : 0;
    const land = C.computeFinalDamage({ targetActor: PJ, livraison: d.livraison, rawDamage: raw, tag: it.system.tag }).final;
    return { h: hitChance(tn), land, cd: it.system.cooldown.max, dot, dur: fx?.duration ?? 0, tn }; });
  let perTurn;
  if (per.length > 1) { const [b, s] = per; const rate = 1/(1+s.cd);
    perTurn = (1-rate) * b.h * b.land + rate * (s.h * s.land) + s.dot * (1 - Math.pow(1 - s.h*rate, s.dur)); }
  else { const b = per[0]; perTurn = b.h * b.land + b.dot * (1 - Math.pow(1 - b.h, b.dur)); }
  const share = (perTurn - R.regenPv / a.count) / R.pv;
  return { tnP, tnM: per.map(x=>x.tn).join("/"), tours: +tours.toFixed(1), tkill: a.tkill, share: +(share*100).toFixed(1), cible: a.share*100, pv: M.system.ressources.pv.max };
}
if (process.argv[1].endsWith("moteur.mjs")) {
  for (const lvl of [1,3,5,8,10,12]) for (const arch of ["pietaille","soldat","brute","rodeur","mage","elite","boss"]) {
    const r = duel(lvl, arch);
    const flag = (Math.abs(r.tours - r.tkill)/r.tkill > 0.2 || Math.abs(r.share - r.cible)/r.cible > 0.2) ? "  <<<" : "";
    console.log(`niv ${String(lvl).padStart(2)} ${arch.padEnd(9)} TN groupe→monstre ${r.tnP}  monstre→PJ ${r.tnM.padEnd(5)} | tours ${String(r.tours).padStart(5)} (visé ${r.tkill}) | part PV/tour ${String(r.share).padStart(5)} % (visé ${r.cible})${flag}`);
  }
}
