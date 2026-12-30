// module/rules/zone-effects.js
//
// Zones de terrain avec effet : pièges cachés déclenchés au passage, murs de
// ronces/glace posés par un sort de zone, nuage toxique qui empoisonne qui
// s'y attarde... Un seul comportement de région générique (zoneEffet),
// configurable par le MJ, réutilisé pour tous ces cas :
//   - dégâts directs à l'entrée (formule de dés + type de livraison)
//   - état actif appliqué à l'entrée (label, durée, DOT, malus de vitesse)
//   - ralentissement (jusqu'à quasi-impassable) — pas de vrai refus de
//     passage, cohérent avec le reste du système de terrain (region-
//     behaviors.js documente "impassable" mais ne l'applique nulle part)
//   - masquée aux joueurs (piège) ou visible (mur de glace d'un sort)
//   - détectable par un jet de Perception (declareZonePerceptionCheck)
//
// Déclenchement : automatique, mais seulement à la VALIDATION MJ du
// déplacement (action-confirm.js, branche "move" confirmée) — jamais avant,
// pour rester dans le flux déclare → MJ valide → résout du reste du système.

import { computeFinalDamage, applyFinalDamage } from "./combat.js";
import { hpSecret } from "./chat-visibility.js";
import { isImmuneToTerrain } from "./movement-types.js";
import { applyResistances } from "./resistances.js";
import { writeStateOn } from "./status-effects.js";
import { listEffects, EFFECT_TAGS } from "./effect-library.js";
import { DAMAGE_TYPES, DAMAGE_TYPE_KEYS } from "./damage-types.js";
import { applyUiTheme, restoreScrollPositions } from "../sheets/sheet-helpers.js";
import { skillLevel } from "./skills.js";

// Clé NON préfixée : comme pour Actor/Item (Actors.registerSheet("rpg", ...,
// { types: ["character"] }) — jamais "rpg.character"), un sous-type de
// document déclaré par le SYSTÈME lui-même dans system.json n'est pas
// préfixé par l'id du système ; seul un MODULE préfixerait ("moduleid.type").
// Un "rpg." ici ferait que CONFIG.RegionBehavior.dataModels ne contient
// jamais la clé que Foundry assigne réellement au document créé depuis le
// menu « Ajouter un comportement » (qui lit system.json tel quel).
export const BEHAVIOR_KEY = "zoneEffet";

function n(v, d = 0) { const x = Number(v); return Number.isFinite(x) ? x : d; }

function slugKey(s) {
  return String(s ?? "")
    .trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "zone";
}

// `elevation` doit toujours être un nombre — jamais omis. RegionDocument#testPoint
// compare l'élévation du point aux bornes d'élévation de la région, et en JS
// `undefined >= -Infinity` vaut `false` : un point sans élévation échoue cette
// comparaison même pour une région sans restriction d'élévation (voir la même
// note, plus détaillée, sur _pointInRegion dans region-behaviors.js).
function _pointInRegion(region, x, y, elevation = 0) {
  try {
    if (region.document?.testPoint) return region.document.testPoint({ x, y, elevation });
    if (region.polygon?.contains) return region.polygon.contains(x, y);
    if (region.polygons?.some(p => p.contains?.(x, y))) return true;
    const b = region.bounds;
    if (b && !(x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height)) return false;
    return true;
  } catch { return false; }
}

/**
 * Convertit `system.effectMods` (tableau [{stat, mode, value}], value déjà
 * SIGNÉE — négatif = malus, même convention que normMods() dans la fiche de
 * sort) vers le format {stat: {flat, pct}} que sumActiveEffectMods() (status-
 * effects.js) lit pour calculer les stats dérivées. C'est le format MODERNE
 * (KEY_TO_BUCKET y couvre toucherPhysique/toucherMagique/fatigueMax/podsMax
 * en plus des stats de base) — pas l'ancien modsFlat.groupe.stat restreint
 * qu'utilisait l'ancien applyEffect() (supprimé), qui ignorait silencieusement
 * ces 4 stats-là faute de bucket prévu pour elles.
 */
function modsToBuckets(entries) {
  const out = {};
  for (const m of (Array.isArray(entries) ? entries : [])) {
    const stat = String(m?.stat ?? "").trim();
    if (!stat) continue;
    const mode = m?.mode === "pct" ? "pct" : "flat";
    const v = n(m?.value, 0);
    if (!out[stat]) out[stat] = { flat: 0, pct: 0 };
    out[stat][mode] += v;
  }
  return out;
}

/**
 * Applique un état de zone/piège à une cible, résistances comprises (même
 * primitive — applyResistances() de resistances.js — que le système de
 * sorts ; ce fichier est explicitement cité dans son en-tête comme un futur
 * consommateur : "sorts, catalogue MJ, futurs pièges"). Remplace par clé
 * (stacking "replace") plutôt que d'empiler : redéclencher la même zone
 * persistante sur la même cible rafraîchit sa durée au lieu d'accumuler des
 * doublons — même règle que partout ailleurs (writeStateOn).
 */
async function applyZoneStateEffect(actor, state) {
  const adjusted = applyResistances(actor, state);
  if (adjusted?._resisted) {
    return { applied: false, resisted: true, resistanceInfo: adjusted.resistanceInfo };
  }

  // Remplacement par clé ET par libellé : une zone qui pose « Brûlure » sur
  // une cible déjà brûlée par un sort écrivait une seconde ligne homonyme,
  // avec son propre décompte. writeStateOn (status-effects.js) porte la
  // règle commune et dépose un passif du même nom.
  const current = Array.isArray(actor.system?.etatsActifs) ? actor.system.etatsActifs : [];
  const sameKey = adjusted.key
    ? current.filter(e => e?.key === adjusted.key && e?.id !== adjusted.id) : [];
  if (sameKey.length) {
    const ids = new Set(sameKey.map(e => e.id));
    await actor.update({ "system.etatsActifs": current.filter(e => !ids.has(e.id)) });
  }

  const { droppedPassif } = await writeStateOn(actor, adjusted);

  return { applied: true, resisted: false, state: adjusted, droppedPassif };
}

/** Régions actives à (x,y[,élévation]) portant un comportement zoneEffet. */
export function getZoneEffectsAt(x, y, elevation = 0) {
  if (!canvas?.regions?.placeables) return [];
  const out = [];
  for (const region of canvas.regions.placeables) {
    if (!_pointInRegion(region, x, y, elevation)) continue;
    for (const behavior of (region.document?.behaviors ?? [])) {
      if (String(behavior.type ?? "") !== BEHAVIOR_KEY) continue;
      if (behavior.system?.enabled === false) continue;
      out.push({ region, behavior });
    }
  }
  return out;
}

/**
 * Le filtre de cible (système.targetDisposition) compare la DISPOSITION du
 * token qui marche dessus — pas le type d'acteur — même logique que
 * areOpposedDisp() dans movement-tracker.js (un PNJ hostile est un
 * "character" comme un joueur). "tous" (défaut) ne filtre rien : un piège
 * déjà configuré avant l'ajout de ce champ garde son comportement d'origine.
 */
function _targetMatchesDisposition(sys, moverTokenDoc) {
  const want = String(sys.targetDisposition ?? "tous");
  if (want === "tous") return true;
  const D = CONST?.TOKEN_DISPOSITIONS ?? { FRIENDLY: 1, HOSTILE: -1 };
  const disp = moverTokenDoc?.disposition;
  if (want === "allies") return disp === D.FRIENDLY;
  if (want === "hostiles") return disp === D.HOSTILE;
  return true;
}

/** Multiplicateur de vitesse le plus pénalisant parmi les zones à ce point (1 = aucun). */
export function getZoneSpeedMultAt(x, y, elevation = 0) {
  let mult = 1;
  for (const { behavior } of getZoneEffectsAt(x, y, elevation)) {
    const m = n(behavior.system?.speedMult, 1);
    if (m < mult) mult = m;
  }
  return mult;
}

/**
 * Zones rencontrées n'importe où sur un TRAJET (pas seulement à son point
 * d'arrivée) — même sous-découpage par pas d'environ une demi-case que
 * calculateMovementCost() dans region-behaviors.js, pour la même raison :
 * un piège traversé en passant, sans que le déplacement s'y arrête, tombe
 * hors du point d'arrivée dès que la case finale n'est pas elle-même dans la
 * zone. Dédupliqué par comportement (région+behavior), pas par pas
 * d'échantillonnage — traverser deux fois le bord d'une même zone ne doit
 * pas la déclencher deux fois pour un seul mouvement.
 */
export function getZoneEffectsAlongPath(waypoints, elevation = 0) {
  if (!Array.isArray(waypoints) || !waypoints.length) return [];
  if (waypoints.length === 1) return getZoneEffectsAt(waypoints[0].x, waypoints[0].y, elevation);

  const seen = new Set();
  const out = [];
  const gridSizePx = canvas?.scene?.grid?.size || 100;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const from = waypoints[i], to = waypoints[i + 1];
    const pxDist = Math.hypot(to.x - from.x, to.y - from.y);
    const stepCount = Math.min(64, Math.max(1, Math.round(pxDist / (gridSizePx / 2))));
    // s va jusqu'à stepCount INCLUS : couvre aussi bien from (s=0, déjà vu
    // par le segment précédent sauf pour i=0) que to (s=stepCount), donc le
    // point d'arrivée reste testé comme avant, juste plus seul désormais.
    for (let s = 0; s <= stepCount; s++) {
      const t = s / stepCount;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      for (const hit of getZoneEffectsAt(x, y, elevation)) {
        const key = `${hit.region.id}:${hit.behavior.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(hit);
      }
    }
  }
  return out;
}

/**
 * Déclenche les zones rencontrées par un token après validation MJ du
 * déplacement — sur tout le TRAJET (`waypoints`, ≥2 points) s'il est fourni,
 * sinon seulement au point (`x`,`y`) pour un appel ponctuel sans trajet
 * connu (compat). Applique dégâts + effet, marque la zone comme révélée
 * (elle vient de se manifester) et poste un message.
 */
export async function triggerZoneEffectsForToken({ actor, tokenId, x, y, waypoints, elevation = 0 }) {
  if (!game.user.isGM || !actor) return;
  const onPath = Array.isArray(waypoints) && waypoints.length >= 2;
  const zones = onPath ? getZoneEffectsAlongPath(waypoints, elevation) : getZoneEffectsAt(x, y, elevation);
  // Repère de débogage : si un piège semble ne "rien faire", ce log dit
  // d'abord si le trajet/point testé tombe même dans une région zoneEffet —
  // sans ça, un rapport "ça ne se déclenche pas" ne dit pas si c'est une
  // région jamais atteinte (mauvais point testé, mauvaise scène...) ou une
  // région atteinte mais ignorée plus bas (onceOnly, immunité, cible).
  const where = onPath ? `trajet (${waypoints.length} points)` : `point (${Math.round(x)}, ${Math.round(y)})`;
  console.debug(`[RPG][Zone] test sur ${where}, élév. ${elevation}, pour ${actor.name} : ${zones.length} zone(s) trouvée(s).`);
  if (!zones.length) return;

  const moverTokenDoc = tokenId
    ? (canvas?.scene?.tokens?.get(tokenId) ?? game.scenes?.active?.tokens?.get(tokenId))
    : null;

  for (const { region, behavior } of zones) {
    await applyZoneTo({ region, behavior, actor, tokenId, moverTokenDoc });
  }
}

// Une zone « chaque tour » touche une créature une fois par tour au plus :
// entrer, sortir et rentrer ne la paie pas deux fois.
const _hitThisTurn = new Map();   // "<comportement>:<token>" → "<combat>:<round>:<tour>"

/**
 * Le token est-il pris dans la région, par son CORPS et non son seul centre ?
 * Même lecture que le cercle d'un sort au moment où il éclate.
 */
function _tokenInRegion(region, tokenDoc) {
  const gs = canvas?.scene?.grid?.size || 100;
  const w = (Number(tokenDoc.width) || 1) * gs, h = (Number(tokenDoc.height) || 1) * gs;
  const cx = tokenDoc.x + w / 2, cy = tokenDoc.y + h / 2;
  for (const fx of [0, -0.45, 0.45]) for (const fy of [0, -0.45, 0.45]) {
    if (_pointInRegion(region, cx + fx * w, cy + fy * h, tokenDoc.elevation ?? 0)) return true;
  }
  return false;
}

/** Début du tour d'une créature : les zones « chaque tour » où elle se tient. */
export async function tickZonesForToken(tokenDoc) {
  const actor = tokenDoc?.actor;
  if (!game.user.isGM || !actor || tokenDoc.parent?.id !== canvas?.scene?.id) return;
  for (const region of canvas.regions?.placeables ?? []) {
    for (const behavior of (region.document?.behaviors ?? [])) {
      if (String(behavior.type) !== BEHAVIOR_KEY) continue;
      const sys = behavior.system ?? {};
      if (sys.enabled === false || !sys.everyTurn || !_tokenInRegion(region, tokenDoc)) continue;
      await applyZoneTo({ region, behavior, actor, tokenId: tokenDoc.id, moverTokenDoc: tokenDoc });
    }
  }
}

/** Applique UNE zone à une créature : filtres, dégâts, états, message. */
async function applyZoneTo({ region, behavior, actor, tokenId, moverTokenDoc }) {
    const sys = behavior.system ?? {};
    const spell = sys.spell ?? {};
    const label = String(sys.label ?? "").trim() || region.document?.name || "Zone";
    const triggered = Array.isArray(sys.triggeredTokens) ? sys.triggeredTokens : [];
    if (sys.onceOnly && tokenId && triggered.includes(tokenId)) {
      console.debug(`[RPG][Zone] « ${label} » ignorée pour ${actor.name} : déjà déclenchée pour ce token (onceOnly).`);
      return;
    }

    // Piège « au sol uniquement » (par défaut) : un acteur volant ou éthéré
    // passe au-dessus sans jamais le déclencher. Décoché sur la fiche pour
    // un nuage toxique ou une zone de sort censée toucher tout le monde.
    if (sys.groundOnly !== false && isImmuneToTerrain(actor, "zoneEffetSol")) {
      console.debug(`[RPG][Zone] « ${label} » ignorée pour ${actor.name} : immunisé (vol/éthéré).`);
      return;
    }

    // Filtre de cible (allié/hostile) — voir _targetMatchesDisposition ci-dessus.
    if (!_targetMatchesDisposition(sys, moverTokenDoc)) {
      console.debug(`[RPG][Zone] « ${label} » ignorée pour ${actor.name} : filtre de cible « ${sys.targetDisposition} » ne correspond pas à sa disposition.`);
      return;
    }

    // Un sort qui épargne son lanceur l'épargne aussi tant que la zone dure.
    if (spell.excludeTokenId && spell.excludeTokenId === tokenId) return;

    if (sys.everyTurn && game.combat?.started) {
      const key = `${behavior.uuid ?? behavior.id}:${tokenId}`;
      const now = `${game.combat.id}:${game.combat.round}:${game.combat.turn}`;
      if (_hitThisTurn.get(key) === now) return;
      _hitThisTurn.set(key, now);
    }

    const lines = [];

    // ── Dégâts directs ──────────────────────────────────────────────────
    // Ceux du piège (saisis sur sa fiche) puis ceux du sort qui a posé la zone.
    // `tag` : l'élément quand il y en a un ; sinon la livraison sert de type et
    // une cible résistante au physique/magique en profite quand même.
    const dmgLines = [
      { formula: String(sys.damageFormula ?? "").trim(),
        livraison: String(sys.damageLivraison ?? "physique"),
        tag: String(sys.damageTag ?? "").trim() || null },
      ...(spell.lines ?? []).filter(l => l.kind === "damage")
    ];
    for (const { formula, livraison, tag: dmgTag } of dmgLines) {
      if (!formula) continue;
      try {
        const roll = await (new Roll(formula)).evaluate();
        const { final, elemPct, elemLabel } = computeFinalDamage({
          targetActor: actor, livraison, rawDamage: roll.total, tag: dmgTag
        });
        await applyFinalDamage({ targetActor: actor, finalDamage: final });
        const pv = Number(actor.system?.ressources?.pv?.valeur ?? 0);
        const pvMax = Number(actor.system?.ressources?.pv?.max ?? 0);
        const resLine = elemPct
          ? ` · ${elemLabel} ${elemPct > 0 ? "−" : "+"}${Math.abs(elemPct)}%`
          : "";
        lines.push(`💥 <b>${final}</b> dégâts (${livraison}, brut ${roll.total}${resLine})` + hpSecret(actor, ` — PV: ${pv}/${pvMax}`));
      } catch (e) {
        console.warn("[RPG][Zone] formule de dégâts invalide:", formula, e);
      }
    }

    // ── Récupération (cercle de soins) ───────────────────────────────────
    for (const l of (spell.lines ?? []).filter(x => x.kind !== "damage")) {
      const res = actor.system?.ressources?.[l.kind];
      if (!res) continue;
      try {
        const roll = await (new Roll(l.formula)).evaluate();
        const cur = n(res.valeur, 0), max = n(res.max, 0);
        // La fatigue s'accumule : la rendre, c'est la faire DESCENDRE.
        const next = l.kind === "fatigue" ? Math.max(0, cur - roll.total) : Math.min(max, cur + roll.total);
        if (next !== cur) await actor.update({ [`system.ressources.${l.kind}.valeur`]: next });
        const nom = { pv: "PV", mana: "mana", fatigue: "fatigue" }[l.kind];
        lines.push(hpSecret(actor, `💚 ${l.kind === "fatigue" ? "−" : "+"}${Math.abs(next - cur)} ${nom}`));
      } catch (e) { console.warn("[RPG][Zone] récupération invalide :", l.formula, e); }
    }

    // ── États du sort qui a posé la zone ─────────────────────────────────
    for (const [i, st] of (spell.states ?? []).entries()) {
      const result = await applyZoneStateEffect(actor, {
        ...foundry.utils.deepClone(st), id: `zone_${behavior.id}_${i}_${actor.id}`
      });
      lines.push(result.resisted
        ? `🛡️ <b>${st.label}</b> résisté${result.resistanceInfo?.immune ? " (immunité)" : ""}`
        : `✨ État appliqué : <b>${st.label}</b>`);
    }

    // ── État appliqué ────────────────────────────────────────────────────
    const effectLabel = String(sys.effectLabel ?? "").trim();
    if (effectLabel) {
      const dotPerTick = n(sys.effectDotPerTick, 0);
      // La zone/piège stocke sa propre étiquette libre (compat des zones déjà
      // configurées), mais on la fait correspondre au catalogue quand elle y
      // figure — même clé/tag qu'un sort appliquant le même effet, pour que
      // les résistances par tag (résistances.js) et le remplacement par clé
      // (applyZoneStateEffect ci-dessus) fonctionnent pareil dans les deux cas.
      const def = listEffects().find(e => e.label === effectLabel);
      const result = await applyZoneStateEffect(actor, {
        key: def?.key ?? slugKey(effectLabel),
        label: effectLabel,
        tag: def?.tag ?? null,
        duration: Math.max(1, n(sys.effectDuration, 1)),
        remaining: Math.max(1, n(sys.effectDuration, 1)),
        cleanseDC: 0,
        dot: dotPerTick > 0 ? { perTick: dotPerTick, flat: dotPerTick } : {},
        mods: modsToBuckets(sys.effectMods)
      });
      if (result.resisted) {
        lines.push(`🛡️ <b>${effectLabel}</b> résisté${result.resistanceInfo?.immune ? " (immunité)" : ""}`);
      } else {
        lines.push(`✨ État appliqué : <b>${effectLabel}</b>`);
      }
    }

    if (!lines.length) return; // zone purement passive (ralentissement seul) : rien à annoncer

    // Marque déclenché / révélé
    const updates = {};
    if (sys.onceOnly) updates.triggeredTokens = [...triggered, tokenId].filter(Boolean);
    const revealed = Array.isArray(sys.revealedActorIds) ? sys.revealedActorIds : [];
    if (!revealed.includes(actor.id)) updates.revealedActorIds = [...revealed, actor.id];
    if (Object.keys(updates).length) {
      await behavior.update({ system: updates }).catch(e => console.warn("[RPG][Zone] maj comportement:", e));
    }

    await ChatMessage.create({
      speaker: { alias: label },
      content: `<div style="font-size:13px;padding:4px 0">
        <div style="font-weight:700;margin-bottom:3px">${sys.hidden ? "⚠️ Piège déclenché" : "🌀 Zone"} — ${label}</div>
        <div>${actor.name} : ${lines.join("<br>")}</div>
      </div>`
    });
}

/**
 * Déclare un jet de Perception pour détecter une zone cachée (piège). Sur
 * réussite (validation MJ du jet), la zone est marquée révélée pour cet
 * acteur et un message décrit ce qui a été repéré — au MJ de choisir
 * ensuite comment le montrer sur la carte si besoin.
 */
export async function declareZonePerceptionCheck(actor, region, behavior) {
  const sys = behavior.system ?? {};
  const dc = Math.max(1, n(sys.detectDC, 12));
  const skillLvl = skillLevel(actor, "perception");
  const tn = Math.max(1, dc - skillLvl);
  const speaker = ChatMessage.getSpeaker({ actor });

  const content = `
    <div style="font-size:13px">
      🔍 <b>${actor.name}</b> — Perception
      <div style="opacity:.85;font-size:12px;margin-top:2px">Objectif : <b>${tn}+</b> sur 1d20${skillLvl ? ` (DD ${dc} − niv.${skillLvl})` : ""}</div>
      <button type="button" class="rpg-zonecheck-roll-btn"
        data-actor-id="${actor.id}" data-tn="${tn}"
        data-region-id="${region.id}" data-behavior-id="${behavior.id}" data-scene-id="${region.parent?.id ?? region.scene?.id ?? canvas?.scene?.id ?? ""}"
        style="width:100%;margin-top:8px;padding:5px;cursor:pointer;border-radius:6px;font-weight:600">
        🎲 Lancer le dé
      </button>
    </div>`;

  await ChatMessage.create({ speaker, content });
  await ChatMessage.create({
    speaker,
    content: `<div style="font-size:11px;color:#c8960a;padding:5px;border:1px solid rgba(200,150,0,0.3);border-radius:6px">
      ⚙️ MJ — ${actor.name} → Perception vs <b>${sys.label || "Zone"}</b><br>
      DD : ${dc} | Niveau compétence : ${skillLvl} | <b>TN réel : ${tn}+</b>
    </div>`,
    whisper: game.users.filter(u => u.isGM).map(u => u.id)
  });
}

/**
 * Déclare un jet de Crochetage pour désamorcer un piège déjà repéré. Sur
 * réussite (validation MJ du jet), le comportement est désactivé : la zone
 * ne se déclenchera plus jamais, pour personne — c'est une désactivation
 * définitive de CE piège, pas un simple contournement pour l'acteur qui a
 * réussi. Un échec ne fait rien de plus qu'échouer : on ne fait pas sauter
 * le piège au nez du joueur qui tente de le désamorcer (le MJ choisit
 * librement une conséquence narrative si la scène s'y prête).
 */
export async function declareZoneDisarmCheck(actor, region, behavior) {
  const sys = behavior.system ?? {};
  const dc = Math.max(1, n(sys.disarmDC, 14));
  // Désamorcer relève du Larcin (qui a absorbé Crochetage) — voir
  // SKILL_ALIASES : un personnage resté sur Crochetage garde son niveau.
  const skillLvl = skillLevel(actor, "larcin");
  const tn = Math.max(1, dc - skillLvl);
  const speaker = ChatMessage.getSpeaker({ actor });

  const content = `
    <div style="font-size:13px">
      🛠️ <b>${actor.name}</b> — Crochetage (désamorçage)
      <div style="opacity:.85;font-size:12px;margin-top:2px">Objectif : <b>${tn}+</b> sur 1d20${skillLvl ? ` (DD ${dc} − niv.${skillLvl})` : ""}</div>
      <button type="button" class="rpg-zonedisarm-roll-btn"
        data-actor-id="${actor.id}" data-tn="${tn}"
        data-region-id="${region.id}" data-behavior-id="${behavior.id}" data-scene-id="${region.parent?.id ?? region.scene?.id ?? canvas?.scene?.id ?? ""}"
        style="width:100%;margin-top:8px;padding:5px;cursor:pointer;border-radius:6px;font-weight:600">
        🎲 Lancer le dé
      </button>
    </div>`;

  await ChatMessage.create({ speaker, content });
  await ChatMessage.create({
    speaker,
    content: `<div style="font-size:11px;color:#c8960a;padding:5px;border:1px solid rgba(200,150,0,0.3);border-radius:6px">
      ⚙️ MJ — ${actor.name} → Crochetage (désamorçage) vs <b>${sys.label || "Zone"}</b><br>
      DD : ${dc} | Niveau compétence : ${skillLvl} | <b>TN réel : ${tn}+</b>
    </div>`,
    whisper: game.users.filter(u => u.isGM).map(u => u.id)
  });
}

/** Désactive définitivement un piège et prévient sa table (MJ + propriétaires). */
export async function disarmZone(region, behavior, actor) {
  const sys = behavior.system ?? {};
  if (sys.enabled !== false) await behavior.update({ system: { enabled: false } });
  const whisperIds = [
    ...game.users.filter(u => u.isGM).map(u => u.id),
    ...game.users.filter(u => actor.testUserPermission?.(u, "OWNER")).map(u => u.id)
  ];
  await ChatMessage.create({
    content: `🛠️ <b>${actor.name}</b> désamorce <b>${sys.label || region?.name || "un piège"}</b> — il ne se déclenchera plus.`,
    whisper: [...new Set(whisperIds)]
  });
}

/** Marque la zone révélée pour cet acteur et prévient sa table (MJ + propriétaires). */
export async function revealZoneToActor(region, behavior, actor) {
  const sys = behavior.system ?? {};
  const revealed = Array.isArray(sys.revealedActorIds) ? sys.revealedActorIds : [];
  if (!revealed.includes(actor.id)) {
    await behavior.update({ system: { revealedActorIds: [...revealed, actor.id] } });
  }
  const whisperIds = [
    ...game.users.filter(u => u.isGM).map(u => u.id),
    ...game.users.filter(u => actor.testUserPermission?.(u, "OWNER")).map(u => u.id)
  ];
  await ChatMessage.create({
    content: `🔍 <b>${actor.name}</b> repère quelque chose de suspect : <b>${sys.label || region?.name || "une zone cachée"}</b>.`,
    whisper: [...new Set(whisperIds)]
  });
}

/**
 * Enregistre le comportement de région dans Foundry V13.
 * Appelé depuis init.js dans le hook "init".
 */
export function registerZoneEffectBehavior() {
  if (!CONFIG.RegionBehavior?.dataModels) {
    console.warn("[RPG] CONFIG.RegionBehavior non disponible — Foundry V13+ requis.");
    return;
  }
  if (CONFIG.RegionBehavior.dataModels[BEHAVIOR_KEY]) return;

  // Les comportements NATIFS de Foundry (TeleportToken, ToggleBehavior…)
  // dérivent de foundry.data.regionBehaviors.RegionBehaviorType — une
  // sous-classe de TypeDataModel propre aux RegionBehavior — et non du
  // TypeDataModel générique. Une version de Foundry qui se met à exiger
  // cette base précise pour qu'un sous-type apparaisse dans le menu
  // « Ajouter un comportement » (ou s'instancie sans planter) rend nos
  // comportements invisibles/instables tant qu'ils héritent du générique —
  // d'où le repli défensif si l'espace de nom n'existe pas encore (anciennes
  // versions). On surcharge defineSchema() SANS appeler super() : le champ
  // "events" que RegionBehaviorType ajoute par défaut ne nous sert pas, nos
  // déclenchements passent par nos propres hooks (action-confirm.js).
  const RegionBehaviorTypeBase = foundry.data?.regionBehaviors?.RegionBehaviorType
                               ?? foundry.abstract.TypeDataModel;

  class ZoneEffectBehavior extends RegionBehaviorTypeBase {
    static defineSchema() {
      const fields = foundry.data.fields;
      return {
        enabled:           new fields.BooleanField({ initial: true }),
        label:             new fields.StringField({ initial: "" }),
        hidden:            new fields.BooleanField({ initial: true }),
        onceOnly:          new fields.BooleanField({ initial: true }),
        // Refrappe au début du tour de qui se tient encore dedans.
        everyTurn:         new fields.BooleanField({ initial: false }),
        // Ce qu'un SORT inflige par sa zone restée au sol, figé au lancement
        // (spell-persist.js). Vide pour un piège posé à la main.
        spell:             new fields.ObjectField({ initial: {} }),
        // Ignoré par un acteur volant/éthéré (vol, lévitation...) — décocher
        // pour un nuage toxique ou un mur de zone censé toucher tout le monde.
        groundOnly:        new fields.BooleanField({ initial: true }),
        // Filtre par DISPOSITION du token qui marche dessus (pas le type
        // d'acteur — un PNJ hostile est un "character" comme un joueur, même
        // logique que areOpposedDisp() dans movement-tracker.js) — utile pour
        // un piège posé par un joueur censé ne viser que les ennemis, ou une
        // zone de soin censée ne bénéficier qu'aux alliés. "tous" = ancien
        // comportement par défaut, ne filtre rien.
        targetDisposition: new fields.StringField({ initial: "tous", choices: ["tous", "allies", "hostiles"] }),
        detectDC:          new fields.NumberField({ initial: 12, min: 1, max: 25 }),
        disarmDC:          new fields.NumberField({ initial: 14, min: 1, max: 25 }),
        speedMult:         new fields.NumberField({ initial: 1, min: 0.1, max: 1 }),
        damageFormula:     new fields.StringField({ initial: "" }),
        damageLivraison:   new fields.StringField({ initial: "physique", choices: ["physique", "magique"] }),
        // Élément des dégâts (feu, glace…) : décide de la RÉSISTANCE
        // ÉLÉMENTAIRE opposée par la cible (damage-types.js), là où
        // damageLivraison décide de l'armure ou de la résistance qui absorbe.
        // Vide = pas d'élément : c'est alors la livraison qui fait office de
        // type (une cible résistante au physique en profite quand même).
        damageTag:         new fields.StringField({ initial: "", choices: ["", ...DAMAGE_TYPE_KEYS] }),
        effectLabel:       new fields.StringField({ initial: "" }),
        effectDuration:    new fields.NumberField({ initial: 1, min: 1, max: 20 }),
        effectDotPerTick:  new fields.NumberField({ initial: 0, min: 0 }),
        // Remplace l'ancien effectVitesseFlat (un seul nombre, vitesse
        // uniquement) — un tableau de modificateurs de stat, même forme que
        // system.effectsUI[].mods sur la fiche de sort (item-spell-sheet-v2.js),
        // pour offrir la même palette de stats (pas seulement la vitesse) et
        // la même UI d'édition (voir ZoneEffectBehaviorSheet ci-dessous).
        // Une zone/piège déjà configurée AVANT ce changement gardait sa
        // valeur dans effectVitesseFlat côté données brutes (Foundry ignore
        // simplement une clé qui ne fait plus partie du schéma) : à
        // ressaisir manuellement ici si besoin, aucune migration auto.
        effectMods:        new fields.ArrayField(new fields.SchemaField({
          stat:  new fields.StringField({ initial: "vitesse" }),
          sens:  new fields.StringField({ initial: "malus", choices: ["bonus", "malus"] }),
          mode:  new fields.StringField({ initial: "flat", choices: ["flat", "pct"] }),
          value: new fields.NumberField({ initial: 0 })
        }), { initial: [] }),
        triggeredTokens:   new fields.ArrayField(new fields.StringField(), { initial: [] }),
        revealedActorIds:  new fields.ArrayField(new fields.StringField(), { initial: [] })
      };
    }
  }
  Object.defineProperty(ZoneEffectBehavior, "name", { value: "ZoneEffectBehavior" });

  CONFIG.RegionBehavior.dataModels[BEHAVIOR_KEY] = ZoneEffectBehavior;
  if (CONFIG.RegionBehavior.typeLabels) CONFIG.RegionBehavior.typeLabels[BEHAVIOR_KEY] = "Piège / Zone à effet (RPG)";
  if (CONFIG.RegionBehavior.typeIcons) CONFIG.RegionBehavior.typeIcons[BEHAVIOR_KEY] = "fas fa-burst";

  console.log(`[RPG] Comportement région enregistré : ${BEHAVIOR_KEY}`);
}

// Même liste que STAT_LABELS dans item-spell-sheet-v2.js (dupliquée comme
// dans les autres consommateurs de ce catalogue — apply-effect.js, spells.js
// — plutôt que centralisée : trop petit pour justifier un module partagé).
const STAT_LABELS = {
  force: "Force", dexterite: "Dextérité", intelligence: "Intelligence",
  acuite: "Acuité", endurance: "Endurance",
  armureFixe: "Armure fixe", resistanceFixe: "Résistance fixe",
  scoreArmure: "Score Armure", scoreResistance: "Score Résistance",
  toucherPhysique: "Toucher physique", toucherMagique: "Toucher magique",
  initiativeMod: "Initiative", vitesse: "Vitesse",
  pvMax: "PV max", manaMax: "Mana max",
  regenPv: "Régén PV", regenMana: "Régén Mana",
  fatigueMax: "Fatigue max", podsMax: "Pods max"
};

export class ZoneEffectBehaviorSheet extends foundry.applications.sheets.RegionBehaviorConfig {
  static DEFAULT_OPTIONS = foundry.utils.mergeObject(
    super.DEFAULT_OPTIONS ?? {},
    // Le template compte une quinzaine de champs (nom, 3 cases à cocher, 2 DD,
    // curseur de ralentissement, dégâts, état...) — nettement plus long que le
    // formulaire générique auto-généré pour lequel RegionBehaviorConfig calcule
    // sa hauteur par défaut. Sans hauteur explicite ni resizable, la fenêtre
    // s'ouvrait tronquée avant même les champs de dégâts, sans molette de
    // redimensionnement ni ascenseur pour aller les chercher (repéré à l'usage :
    // impossible de scroller jusqu'aux dégâts en jeu). "auto" laisse la fenêtre
    // s'ajuster au contenu réel ; resizable donne une échappatoire manuelle si
    // l'écran est trop petit pour la hauteur obtenue.
    {
      // "rpg-sheet"/"rpg-zone-sheet" ajoutés à ceux de RegionBehaviorConfig
      // (jamais en remplacement : mergeObject ne fusionne pas les tableaux
      // élément par élément, un simple "classes: [...]" ici écraserait les
      // classes core). rpg-sheet branche le thème (clair/sombre/contraste) ;
      // rpg-zone-sheet réutilise le CSS des blocs bonus/malus déjà écrit pour
      // la fiche de sort (styles/item-sheet.css, sélecteurs .fx-* partagés
      // entre .rpg-spell-sheet et .rpg-zone-sheet) sans le dupliquer.
      classes: [
        ...(Array.isArray(super.DEFAULT_OPTIONS?.classes) ? super.DEFAULT_OPTIONS.classes : []),
        "rpg-sheet", "rpg-zone-sheet"
      ],
      window: { title: "Piège / Zone à effet", resizable: true },
      position: { width: 460, height: "auto" },
      actions: {
        addEffectMod:    async function (event) { await this._actionAddEffectMod(event); },
        removeEffectMod: async function (event) { await this._actionRemoveEffectMod(event); }
      }
    },
    { inplace: false }
  );

  static PARTS = {
    form: { template: "systems/rpg/templates/region/zone-behavior.hbs" }
  };

  async _prepareContext(options) {
    // super._prepareContext() (RegionBehaviorConfig core) construit une liste
    // de champs génériques via this.document.system.schema — si le behavior
    // n'a pas (encore) un system correctement instancié en DataModel côté
    // Foundry, ça lève une exception non catchée qui casse tout rendu futur
    // de cette fiche. On ne dépend pas de ce résultat (notre template lit
    // directement system.xxx), donc un échec ici ne doit jamais empêcher
    // d'afficher/éditer le formulaire.
    let ctx;
    try {
      ctx = await super._prepareContext(options);
    } catch (e) {
      console.warn("[RPG] RegionBehaviorConfig._prepareContext (core) a échoué, repli manuel :", e);
      ctx = { document: this.document, editable: this.isEditable ?? true };
    }
    ctx.system = this.document.system ?? {};

    // Catalogue d'effets groupé par tag (même contenu que le <select> de la
    // macro "Appliquer un Effet (MJ)") — remplace le champ texte libre par
    // une liste fermée, pour que la zone retombe sur la même clé/tag qu'un
    // sort appliquant le même effet (résistances, remplacement par clé).
    // "selected" précalculé ici plutôt qu'en gymnastique de contexte relatif
    // (../../) dans un {{#each}} imbriqué deux fois côté template — plus
    // simple à lire et moins fragile si la structure du template bouge.
    const currentLabel = String(ctx.system.effectLabel ?? "");
    const byTag = {};
    for (const def of listEffects()) {
      (byTag[def.tag] ??= []).push({ ...def, selected: def.label === currentLabel });
    }
    ctx.effectGroups = Object.entries(byTag).map(([tag, defs]) => ({
      tag, tagLabel: EFFECT_TAGS[tag] ?? tag, effects: defs
    }));

    // Élément des dégâts (résistances élémentaires) — "selected" précalculé
    // ici pour la même raison que ci-dessus.
    const curTag = String(ctx.system.damageTag ?? "");
    ctx.damageTagChoices = DAMAGE_TYPE_KEYS.map(key => ({
      key, label: DAMAGE_TYPES[key], selected: key === curTag
    }));
    ctx.damageTagNone = !curTag;

    // Décore les modificateurs pour l'affichage : sens explicite (bonus/malus)
    // + quantité toujours positive dans le champ nombre — même convention que
    // decorateMod() dans item-spell-sheet-v2.js, réutilise le même CSS.
    const mods = Array.isArray(ctx.system.effectMods) ? ctx.system.effectMods : [];
    ctx.effectModsUI = mods.map(m => {
      const isMalus = m?.sens === "malus";
      return {
        stat: m?.stat ?? "vitesse",
        mode: m?.mode ?? "flat",
        isMalus,
        absValue: Math.abs(n(m?.value, 0)),
        statLabel: STAT_LABELS[m?.stat] ?? m?.stat
      };
    });

    return ctx;
  }

  async _onRender(context, options) {
    try {
      await super._onRender(context, options);
    } catch (e) {
      // Même esprit que le repli de _prepareContext ci-dessus : le rendu
      // NATIF de RegionBehaviorConfig (ex. un pied de fenêtre générique) ne
      // doit jamais empêcher NOTRE template (déjà inséré dans le DOM à ce
      // stade par le pipeline ApplicationV2) de rester utilisable.
      console.warn("[RPG] RegionBehaviorConfig._onRender (core) a échoué :", e);
    }
    applyUiTheme(this.element);
    // Filet de sécurité indépendant de "auto" ci-dessus : même si une future
    // version de Foundry recalcule la hauteur autrement, le contenu doit
    // rester atteignable au lieu de se couper silencieusement en bas.
    const content = this.element?.querySelector(".window-content");
    if (content) {
      content.style.overflowY = "auto";
      content.style.maxHeight = "80vh";
    }
    // Ajouter/retirer une ligne de modificateur re-rend toute la fenêtre :
    // sans ceci elle remonte tout en haut à chaque clic (cf. sheet-helpers.js).
    restoreScrollPositions(this.element);
  }

  /** Ajoute une ligne de modificateur vierge — repart des données du document
   *  (tableau à un seul niveau, contrairement à effectsUI[].mods sur la fiche
   *  de sort : pas besoin de relire le DOM pour ne pas perdre une saisie en
   *  cours ailleurs dans le formulaire). */
  async _actionAddEffectMod(event) {
    event?.preventDefault?.();
    const mods = foundry.utils.deepClone(this.document.system.effectMods ?? []);
    mods.push({ stat: "vitesse", sens: "malus", mode: "flat", value: 0 });
    await this.document.update({ "system.effectMods": mods }, { render: false });
    await this.render({ force: true });
  }

  async _actionRemoveEffectMod(event) {
    event?.preventDefault?.();
    const idx = Number(event?.target?.closest?.("[data-mod-index]")?.dataset?.modIndex ?? -1);
    if (!Number.isFinite(idx) || idx < 0) return;
    const mods = foundry.utils.deepClone(this.document.system.effectMods ?? []);
    mods.splice(idx, 1);
    await this.document.update({ "system.effectMods": mods }, { render: false });
    await this.render({ force: true });
  }
}

export function registerZoneEffectSheet() {
  // "RegionBehaviorConfig.registerConfig" n'existe pas dans l'API Foundry —
  // ça n'a jamais rien enregistré (erreur avalée par le try/catch), donc
  // Foundry retombait toujours sur son RegionBehaviorConfig générique par
  // défaut. Le mécanisme standard pour attacher une fiche à un sous-type de
  // document est DocumentSheetConfig.registerSheet — même fonction que
  // Actors.registerSheet/Items.registerSheet utilisés ailleurs dans init.js.
  const DocumentSheetConfig = foundry.applications?.apps?.DocumentSheetConfig;
  const RegionBehaviorDoc   = getDocumentClass?.("RegionBehavior") ?? globalThis.RegionBehavior;
  if (!DocumentSheetConfig || !RegionBehaviorDoc) return;

  try {
    DocumentSheetConfig.registerSheet(RegionBehaviorDoc, "rpg", ZoneEffectBehaviorSheet, {
      types: [BEHAVIOR_KEY],
      makeDefault: true,
      label: "Piège / Zone à effet (RPG)"
    });
  } catch (e) {
    console.warn("[RPG] enregistrement sheet zone:", e);
  }
}
