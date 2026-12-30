// module/rules/progression.js
//
// Ce qu'un niveau rapporte à un PERSONNAGE en PV et en mana.
//
// Toute la calibration (partyRefFor, item-value.js ; monster-archetypes.js)
// suppose un groupe à 30 PV au niveau 1 et +4 par niveau. Rien dans le moteur
// ne les donnait : monter de niveau ajoutait des caractéristiques et pas un
// seul PV, donc les monstres grandissaient seuls — au niveau 5 un personnage
// avait 31 PV quand les créatures étaient dimensionnées contre 46.
//
// Le gain est DÉRIVÉ (ajouté dans prepareDerivedData), jamais écrit : changer
// le réglage reprend tous les personnages d'un coup, sans migration, et une
// valeur saisie à la main dans base.pvMax garde son sens de « PV de départ ».

export const PV_PAR_NIVEAU = 4;
export const MANA_PAR_NIVEAU = 0.5;

function setting(key, fallback) {
  try {
    const v = Number(game.settings.get("rpg", key));
    return Number.isFinite(v) ? Math.max(0, v) : fallback;
  } catch (e) { return fallback; }   // hors Foundry, ou réglage pas encore enregistré
}

export const pvParNiveau   = () => setting("pvParNiveau", PV_PAR_NIVEAU);
export const manaParNiveau = () => setting("manaParNiveau", MANA_PAR_NIVEAU);

/** PV et mana max rapportés par les niveaux au-delà du premier. */
export function levelBonus(niveau) {
  const step = Math.max(0, (Number(niveau) || 1) - 1);
  return {
    pv:   Math.floor(step * pvParNiveau()),
    mana: Math.floor(step * manaParNiveau())
  };
}

/** Ce que rapporte le passage d'un niveau à un autre. */
export function levelGain(from, to) {
  const a = levelBonus(from), b = levelBonus(to);
  return { pv: Math.max(0, b.pv - a.pv), mana: Math.max(0, b.mana - a.mana) };
}

export function registerProgressionSettings() {
  const refresh = () => {
    for (const a of game.actors ?? []) {
      if (a.type !== "character") continue;
      a.reset();
      if (a.sheet?.rendered) a.sheet.render(false);
    }
  };
  game.settings.register("rpg", "pvParNiveau", {
    name: "Progression — PV max par niveau",
    hint: "PV maximum gagnés par un personnage à chaque niveau au-delà du premier. 4 par défaut : c'est la progression contre laquelle les monstres sont calibrés. Mets 0 si tu montais déjà les PV à la main sur les fiches (sinon ils compteraient deux fois).",
    scope: "world", config: true, type: Number, default: PV_PAR_NIVEAU, onChange: refresh
  });
  game.settings.register("rpg", "manaParNiveau", {
    name: "Progression — mana max par niveau",
    hint: "Mana maximum gagné par niveau au-delà du premier. 0,5 par défaut, soit 1 point tous les deux niveaux. 0 = aucun gain automatique.",
    scope: "world", config: true, type: Number, default: MANA_PAR_NIVEAU, onChange: refresh
  });
}
