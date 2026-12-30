// module/rules/custom-states.js
//
// Les états inventés par la table, rangés dans le même catalogue que ceux du
// système.
//
// Ils vivent dans un réglage de monde et sont INJECTÉS dans EFFECT_LIBRARY au
// chargement : tout ce qui liste des effets (fiche de sort, résistances des
// équipements, pièges, éditeur d'état, icônes de token) les voit donc sans
// savoir qu'ils existent. Une entrée porte en plus `model`, l'état complet, qui
// remplit les champs quand on la choisit.

import { EFFECT_LIBRARY, normalizeEffectTag } from "./effect-library.js";
import { installCustomStatusEffects } from "./status-icons.js";

const SETTING = "etatsPersonnalises";

export function slug(s) {
  return String(s ?? "").trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/(^_|_$)/g, "");
}

/** { cle: { label, tag, img, model } } */
export function customStates() {
  try { return foundry.utils.deepClone(game.settings.get("rpg", SETTING) ?? {}); }
  catch { return {}; }
}

/** Aligne le catalogue en mémoire sur le réglage. */
export function applyCustomStates(map = customStates()) {
  for (const [k, def] of Object.entries(EFFECT_LIBRARY)) if (def.custom) delete EFFECT_LIBRARY[k];
  for (const [key, c] of Object.entries(map)) {
    if (!c?.label || EFFECT_LIBRARY[key]) continue;
    EFFECT_LIBRARY[key] = {
      key, label: c.label, tag: normalizeEffectTag(c.tag) || "neutre",
      img: c.img || "", model: c.model ?? null, custom: true
    };
  }
  installCustomStatusEffects();
}

export function registerCustomStateSettings() {
  game.settings.register("rpg", SETTING, {
    scope: "world", config: false, type: Object, default: {},
    onChange: (v) => applyCustomStates(v)
  });
}

/**
 * Enregistre un état comme modèle réutilisable. Un modèle du même nom est
 * remplacé ; un nom du catalogue du système est refusé, il ferait doublon.
 */
export async function saveCustomState(state, { img = "" } = {}) {
  if (!game.user.isGM) return { ok: false, reason: "Réservé au MJ." };
  const label = String(state?.label ?? "").trim();
  const base = slug(label);
  if (!base) return { ok: false, reason: "Donne un nom à l'état." };
  const official = Object.values(EFFECT_LIBRARY)
    .some(d => !d.custom && d.label.toLowerCase() === label.toLowerCase());
  if (official) return { ok: false, reason: `« ${label} » existe déjà dans le catalogue du système : choisis un autre nom.` };

  const map = customStates();
  const key = `perso_${base}`;
  const model = foundry.utils.deepClone(state);
  // Propres à un exemplaire posé, jamais au modèle.
  for (const k of ["id", "auraApplied", "sourceUuid"]) delete model[k];
  model.remaining = model.duration;
  map[key] = { label, tag: state.tag ?? "", img: img || map[key]?.img || "", model };
  await game.settings.set("rpg", SETTING, map);
  return { ok: true, key };
}

export async function setCustomStateImage(key, img) {
  const map = customStates();
  if (!map[key]) return;
  map[key].img = img;
  await game.settings.set("rpg", SETTING, map);
}

export async function deleteCustomState(key) {
  const map = customStates();
  delete map[key];
  await game.settings.set("rpg", SETTING, map);
}
