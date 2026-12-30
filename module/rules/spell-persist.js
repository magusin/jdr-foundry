// module/rules/spell-persist.js
//
// Un sort de zone peut RESTER au sol : mur de flammes, nuage de poison, cercle
// de soins. `system.zoneTurns` dit combien de tours.
//
// Rien n'est réinventé : la zone posée est une Région portant le comportement
// `zoneEffet` (zone-effects.js), celui des pièges. Elle en reçoit donc le
// déclenchement à l'entrée, le ralentissement et le filtre de camp ; ce module
// y ajoute seulement ce que le SORT inflige (`system.spell`), figé au lancement,
// et sa date de fin.
//
// La création se fait à la résolution, sur le client du MJ : une Région est un
// document que lui seul peut créer.

import { zoneSpec } from "./spell-zone.js";
import { gridSizePx, gridDistanceMeters } from "../utils/grid.js";
import { auraColorForTag } from "./aura-colors.js";
import { gmOnly } from "./chat-visibility.js";

const n = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** Sommets d'un cercle approché. Un polygone, seule forme commune à V13 et V14. */
export function circlePolygon(x, y, rPx, sides = 40) {
  const pts = [];
  // Rayon corrigé pour que le polygone ait l'AIRE du cercle, pas l'inscrive.
  const r = rPx * Math.sqrt((2 * Math.PI / sides) / Math.sin(2 * Math.PI / sides));
  for (let i = 0; i < sides; i++) {
    const a = (2 * Math.PI * i) / sides;
    pts.push(Math.round(x + r * Math.cos(a)), Math.round(y + r * Math.sin(a)));
  }
  return pts;
}

/**
 * Le camp visé, du point de vue du LANCEUR vers celui de la zone.
 * Une zone « ennemis » posée par un monstre vise les tokens amicaux.
 */
export function zoneDisposition(mode, casterDisposition) {
  if (mode !== "allies" && mode !== "ennemis") return "tous";
  if (casterDisposition === 1) return mode === "allies" ? "allies" : "hostiles";
  if (casterDisposition === -1) return mode === "allies" ? "hostiles" : "allies";
  return "tous";
}

const joinFormula = (dice, flat) => {
  const d = String(dice ?? "").trim();
  if (!d || d === "0") return flat ? String(flat) : "";
  return flat ? `${d} ${flat < 0 ? "-" : "+"} ${Math.abs(flat)}` : d;
};

/** Lignes de dégâts et de récupération du sort, chiffrées avec la stat du lanceur. */
export function zoneLines(sys, stats = {}) {
  const bonus = (l) => l.stat
    ? Math.floor(n(stats[l.stat], 0) / Math.max(1, n(l.per, 10) || 10)) * n(l.perStep, 0) : 0;
  const out = [];
  for (const d of (Array.isArray(sys.damages) ? sys.damages : [])) {
    const formula = joinFormula(d?.dice, n(d?.flat, 0) + bonus(d ?? {}));
    if (formula) out.push({
      kind: "damage", formula,
      livraison: String(d.livraison ?? sys.livraison ?? "magique"),
      tag: String(d.tag ?? "").trim() || sys.tag || null
    });
  }
  for (const r of (Array.isArray(sys.restores) ? sys.restores : [])) {
    if (!["target", "both"].includes(String(r?.cible ?? "self"))) continue;
    const formula = joinFormula(r.dice, n(r.flat, 0) + bonus(r));
    if (formula) out.push({ kind: String(r.resource ?? "pv"), formula });
  }
  return out;
}

/**
 * Pose la zone d'un sort sur la carte. Rend la ligne à afficher dans le chat,
 * ou null si le sort ne laisse rien derrière lui.
 */
export async function placeSpellZone({ actor, item, casterToken, at, actionId = null, buildState }) {
  const spec = zoneSpec(item);
  if (!spec?.turns || !game.user.isGM) return null;
  const scene = game.scenes.get(at.sceneId);
  if (!scene) return null;

  const sys = item.system ?? {};
  const effP = actor.system?.derived?.effective?.principales ?? actor.system?.principales ?? {};
  const states = [];
  const { amplifyState } = await import("./amplification.js");
  for (const [i, fx] of (Array.isArray(sys.effectsUI) ? sys.effectsUI : []).entries()) {
    const target = String(fx?.target ?? "target");
    // Un effet « critique seulement » appartient au jet, pas au sol ; une aura
    // suit un porteur, une zone n'en est pas un.
    if (!["target", "both"].includes(target) || fx.isAura || String(fx.when) === "crit") continue;
    const st = buildState(actor, item, fx, `fx${i}`);
    states.push({ ...(amplifyState(actor, st)?.state ?? st), cleanseDC: 0 });
  }

  const combat = game.combat?.started ? game.combat : null;
  const perM = gridSizePx() / gridDistanceMeters();
  const color = "#" + n(auraColorForTag(sys.tag), 0xe67e22).toString(16).padStart(6, "0");

  const [region] = await scene.createEmbeddedDocuments("Region", [{
    name: `${item.name} (${actor.name})`,
    color,
    visibility: CONST.REGION_VISIBILITY?.ALWAYS ?? 2,
    shapes: [{ type: "polygon", hole: false, points: circlePolygon(at.x, at.y, spec.radius * perM) }],
    flags: { rpg: { spellZone: true, actionId, combatId: combat?.id ?? null } },
    behaviors: [{
      name: item.name, type: "zoneEffet",
      system: {
        enabled: true, label: item.name, hidden: false, onceOnly: false, groundOnly: false,
        everyTurn: true,
        targetDisposition: zoneDisposition(spec.mode, casterToken?.document?.disposition),
        speedMult: spec.slow,
        spell: {
          lines: zoneLines(sys, effP), states,
          excludeTokenId: spec.includeSelf ? null : (casterToken?.id ?? null),
          expire: combat ? { round: combat.round + spec.turns, turn: combat.turn ?? 0 } : null
        }
      }
    }]
  }]);
  if (!region) return null;

  return `⭕ <b>${esc(item.name)}</b> reste au sol `
       + (combat ? `<b>${spec.turns}</b> tour(s)` : "(hors combat : au MJ de la retirer)")
       + ` — touche à l'entrée, puis au début du tour de qui y reste`
       + gmOnly(` <button type="button" class="rpg-zone-remove" data-region="${region.uuid}" `
              + `style="width:auto;display:inline-block;padding:1px 6px;font-size:11px;cursor:pointer">🗑️ Retirer</button>`);
}

/** Une zone datée est-elle finie ? */
export function zoneExpired(expire, combat) {
  if (!expire || !combat) return false;
  const r = n(combat.round, 0), t = n(combat.turn, 0);
  return r > expire.round || (r === expire.round && t >= expire.turn);
}

const spellZones = () => (game.scenes?.contents ?? [])
  .flatMap(s => s.regions?.contents ?? [])
  .filter(r => r.flags?.rpg?.spellZone);

/** Retire les zones arrivées à leur terme (à chaque changement de tour). */
export async function expireSpellZones(combat) {
  for (const r of spellZones()) {
    if (r.flags.rpg.combatId !== combat.id) continue;
    const b = r.behaviors.contents.find(x => x.type === "zoneEffet");
    if (!zoneExpired(b?.system?.spell?.expire, combat)) continue;
    await r.delete();
    await ChatMessage.create({ content: `⭕ <b>${esc(b.system.label || r.name)}</b> se dissipe.` });
  }
}

/** « Annuler » un sort retire aussi ce qu'il a laissé au sol. */
export async function removeZonesOfAction(actionId) {
  if (!actionId) return;
  for (const r of spellZones()) if (r.flags.rpg.actionId === actionId) await r.delete();
}

/** Le combat est fini : ses zones disparaissent avec lui. */
export async function clearCombatZones(combat) {
  for (const r of spellZones()) if (r.flags.rpg.combatId === combat.id) await r.delete();
}

/** Bouton « Retirer » du message de résolution. */
export function bindZoneRemoveButtons(root) {
  for (const btn of root?.querySelectorAll?.(".rpg-zone-remove:not([data-bound])") ?? []) {
    btn.dataset.bound = "1";
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      if (!game.user.isGM) return;
      const r = await fromUuid(btn.dataset.region).catch(() => null);
      if (r) await r.delete();
      btn.disabled = true;
      btn.textContent = "Retirée";
    });
  }
}
