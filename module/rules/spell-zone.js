// module/rules/spell-zone.js
//
// Une ZONE touche tout ce qui est à l'intérieur.
//
// Le joueur vise un POINT, le sort trouve ses cibles : personne à cocher un par
// un, et personne d'oublié. `zoneRadius` > 0 fait d'un sort une zone, et les
// champs qui l'accompagnent se lisent tous par `zoneSpec()` — jamais
// directement — pour que l'aperçu, la déclaration, le menu de combat et la
// pesée ne puissent pas en avoir chacun leur idée :
//
//   zoneRadius   rayon, en mètres
//   zoneTargets  tous / allies / ennemis (disposition des tokens)
//   zoneSelf     le lanceur est-il pris dedans : auto / oui / non
//   zoneCap      nombre maximal de créatures (0 = aucune limite, le défaut)
//   zoneTurns    la zone RESTE au sol ce nombre de tours (0 = instantanée)
//   zoneSlow     vitesse dans une zone qui reste (1 = pas de ralentissement)
//
// `targetCount` ne s'applique PAS à une zone. Il la plafonnait, à 1 par défaut :
// une boule de feu de 5 m de rayon ne brûlait que la créature la plus proche du
// centre.
//
// La sélection est faite sur le client du joueur, puis passe par le chemin
// habituel : un seuil par cible, un seul d20, le MJ tranche pour chacune.

import {
  pointToTokenMeters, circleTouches, fmtMeters, gridSizePx, gridDistanceMeters
} from "../utils/grid.js";
import { areOpposedDisp } from "./movement-tracker.js";

const n = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

/** Modes de ciblage d'une zone — la clé stockée dans `system.zoneTargets`. */
export const ZONE_TARGETS = {
  tous:    "Tout le monde",
  allies:  "Alliés seulement",
  ennemis: "Ennemis seulement"
};

export function zoneTargetsLabel(key) {
  return ZONE_TARGETS[String(key ?? "tous")] ?? ZONE_TARGETS.tous;
}

/**
 * Ce token est-il une cible légitime pour ce mode ?
 *
 * Le critère est la DISPOSITION du token, comme partout ailleurs dans le
 * système (zone-effects.js filtre ses pièges de la même façon) — jamais le
 * type d'acteur : un PNJ hostile est un `character` exactement comme un
 * joueur, et lire le nom d'un dossier « PJ »/« PNJ » reclasserait tout le
 * monde le jour où le MJ le renomme.
 *
 * « Ennemis » réutilise `areOpposedDisp` (movement-tracker.js), la définition
 * qui décide déjà des attaques d'opportunité : seul le couple Amical ↔ Hostile
 * est une opposition. Un token NEUTRE n'est donc ni un allié ni un ennemi et
 * reste hors des deux filtres — il faut « Tout le monde » pour l'attraper.
 * C'est volontaire : un neutre pris dans une boule de feu doit être une
 * décision du joueur, pas un effet de bord du filtre.
 */
export function matchesZoneTargets(casterToken, token, mode = "tous") {
  const m = String(mode ?? "tous");
  if (m !== "allies" && m !== "ennemis") return true;
  const a = casterToken?.document?.disposition ?? null;
  const b = token?.document?.disposition ?? null;
  if (a === null || b === null) return false;
  return m === "allies" ? a === b : areOpposedDisp(a, b);
}

export const ZONE_SELF = {
  auto: "Auto (oui, sauf explosion autour de lui)",
  oui:  "Oui, s'il est dedans",
  non:  "Jamais"
};

/** Lecture unique des champs de zone d'un sort. null si ce n'est pas une zone. */
export function zoneSpec(item) {
  const sys = item?.system ?? {};
  const radius = Math.max(0, n(sys.zoneRadius, 0));
  if (radius <= 0 || sys.speed === "passif") return null;

  const rmin = Math.max(0, n(sys.range?.min, 0));
  const rmax = Math.max(0, n(sys.range?.max, 0));
  const mode = String(sys.zoneTargets ?? "tous");
  const selfKey = String(sys.zoneSelf ?? "auto");
  // Portée nulle : le sort éclate autour de son lanceur, il n'y a rien à viser.
  const centred = rmax <= 0;
  const includeSelf = selfKey === "oui" ? true
    : selfKey === "non" ? false
    // Auto : une bénédiction profite aussi à celui qui la lance, et qui pose sa
    // boule de feu sur ses propres pieds brûle ; mais une onde de choc part de
    // lui sans le frapper.
    : (mode === "allies" || !centred);
  return {
    radius, mode, rmin, rmax, centred, includeSelf,
    cap: Math.max(0, Math.floor(n(sys.zoneCap, 0))),
    turns: Math.max(0, Math.floor(n(sys.zoneTurns, 0))),
    slow: Math.min(1, Math.max(0.1, n(sys.zoneSlow, 1)))
  };
}

/**
 * Le sort a-t-il quelqu'un d'AUTRE à viser ? Un soin personnel ou une aura
 * posée sur soi n'exige pas de cible, même si sa fiche en dit « 1 » (le défaut).
 */
export function spellAims(item) {
  const sys = item?.system ?? {};
  if (zoneSpec(item)) return false;
  const damages  = (sys.damages ?? []).filter(d => String(d?.dice ?? "").trim() || n(d?.flat) || d?.stat);
  const effects  = sys.effectsUI ?? [];
  const restores = sys.restores ?? [];
  if (sys.damage?.enabled || damages.length) return true;
  if (!effects.length && !restores.length) return true;   // sort décrit, pas chiffré : la fiche décide
  return effects.some(fx => ["target", "both"].includes(String(fx?.target ?? "target")))
      || restores.some(x => ["target", "both"].includes(String(x?.cible ?? "self")));
}

/** Le résumé d'une zone, pour une fiche ou un menu. */
export function zoneText(spec) {
  if (!spec) return "";
  return [
    `rayon ${fmtMeters(spec.radius)}${spec.centred ? " autour du lanceur" : ""}`,
    zoneTargetsLabel(spec.mode).toLowerCase(),
    spec.cap ? `${spec.cap} créature(s) max` : "",
    spec.turns ? `reste ${spec.turns} tour(s)` : "",
    spec.turns && spec.slow < 1 ? `vitesse ×${spec.slow}` : ""
  ].filter(Boolean).join(" · ");
}

/**
 * Tokens couverts par un cercle posé sur `center`, du plus proche au plus loin.
 *
 * La mesure va du point au CARRÉ du token (pointToTokenMeters) : dès que le
 * cercle affiché mord sur une créature, elle est dedans, quelle que soit sa
 * taille. C'est aussi la règle des auras (auras.js).
 */
export function tokensInZone(center, radiusM, { casterToken = null, mode = "tous", excludeCaster = true } = {}) {
  const r = Math.max(0, n(radiusM, 0));
  const list = canvas?.tokens?.placeables ?? [];
  if (!center || r <= 0 || !list.length) return [];

  const out = [];
  for (const tok of list) {
    if (!tok?.actor) continue;
    const isCaster = !!casterToken && tok.id === casterToken.id;
    if (isCaster && excludeCaster) continue;
    if (!matchesZoneTargets(casterToken, tok, mode)) continue;
    const d = pointToTokenMeters(center, tok);
    if (circleTouches(d, r)) out.push({ token: tok, dist: d });
  }
  out.sort((a, b) => a.dist - b.dist);
  return out;
}

/** Ce joueur voit-il ce token ? Le MJ voit tout. */
const canSee = (tok) => !!game.user?.isGM || (tok.visible !== false && !tok.document?.hidden);

/** Le point visé est-il à portée du lanceur (de son bord au centre de la zone) ? */
export function zoneCenterInRange(casterToken, center, spec) {
  const dist = pointToTokenMeters(center, casterToken);
  return { ok: dist <= spec.rmax + 0.01 && dist >= spec.rmin - 0.01, dist };
}

// ── Aperçu vivant sous le curseur ─────────────────────────────────────────
//
// Le joueur devait cliquer À L'AVEUGLE : le cercle n'était dessiné qu'APRÈS,
// pour lui montrer ce qu'il venait d'attraper. Un rayon se vise, et viser
// suppose de voir — d'autant que la couverture dépend du BORD des tokens
// (tokensInZone), pas de leur centre, donc l'œil seul se trompe sur les
// grosses créatures et sur les cibles pile à la limite.
//
// Tout est dessiné en PIXI, jamais en MeasuredTemplate : un gabarit est un
// document de la scène, et en créer un à chaque mouvement de souris écrirait
// dans la base des dizaines de fois par seconde.

let _previewGfx = null;

/** Efface l'aperçu de zone, s'il y en a un. */
export function clearZonePreview() {
  try { _previewGfx?.destroy?.({ children: true }); } catch { /* déjà retiré */ }
  _previewGfx = null;
}

/**
 * Dessine le cercle et surligne ce qu'il couvre.
 *
 * Le surlignage reprend exactement `tokensInZone` — même mesure,
 * même filtre de disposition, même plafond de cibles — pour que ce qui
 * s'allume soit ce qui sera réellement désigné au clic. Les cibles écartées
 * par le plafond du sort (`zoneCap`) sont dessinées en gris plutôt qu'omises : « la
 * zone les couvre mais le sort n'en prend pas autant » est une information,
 * l'absence de tout retour n'en est pas une.
 *
 * @returns {Array<Token>} les tokens qui seraient effectivement désignés
 */
export function drawZonePreview(center, radiusM, {
  casterToken = null, mode = "tous", max = 0, label = "", excludeCaster = true, outOfRange = false
} = {}) {
  clearZonePreview();
  if (!center || !(radiusM > 0) || !canvas?.ready) return [];

  // L'aperçu ne trahit pas ce que le joueur ne voit pas : une créature cachée
  // sera bien touchée, mais il ne l'apprend pas en promenant son curseur.
  const found = tokensInZone(center, radiusM, { casterToken, mode, excludeCaster }).filter(f => canSee(f.token));
  const kept  = (max > 0 && found.length > max) ? found.slice(0, max) : found;
  const keptIds = new Set(kept.map(k => k.token.id));

  try {
    const g = new PIXI.Graphics();
    const perM = gridSizePx() / (gridDistanceMeters() || 1);
    const rPx  = radiusM * perM;

    const col = outOfRange ? 0xc0392b : 0xe67e22;
    g.lineStyle(3, col, 0.95);
    g.beginFill(col, 0.12);
    g.drawCircle(center.x, center.y, rPx);
    g.endFill();

    // Croix au centre : sur une grande zone, le bord seul ne dit pas où le
    // point visé se trouve exactement.
    g.lineStyle(2, col, 0.9);
    g.moveTo(center.x - 8, center.y); g.lineTo(center.x + 8, center.y);
    g.moveTo(center.x, center.y - 8); g.lineTo(center.x, center.y + 8);

    for (const { token } of found) {
      const inside = keptIds.has(token.id);
      const marker = new PIXI.Graphics();
      const pad = 3;
      marker.lineStyle(3, inside ? 0xffd700 : 0x888888, inside ? 0.95 : 0.6);
      if (inside) marker.beginFill(0xffd700, 0.10);
      marker.drawRoundedRect(
        token.center.x - token.w / 2 - pad, token.center.y - token.h / 2 - pad,
        token.w + 2 * pad, token.h + 2 * pad, 6
      );
      if (inside) marker.endFill();
      g.addChild(marker);
    }

    try {
      const dropped = found.length - kept.length;
      const txt = outOfRange ? "hors de portée" : `${label ? `${label} — ` : ""}${kept.length} cible${kept.length > 1 ? "s" : ""}`
                + (dropped > 0 ? ` (+${dropped} hors plafond)` : "");
      const t = new PIXI.Text(txt, new PIXI.TextStyle({
        fontFamily: "Signika, sans-serif", fontSize: 16, fontWeight: "700",
        fill: kept.length ? "#ffd700" : "#dddddd", stroke: "#000000", strokeThickness: 4
      }));
      t.anchor.set(0.5, 1);
      t.position.set(center.x, center.y - rPx - 6);
      g.addChild(t);
    } catch { /* étiquette optionnelle */ }

    (canvas.interface ?? canvas.controls ?? canvas.stage).addChild(g);
    _previewGfx = g;
  } catch (e) {
    console.warn("[RPG] aperçu de zone :", e);
  }

  return kept.map(k => k.token);
}

/**
 * Attend UN clic du joueur sur le canevas et rend le point visé, en
 * coordonnées de scène.
 *
 * Les écouteurs sont posés en phase de CAPTURE sur l'élément du canevas, et
 * l'événement est stoppé : sans ça, le clic servirait aussi à Foundry
 * (désélectionner le token, démarrer un rectangle de sélection) pendant qu'on
 * l'utilise pour viser. Clic droit ou Échap annulent — et une annulation doit
 * remonter jusqu'à l'appelant, qui abandonne la déclaration : viser au centre
 * de la carte parce que le joueur a changé d'avis serait pire que ne rien
 * faire.
 */
export function pickCanvasPoint({ hint = "", onMove = null } = {}) {
  return new Promise((resolve) => {
    const view = canvas?.app?.view ?? null;
    if (!view) return resolve(null);

    let done = false;
    const finish = (pt) => {
      if (done) return;
      done = true;
      view.removeEventListener("mousedown", onDown, true);
      view.removeEventListener("mousemove", onMouseMove, true);
      window.removeEventListener("keydown", onKey, true);
      resolve(pt);
    };

    const worldPoint = (ev) => {
      // `canvas.mousePosition` est déjà en coordonnées de scène et suivi par
      // Foundry : c'est la source la plus fiable. Le repli reconstruit le
      // point depuis la position du clic dans l'élément canvas, au cas où il
      // n'aurait pas encore été mis à jour.
      const mp = canvas?.mousePosition;
      if (mp && Number.isFinite(mp.x) && Number.isFinite(mp.y)) return { x: mp.x, y: mp.y };
      try {
        const rect = view.getBoundingClientRect();
        const p = canvas.stage.worldTransform.applyInverse({
          x: ev.clientX - rect.left, y: ev.clientY - rect.top
        });
        return { x: p.x, y: p.y };
      } catch (e) { return null; }
    };

    const onDown = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      finish(ev.button === 0 ? worldPoint(ev) : null);   // clic droit = annuler
    };
    // L'aperçu suit la souris. On NE stoppe PAS l'événement ici (contrairement
    // au clic) : Foundry a besoin des mousemove pour tenir `canvas.mousePosition`
    // à jour — c'est la source que `worldPoint` lit en priorité, et la couper
    // ferait viser à côté. Le dessin est calé sur le rafraîchissement de
    // l'écran : une souris émet bien plus de mousemove que le canevas n'affiche
    // d'images, et redessiner à chaque événement surligne pour rien.
    let raf = 0;
    const onMouseMove = (ev) => {
      if (!onMove || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (done) return;
        const pt = worldPoint(ev);
        if (pt) { try { onMove(pt); } catch (e) { console.warn("[RPG] aperçu de visée :", e); } }
      });
    };

    const onKey = (ev) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      finish(null);
    };

    view.addEventListener("mousedown", onDown, true);
    view.addEventListener("mousemove", onMouseMove, true);
    window.addEventListener("keydown", onKey, true);
    if (hint) ui.notifications?.info?.(hint);
  });
}

/**
 * Fait viser la zone au joueur, puis en trouve les cibles.
 *
 * Une zone de portée nulle ne se vise pas : elle part du lanceur. Un clic hors
 * de portée ne fait rien perdre, on redemande. `opts.center` pose la zone sans
 * demander (cible déjà imposée par l'appelant).
 *
 * `hiddenTokens` sont les créatures prises dedans que ce joueur ne voit pas :
 * elles sont touchées comme les autres, à charge pour l'appelant de ne les
 * nommer qu'au MJ.
 *
 * @returns {Promise<{ok:boolean, cancelled?:boolean, center?:object, spec?:object,
 *                    tokens?:Token[], hiddenTokens?:Token[], dropped?:number, reason?:string}>}
 */
export async function pickZoneTargets(casterToken, item, opts = {}) {
  const spec = zoneSpec(item);
  if (!spec) return { ok: false, reason: "Ce sort n'a pas de rayon de zone" };
  if (!casterToken) return { ok: false, reason: "Le lanceur doit avoir un token sur la carte" };

  const { radius, mode, cap } = spec;
  const excludeCaster = !spec.includeSelf;
  let center = opts.center ?? (spec.centred ? { x: casterToken.center.x, y: casterToken.center.y } : null);

  if (!center) {
    const preview = (pt) => drawZonePreview(pt, radius, {
      casterToken, mode, max: cap, label: item.name, excludeCaster,
      outOfRange: !zoneCenterInRange(casterToken, pt, spec).ok
    });
    // Premier dessin AVANT le moindre mouvement : sans lui, un joueur dont le
    // curseur est déjà au bon endroit ne voit rien tant qu'il ne bouge pas.
    try { if (canvas?.mousePosition) preview(canvas.mousePosition); } catch { /* pas de canevas */ }
    try {
      let hint = `${item.name} — clique le centre de la zone (${zoneText(spec)}). Échap ou clic droit pour annuler.`;
      while (!center) {
        const pt = await pickCanvasPoint({ hint, onMove: preview });
        if (!pt) return { ok: false, cancelled: true };
        const r = zoneCenterInRange(casterToken, pt, spec);
        if (r.ok) center = pt;
        else hint = `Point ${r.dist < spec.rmin ? "trop près" : "hors de portée"} (${fmtMeters(r.dist)}, `
                  + `portée ${spec.rmin}–${spec.rmax} m) — clique ailleurs.`;
      }
    } finally {
      // L'aperçu meurt avec la visée, y compris sur annulation ou sur erreur :
      // un cercle orange oublié sur la carte se lit comme une zone active.
      clearZonePreview();
    }
  }

  const found = tokensInZone(center, radius, { casterToken, mode, excludeCaster }).map(f => f.token);
  const kept = (cap > 0 && found.length > cap) ? found.slice(0, cap) : found;
  const tokens = kept.filter(canSee);
  const hiddenTokens = kept.filter(t => !canSee(t));

  // Désignées aussi dans Foundry, pour que la table voie qui est visé.
  try {
    for (const t of Array.from(game.user.targets)) t.setTarget(false, { releaseOthers: false });
    for (const t of tokens) t.setTarget(true, { releaseOthers: false });
  } catch (e) { console.warn("[RPG] désignation des cibles :", e); }

  return { ok: true, center, spec, tokens, hiddenTokens, dropped: found.length - kept.length };
}
