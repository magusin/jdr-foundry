// module/rules/spell-range.js
//
// Cercles d'aide sur la carte : portée d'un sort, zone qu'il couvre.
//
// Dessinés en PIXI sur le client qui les demande, jamais en MeasuredTemplate :
// un gabarit est un document de scène (droit de création requis, écriture en
// base, orphelin si le client se ferme avant de l'effacer) et Foundry V14 a
// remplacé les gabarits par les Régions. Une zone DÉCLARÉE doit être vue par
// toute la table : elle voyage dans les flags du message de chat, et chaque
// client la dessine chez lui (installZoneBroadcast).

import { gridSizePx, gridDistanceMeters } from "../utils/grid.js";

const TEMPLATE_DURATION_MS = 8000; // visible 8 secondes

// tokenId → [{ gfx, timer }]
const _active = new Map();

/**
 * Affiche un cercle de portée autour d'un token.
 * @param {Token}  token     Token du lanceur
 * @param {number} rangeM    Portée en mètres
 * @param {string} spellName Nom du sort (pour le label)
 */
export async function showSpellRange(token, rangeM, spellName = "") {
  if (!canvas?.scene || !token || rangeM <= 0) return;

  // Supprime l'éventuel cercle précédent de ce token
  await clearSpellRange(token.id);
  await drawSpellCircle(token, rangeM, { spellName });
}

/**
 * Trace UN cercle et le mémorise pour ce token.
 *
 * Extrait de showSpellRange parce qu'un sort de zone en demande DEUX (la
 * portée de visée et le rayon couvert), et que l'ancienne version effaçait le
 * précédent à chaque appel : le second cercle mangeait le premier. C'est aussi
 * pour ça que `_active` retient désormais une LISTE par
 * token plutôt qu'un seul.
 *
 * @param {Token}  token     Token de référence (centre par défaut)
 * @param {number} radiusM   Rayon, en mètres
 * @param {object} opts
 * @param {{x:number,y:number}} [opts.center]  Centre explicite, en pixels
 * @param {string} [opts.color]                Couleur de remplissage/bordure
 * @param {string} [opts.spellName]            Étiquette, pour le flag
 */
export async function drawSpellCircle(token, radiusM, { center = null, color = "#9b59b6", spellName = "", ms = TEMPLATE_DURATION_MS } = {}) {
  if (!canvas?.ready || !(radiusM > 0)) return null;
  const c = center ?? token?.center;
  if (!c) return null;
  try {
    const col = Number.parseInt(String(color).replace("#", ""), 16) || 0x9b59b6;
    const rPx = radiusM * gridSizePx() / gridDistanceMeters();
    const g = new PIXI.Graphics();
    g.eventMode = "none";
    g.lineStyle(3, col, 0.85);
    g.beginFill(col, 0.08);
    g.drawCircle(c.x, c.y, rPx);
    g.endFill();
    if (spellName) {
      const t = new PIXI.Text(spellName, new PIXI.TextStyle({
        fontFamily: "Signika, sans-serif", fontSize: 15, fontWeight: "700",
        fill: color, stroke: "#000000", strokeThickness: 3
      }));
      t.anchor.set(0.5, 1);
      t.position.set(c.x, c.y - rPx - 4);
      g.addChild(t);
    }
    (canvas.interface ?? canvas.controls ?? canvas.stage).addChild(g);

    const key = token?.id ?? "zone";
    const entry = { gfx: g };
    entry.timer = setTimeout(() => removeEntry(key, entry), ms);
    _active.set(key, [...(_active.get(key) ?? []), entry]);
    return g;
  } catch (e) {
    console.warn("[RPG] cercle de portée :", e);
    return null;
  }
}

function removeEntry(key, entry) {
  clearTimeout(entry.timer);
  try { entry.gfx.destroy({ children: true }); } catch { /* canevas déjà démonté */ }
  const rest = (_active.get(key) ?? []).filter(e => e !== entry);
  if (rest.length) _active.set(key, rest); else _active.delete(key);
}

/**
 * Supprime les cercles actifs d'un token.
 */
export async function clearSpellRange(tokenId) {
  for (const entry of [...(_active.get(tokenId) ?? [])]) removeEntry(tokenId, entry);
}

/** Dessine chez chacun la zone d'un sort qui vient d'être déclaré. */
export function installZoneBroadcast() {
  Hooks.on("createChatMessage", (message) => {
    const z = message?.flags?.rpg?.zoneFx;
    if (!z || !canvas?.ready || canvas.scene?.id !== z.sceneId) return;
    drawSpellCircle(null, Number(z.radius) || 0, {
      center: { x: z.x, y: z.y }, color: "#e67e22", spellName: z.label ?? "", ms: 15000
    });
  });
}

/**
 * Affiche la portée d'un sort depuis un item sort.
 * Appelé depuis le menu combat ou la macro sort.
 */
export async function showSpellRangeFromItem(token, spellItem) {
  if (!token || !spellItem) return;

  const sys = spellItem.system ?? {};
  // Portée max en mètres
  const rangeM = Number(sys.range?.max ?? sys.portee ?? 0) || 0;
  const zoneM  = Math.max(0, Number(sys.zoneRadius ?? 0) || 0);
  if (rangeM <= 0 && zoneM <= 0) return;

  await clearSpellRange(token.id);
  if (rangeM > 0) await drawSpellCircle(token, rangeM, { spellName: spellItem.name });

  // La zone n'est dessinée ici que si elle est posée sur le lanceur (portée 0).
  // Quand le sort se vise, c'est l'aperçu sous le curseur qui la montre
  // (spell-zone.js) — la tracer d'avance ailleurs ferait croire qu'elle y tombe.
  if (zoneM > 0 && rangeM <= 0) {
    await drawSpellCircle(token, zoneM, { color: "#e67e22", spellName: `${spellItem.name} — zone` });
  }
}

/**
 * Affiche toutes les portées des sorts d'un acteur en mode "overview"
 * (utile pour le MJ pour voir d'un coup d'œil les zones de contrôle).
 */
export async function showAllSpellRanges(actor, token) {
  if (!actor || !token) return;
  const spells = actor.items.filter(i => i.type === "spell" && i.system?.range?.max > 0);
  if (!spells.length) return;

  // Affiche le plus grand rayon (pour avoir une vue globale)
  const maxRange = Math.max(...spells.map(s => Number(s.system?.range?.max ?? 0) || 0));
  await showSpellRange(token, maxRange, "Portée max sorts");
}
