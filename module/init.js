// systems/rpg/module/init.js

// import { RPGCharacterSheet } from "./sheets/character-sheet.js";
import { isPrimaryGM } from "./utils/primary-gm.js";
import { RPGCharacterSheetV2 } from "./sheets/character-sheet-v2.js";
// import { RPGMonsterSheet } from "./sheets/monster-sheet.js";
import { RPGMonsterSheetV2 } from "./sheets/monster-sheet-v2.js";
// import { RPGWeaponSheet } from "./sheets/item-weapon-sheet.js";
import { RPGWeaponSheetV2 } from "./sheets/item-weapon-sheet-v2.js";
// import { RPGArmorSheet } from "./sheets/item-armor-sheet.js";
import { RPGArmorSheetV2 } from "./sheets/item-armor-sheet-v2.js";
// import { RPGSpellSheet } from "./sheets/item-spell-sheet.js";
import { RPGSpellSheetV2 } from "./sheets/item-spell-sheet-v2.js";
// import { RPGGenericItemSheet } from "./sheets/item-generic-sheet.js";
import { RPGGenericItemSheetV2 } from "./sheets/item-generic-sheet-v2.js";
import { RPGRecipeSheetV2 } from "./sheets/item-recipe-sheet-v2.js";
import { RPGTalentSheetV2 } from "./sheets/item-talent-sheet-v2.js";
import { RPGQuestSheetV2 } from "./sheets/item-quest-sheet-v2.js";

import { checkRange, pointDistanceMeters, fmtMeters } from "./utils/grid.js";
import { installDirectoryThumbs, refreshDirectoryThumbs } from "./rules/directory-thumbs.js";
import { asList } from "./utils/indexed-list.js";
import { installRPGTokenRuler } from "./rules/movement-ruler.js";
import { installCustomStatusEffects, syncActorStatusIcons } from "./rules/status-icons.js";
import { installRangeOverlay, showSpellRangeOverlay, showTokenRanges, clearRanges, togglePinnedRanges } from "./rules/range-overlay.js";
import { installDragLimit, clearDragLimitCache } from "./rules/drag-limit.js";
import { applyGlobalTheme, themeWindow } from "./sheets/sheet-helpers.js";
import { installHotbarSupport, useItemFromHotbar } from "./rules/hotbar.js";
import { applyChatVisibility, gmOnly, hpSecret } from "./rules/chat-visibility.js";
import { installDefaultActions, grantDefaultActions, backfillDefaultActions,
         bindSwapChatButtons } from "./rules/default-actions.js";
import { bindRemoveStateChatButtons } from "./rules/remove-state.js";
import { installCodex } from "./rules/codex.js";
import { BASE_VITESSE, migrateBaseSpeed } from "./rules/base-speed.js";

import { randomizeMonster, buildRandomUpdatesForActor } from "./monster-gen.js";
import { RPGActor } from "./documents/actor.js";
import { RPGItem } from "./documents/item.js";

import { RPG_AURAS } from "./rules/auras.js";
import { GM_AURA } from "./rules/gm-aura.js";
import { RPG_AURA_RENDER } from "./rules/aura-render.js";
import * as Combat from "./rules/combat.js";
import * as RPG_SPELLS from "./rules/spells.js";
import { onTurnStartForActor } from "./rules/turn-effects.js";
import { setTokenPosOverride } from "./rules/auras.js";
import { resolveEndOfCombat, lootMonsters, resetSpellCooldowns, restoreManaFatigue } from "./rules/combat-end.js";
import { bindAttackChatButtons } from "./rules/attack-resolve.js";
import { declareAttack } from "./rules/attack-declare.js";
import { bindActionChatButtons, postConfirmedMessage } from "./rules/action-confirm.js";
import { onPreUpdateToken, onUpdateToken, bindOpportunityAttackButtons } from "./rules/movement-tracker.js";
import { registerRegionBehaviors, registerRegionBehaviorSheets } from "./rules/region-behaviors.js";
import {
  registerZoneEffectBehavior, registerZoneEffectSheet,
  getZoneEffectsAt, triggerZoneEffectsForToken,
  declareZonePerceptionCheck, revealZoneToActor,
  declareZoneDisarmCheck, disarmZone, tickZonesForToken
} from "./rules/zone-effects.js";
import { MOVEMENT_TYPES, getActiveMovementTypes, isImmuneToTerrain, getEffectiveSpeedMult, getMovementTypeLabel } from "./rules/movement-types.js";
import { showSpellRange, showSpellRangeFromItem, clearSpellRange, installZoneBroadcast } from "./rules/spell-range.js";
import { expireSpellZones, clearCombatZones, bindZoneRemoveButtons } from "./rules/spell-persist.js";
import { pickZoneTargets, tokensInZone, pickCanvasPoint, matchesZoneTargets, ZONE_TARGETS, zoneSpec, zoneText, spellAims } from "./rules/spell-zone.js";
import { installGlobalErrorHandler } from "./utils/error-handler.js";
import { checkIngredients, computeForgeChance, declareCraft, resolveCraft, getInventoryQty } from "./rules/forge.js";
import { bindForgeChatButtons } from "./rules/forge-resolve.js";
import { registerCustomStateSettings, applyCustomStates, customStates, saveCustomState } from "./rules/custom-states.js";
import { openGenerator, createResults, installGeneratorButtons } from "./sheets/generator-dialog.js";
import { generate } from "./rules/generator.js";
import { openCustomStates } from "./sheets/custom-states-dialog.js";
import * as EffectLibrary from "./rules/effect-library.js";
import * as Resistances from "./rules/resistances.js";
import { appendToCampaignJournal, arcPageName } from "./rules/campaign-journal.js";
import * as WoundLibrary from "./rules/wound-library.js";
import * as WeatherLibrary from "./rules/weather-library.js";
import { initWeatherHUD, initBiomeHUD } from "./rules/weather-library.js";
import * as Reputation from "./rules/reputation.js";
import * as TacticalLibrary from "./rules/tactical-library.js";
import * as QuestGroup from "./rules/quest-group.js";
import * as ItemLink from "./rules/item-link.js";
import * as Inventory from "./rules/inventory.js";
import * as Ammo from "./rules/ammo.js";
import * as ActorRoles from "./rules/actor-roles.js";
import * as Loadout from "./rules/loadout.js";
import * as ItemValue from "./rules/item-value.js";
import { syncDefeatedFlag, checkCombatEndCondition, markFled, isFled, isOutOfFight, findCombatantFor } from "./rules/combat-state.js";
import { hasRolledAgonieCheck, bindAgonieChatButtons, declareAgonieCheck } from "./rules/agonie-resolve.js";
import { levelGain, registerProgressionSettings } from "./rules/progression.js";
import * as Skills from "./rules/skills.js";
import { declareSkillCheck, bindSkillCheckChatButtons, DIFFICULTY_TIERS } from "./rules/skill-check.js";
import * as StateBuilder from "./rules/state-builder.js";
import {
  getBudget, saveBudget, resetBudget, canUseSlot, reserveSlot, confirmSlot,
  releaseSlot, budgetHTML, addLogEntry, updateLogEntry, findLogEntry, undoAction,
  SLOT_DEFS
} from "./rules/action-budget.js";
// ---------------------------
// XP palier
// ---------------------------
function xpPalierForLevel(level) {
  const n = Math.max(1, Number(level) || 1);
  const x = n - 1;
  return Math.round(100 + 40 * x + 15 * x * x);
}

// ---------------------------
// Level up automatique : +1 Force/Int/Dex/Acu/End par niveau gagné
// ---------------------------
// Le total réel est de +2 par niveau : +1 écrit ici, +1 rendu par le niveau
// lui-même (actor.js). Les PV et le mana, eux, viennent de rules/progression.js.
async function applyLevelUps(actor) {
  let niveau = Math.max(1, Number(actor.system?.niveau ?? 1) || 1);
  const xpVal = Number(actor.system?.xp?.valeur ?? 0) || 0;
  let palier  = Number(actor.system?.xp?.palier ?? xpPalierForLevel(niveau)) || xpPalierForLevel(niveau);

  let levelsGained = 0;
  let iter = 0;
  const MAX_ITER = 50; // garde-fou anti-boucle infinie

  while (xpVal >= palier && iter < MAX_ITER) {
    niveau += 1;
    levelsGained += 1;
    palier = xpPalierForLevel(niveau);
    iter += 1;
  }

  if (levelsGained === 0) return;

  const niveauAvant = niveau - levelsGained;
  const gain = levelGain(niveauAvant, niveau);
  const p = actor.system?.principales ?? {};
  const updates = {
    "system.niveau":    niveau,
    "system.xp.palier":  palier,
    "system.principales.force":        Number(p.force ?? 0)        + levelsGained,
    "system.principales.intelligence": Number(p.intelligence ?? 0) + levelsGained,
    "system.principales.dexterite":    Number(p.dexterite ?? 0)    + levelsGained,
    "system.principales.acuite":       Number(p.acuite ?? 0)       + levelsGained,
    "system.principales.endurance":    Number(p.endurance ?? 0)    + levelsGained,
    // Le maximum monte tout seul (actor.js) : sans relever aussi la valeur
    // courante, monter de niveau donnerait l'air de s'être fait blesser.
    "system.ressources.pv.valeur":   Number(actor.system?.ressources?.pv?.valeur ?? 0)   + gain.pv,
    "system.ressources.mana.valeur": Number(actor.system?.ressources?.mana?.valeur ?? 0) + gain.mana
  };

  await actor.update(updates, { rpgLevelSync: true });

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content:
      `🎉 <b>${actor.name}</b> passe ${levelsGained > 1 ? `${levelsGained} niveaux` : "niveau"} ` +
      `! Niveau <b>${niveau}</b>.<br>` +
      `+${levelsGained * 2} en Force, Intelligence, Dextérité, Acuité et Endurance`
      + (gain.pv ? `, +${gain.pv} PV max` : "")
      + (gain.mana ? `, +${gain.mana} mana max` : "") + "."
  });

  appendToCampaignJournal(
    `<b>${actor.name}</b> passe ${levelsGained > 1 ? `${levelsGained} niveaux` : "niveau"} et atteint le niveau <b>${niveau}</b>.`
  ).catch(() => {});
}

const MODULE_ID = "Fanatsy";
const Actors = foundry.documents.collections.Actors;
const Items = foundry.documents.collections.Items;
const { ItemSheet } = foundry.appv1.sheets;
// ---------------------------
// États init -> états actifs (token)
// ---------------------------
function buildActiveStateFromInit(initState, actor) {
  const name = String(initState.name ?? "").trim();
  const duration = Math.max(1, Number(initState.duration ?? 1) || 1);
  const dc = Math.max(0, Number(initState.dc ?? 0) || 0);

  const dotFlat = Number(initState.dotFlat ?? 0) || 0;
  const dotStat = String(initState.dotStat ?? "");
  const dotDiv = Math.max(1, Number(initState.dotDiv ?? 10) || 10);

  const dot =
    (dotFlat !== 0 || dotStat)
      ? { flat: dotFlat, stat: dotStat || "", div: dotDiv }
      : null;

  const d = initState.debuff ?? {};

  return {
    id: foundry.utils.randomID(),
    name,
    duration,
    remaining: duration,
    dc,
    dot,
    debuff: {
      forceFlat: Number(d.forceFlat ?? 0) || 0,
      forcePct: Number(d.forcePct ?? 0) || 0,

      intelligenceFlat: Number(d.intFlat ?? d.intelligenceFlat ?? 0) || 0,
      intelligencePct: Number(d.intPct ?? d.intelligencePct ?? 0) || 0,

      dexteriteFlat: Number(d.dexFlat ?? d.dexteriteFlat ?? 0) || 0,
      dexteritePct: Number(d.dexPct ?? d.dexteritePct ?? 0) || 0,

      acuiteFlat: Number(d.acuFlat ?? d.acuiteFlat ?? 0) || 0,
      acuitePct: Number(d.acuPct ?? d.acuitePct ?? 0) || 0,

      enduranceFlat: Number(d.endFlat ?? d.enduranceFlat ?? 0) || 0,
      endurancePct: Number(d.endPct ?? d.endurancePct ?? 0) || 0,
    }
  };
}

async function applyInitStatesToTokenActor(actor) {
  const init = Array.isArray(actor.system?.etatsInit) ? actor.system.etatsInit : [];
  if (!init.length) return;

  const actives = init
    .map(s => buildActiveStateFromInit(s, actor))
    .filter(s => s.name);

  await actor.update({ "system.etatsActifs": actives });
}

// Tick cooldowns (spells)
function _getSpellCD(sys) {
  if (sys?.cooldown) return { max: Number(sys.cooldown.max ?? 0) || 0, restant: Number(sys.cooldown.restant ?? 0) || 0 };
  return { max: Number(sys?.recharge?.max ?? 0) || 0, restant: Number(sys?.recharge?.restant ?? 0) || 0 };
}

function _getSpellDuration(sys) {
  if (sys?.duration) return {
    max: Number(sys.duration.max ?? 0) || 0,
    restant: Number(sys.duration.restant ?? 0) || 0
  };
  const max = Number(sys?.dureeTours ?? 0) || 0;
  const restant = Number(sys?.dureeRestant ?? 0) || 0;
  return { max, restant: restant || max || 0 };
}

function _getSpellKind(sys) {
  if (sys?.kind) return String(sys.kind);
  const mode = String(sys?.mode ?? "attaque");
  if (mode === "passif") return "buff";
  if (mode === "aura") return "aura";
  return "attaque";
}

function _isSpellActive(sys) {
  return !!sys?.actif || !!sys?.aura?.active;
}

async function tickActorCooldowns(actor) {
  const spells = actor.items.filter(i => i.type === "spell");
  const updates = [];

  for (const s of spells) {
    const sys = s.system ?? {};
    const cd = _getSpellCD(sys);

    if (cd.restant > 0) {
      const next = Math.max(0, cd.restant - 1);
      updates.push({ _id: s.id, "system.cooldown.restant": next, "system.recharge.restant": next });
    }
  }

  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
}

/**
 * Aligne la règle de diagonale du cœur Foundry sur le réglage RP « diagonalRule »,
 * pour que la réglette de déplacement de Foundry affiche le même coût que le
 * système. Best-effort, MJ uniquement (réglage « monde »).
 */
async function rpgSyncCoreDiagonals() {
  if (!game?.user?.isGM) return;
  try {
    const GD = CONST?.GRID_DIAGONALS ?? {};
    const rule = game.settings.get("rpg", "diagonalRule");
    const target =
      rule === "chebyshev"   ? GD.EQUIDISTANT :
      rule === "alternating" ? GD.ALTERNATING_1 :
                               GD.EXACT;              // octile ≈ réaliste
    if (target == null) return;
    if (game.settings.get("core", "gridDiagonals") !== target) {
      await game.settings.set("core", "gridDiagonals", target);
      try { if (canvas?.ready) await canvas.draw(); } catch { /* redraw best-effort */ }
    }
  } catch (e) {
    console.warn("[RPG] Synchronisation de la règle de diagonale impossible :", e);
  }
}

// ✅ La barre d'actions (module/rules/hotbar.js) crée une macro de type
// « script » pour chaque sort/arme glissé — Foundry exige la permission
// MACRO_SCRIPT pour créer *et* exécuter ce type de macro. Si le rôle
// Joueur ne l'a pas (mondes migrés depuis une ancienne version de Foundry,
// ou juste jamais coché dans Configuration → Permissions), les sorts
// glissés dans la barre ne font simplement rien pour ce rôle — sans
// erreur visible côté joueur. On l'accorde donc automatiquement au
// démarrage plutôt que de compter sur le MJ pour le repérer.
async function ensureMacroScriptPermission() {
  if (!game?.user?.isGM) return;
  try {
    const perms = foundry.utils.deepClone(game.permissions ?? game.settings.get("core", "permissions") ?? {});
    const roles = new Set(perms.MACRO_SCRIPT ?? []);
    if (roles.has(CONST.USER_ROLES.PLAYER)) return;
    roles.add(CONST.USER_ROLES.PLAYER);
    perms.MACRO_SCRIPT = Array.from(roles);
    await game.settings.set("core", "permissions", perms);
    ui.notifications?.info?.(
      "Permission « Modifier/exécuter les macros de script » activée pour le rôle Joueur "
    + "(nécessaire pour utiliser les sorts glissés dans la barre d'actions)."
    );
  } catch (e) {
    console.warn("[RPG] Permission macros de script (rôle Joueur) :", e);
  }
}

// ✅ Réglage cœur Foundry « Token Drag Vision » (core.tokenDragPreview) :
// activé par défaut, il prévisualise en temps réel la vision/lumière du
// token PENDANT qu'on le fait glisser — donc avant même de lâcher le clic.
// Un joueur peut ainsi « scooter » derrière un mur ou dans une zone non
// explorée puis annuler le glisser (Échap) sans jamais avoir réellement
// bougé : il voit ce qu'il ne devrait pas, sans que le MJ s'en aperçoive.
// On le désactive au démarrage : la vision ne se met à jour qu'à l'arrivée
// (au dépôt du token), jamais pendant l'aperçu du glisser.
async function ensureNoTokenDragVisionPreview() {
  if (!game?.user?.isGM) return;
  try {
    if (game.settings.get("core", "tokenDragPreview") === false) return;
    await game.settings.set("core", "tokenDragPreview", false);
    ui.notifications?.info?.(
      "Réglage « Token Drag Vision » désactivé : la vision d'un token ne se "
    + "met à jour qu'une fois déposé, plus pendant l'aperçu du glisser."
    );
  } catch (e) {
    console.warn("[RPG] Réglage vision pendant le glisser (tokenDragPreview) :", e);
  }
}

// ---------------------------
// INIT
// ---------------------------
Hooks.once("init", async () => {
  console.log("RPG init chargé");

  // ✅ Protection globale contre les crashes non-catchés
  // Réactivé : la campagne d'isolation menée pour le bug "fiches journaux
  // impossibles à sauvegarder/rouvrir en V14" (thème désactivé, autre monde,
  // monkey-patch de drag Token, et ce handler lui-même, chacun testé seul)
  // n'avait jamais réussi à l'imputer à quoi que ce soit dans ce dépôt —
  // pour cause : la vraie cause était monster-sheet-v2.js qui appelait
  // mergeObject(super.DEFAULT_OPTIONS, {...}) SANS { inplace: false },
  // polluant l'objet DEFAULT_OPTIONS partagé de DocumentSheetV2 (dont
  // héritent aussi les fiches JournalEntry natives) dès le chargement du
  // module — un mécanisme qui se déclenche à l'IMPORT, bien avant que le
  // moindre hook de rendu (celui-ci compris) n'entre en jeu. Voir le
  // correctif et son commentaire dans monster-sheet-v2.js. Ce handler n'a
  // donc jamais été la cause ; pas de raison de le laisser désactivé.
  installGlobalErrorHandler();

  // ✅ Réglette de déplacement custom (coût terrain + restant du tour en
  // direct) — DOIT être posée ici, dans "init", pas dans "ready" comme avant.
  // CONFIG.Token.rulerClass est une classe que Foundry lit pour CONSTRUIRE
  // la réglette de chaque token, au dessin du canevas de la scène active —
  // qui a déjà eu lieu avant que "ready" ne se déclenche. Un token déjà
  // affiché à ce moment-là garde donc la réglette NATIVE (coût terrain
  // ignoré, seule la distance de grille brute s'affiche pendant le glisser —
  // symptôme observé : le nombre affiché ne bouge pas quand on modifie le
  // terrain), et seul un token dessiné après coup (nouvelle scène chargée
  // après le démarrage) profitait du remplacement. "init" se déclenche avant
  // toute construction de canevas/token, donc avant toute lecture de cette
  // valeur — c'est l'endroit conventionnel pour ce genre de substitution de
  // classe CONFIG.*, contrairement à installRangeOverlay()/installDragLimit()
  // ci-dessous (restés dans "ready" : l'un n'enregistre que des hooks
  // d'événements, l'autre patche un PROTOTYPE partagé par toutes les
  // instances existantes ou futures — aucun des deux n'a ce problème de
  // timing propre à un remplacement de référence de classe).
  try { installRPGTokenRuler(); } catch (e) { console.warn("[RPG] réglette custom:", e); }

  // ✅ États maison dans le menu clic-droit du token (icônes Foundry natives)
  // — comme installRPGTokenRuler() ci-dessus, DOIT rester synchrone tout en
  // haut du hook "init", avant le premier `await` de cette fonction : Foundry
  // ne réattend jamais un callback "init" async (Hooks.callAll est
  // synchrone), donc tout ce qui suit un `await` ici s'exécute "un jour",
  // après que Foundry ait déjà enchaîné sur setup/ready — trop tard pour du
  // code que d'autres parties du core pourraient consulter tôt. Repéré via
  // Actor#toggleStatusEffect qui rejetait "rpg-brulure" comme ID invalide :
  // cet appel vivait plus bas dans le hook, après plusieurs `await import(...)`.
  installCustomStatusEffects();

  // ✅ Enregistrement des comportements de région (terrain difficile, eau, etc.)
  registerRegionBehaviors();
  registerZoneEffectBehavior();

  // Expose l'API terrain pour les macros
  /**
 * Complète les personnages existants avec les compétences de référence.
 *
 * Purement additif : missingSkillsFor() n'ajoute que ce qui manque et ne
 * touche ni aux niveaux, ni à l'XP, ni aux compétences maison du MJ. Gardé
 * derrière un réglage de version pour ne pas repasser à chaque `ready`, et
 * réservé au MJ actif — un joueur n'a pas le droit d'écrire sur les autres.
 */
const SKILLS_VERSION = 1;
async function backfillSkills() {
  if (!game.user.isGM || game.user !== game.users.activeGM) return 0;
  try {
    if (Number(game.settings.get("rpg", "skillsVersion") ?? 0) >= SKILLS_VERSION) return 0;
  } catch (e) {
    console.warn("[RPG] version des compétences illisible :", e);
    return 0;
  }

  let done = 0;
  for (const actor of game.actors.filter(a => a.type === "character")) {
    try {
      const skills = Skills.missingSkillsFor(actor);
      if (!skills) continue;
      await actor.update({ "system.skills": skills });
      done++;
    } catch (e) {
      console.warn(`[RPG] compétences sur ${actor.name} :`, e);
    }
  }

  try { await game.settings.set("rpg", "skillsVersion", SKILLS_VERSION); }
  catch (e) { console.warn("[RPG] version des compétences non enregistrée :", e); }

  if (done) {
    console.log(`[RPG] Compétences complétées sur ${done} personnage(s).`);
    ui.notifications?.info?.(
      `Compétences complétées sur ${done} personnage(s). ` +
      `Les niveaux acquis et les compétences maison n'ont pas été touchés.`
    );
  }
  return done;
}

Hooks.once("ready", () => {
    const { getTerrainAt, calculateMovementCost, TERRAIN_TYPES } = foundry.utils.mergeObject({},{});
  });

  // Sheets de configuration des terrains (après le hook setup)
  Hooks.once("setup", () => {
    registerRegionBehaviorSheets();
    registerZoneEffectSheet();
  });

  // ✅ Setting météo courante (monde) — influence la magie élémentaire
  // ✅ Thème visuel des fiches — choix INDIVIDUEL par joueur (scope client)
  game.settings.register("rpg", "uiTheme", {
    name: "Thème des fiches RPG",
    hint: "Choisis l'apparence de tes fiches de personnage, sorts, objets... Ce réglage est personnel : chaque joueur peut choisir le sien.",
    scope: "client",
    config: true,
    type: String,
    choices: {
      sombre:    "🌑 Sombre — Grimoire Arcanique (par défaut)",
      clair:     "☀️ Clair — Parchemin",
      contraste: "⚡ Contraste élevé — accessibilité",
      // Échappatoire de diagnostic (et confort si jamais ça reste préféré) :
      // n'affecte QUE les fenêtres natives qu'on habille en plus (journaux,
      // tables aléatoires, macros, répertoires détachés, nos compendiums) —
      // jamais nos propres fiches .rpg-sheet, qui dépendent structurellement
      // des variables posées par un thème pour s'afficher correctement, pas
      // juste pour leur couleur (les détémer casserait leur mise en page,
      // pas juste leur look). Voir isNativeThemingDisabled() dans
      // sheet-helpers.js.
      natif:     "🎨 Natif Foundry — n'habille plus les fenêtres natives (journaux, tables, macros…)"
    },
    default: "sombre",
    requiresReload: false,
    onChange: () => {
      // Thème global (<body>) : les dialogues de macro le suivent aussi
      try { applyGlobalTheme(); } catch { /* ignore */ }
      // Réapplique le thème sur toutes les fenêtres d'app ouvertes
      for (const app of Object.values(ui.windows ?? {})) {
        try { app.render({ force: false }); } catch { /* ignore */ }
      }
    }
  });

  // Vignettes des répertoires (Acteurs, Objets…). Foundry n'ayant pas de
  // vraie miniature pour un acteur, la case de ~48 px réduit l'illustration
  // d'un facteur ~14 : agrandir la case est le SEUL levier qui rend du détail.
  // 0 = on ne touche à rien, la barre latérale restant hors du périmètre du
  // thème de ce système. Réglage personnel, comme le thème.
  game.settings.register("rpg", "vignetteTaille", {
    name: "Taille des vignettes (barre latérale)",
    hint: "Agrandit les images des listes Acteurs / Objets. Une illustration réduite à 48 px n'a plus que ~2 000 pixels : à 80 px elle en porte près de trois fois plus et redevient lisible. « Taille de Foundry » ne change rien.",
    scope: "client",
    config: true,
    type: Number,
    choices: {
      0:  "Taille de Foundry (par défaut)",
      64: "Moyennes — 64 px",
      80: "Grandes — 80 px",
      96: "Très grandes — 96 px"
    },
    default: 0,
    requiresReload: false,
    onChange: () => { try { refreshDirectoryThumbs(); } catch { /* ignore */ } }
  });

  // Où tombe le recadrage carré de la vignette. C'est LE réglage qui évite de
  // produire une seconde image : une créature en pied a sa tête dans le tiers
  // haut, et le recadrage centré de Foundry n'en garde que le flanc.
  game.settings.register("rpg", "vignetteCadrage", {
    name: "Cadrage des vignettes (barre latérale)",
    hint: "La vignette est un carré découpé dans l'illustration. Par défaut Foundry prend le centre — sur une créature en pied, c'est le ventre. « Haut » garde la tête, et une seule image sert alors partout.",
    scope: "client",
    config: true,
    type: String,
    choices: {
      "":           "Centre (par défaut Foundry)",
      "50% 30%":    "Légèrement vers le haut",
      "50% 15%":    "Haut — visages et têtes",
      "50% 0%":     "Tout en haut"
    },
    default: "",
    requiresReload: false,
    onChange: () => { try { refreshDirectoryThumbs(); } catch { /* ignore */ } }
  });

  game.settings.register("rpg", "movementLimitScope", {
    name: "Limite de déplacement en combat",
    hint: "Empêche un token de dépasser sa Vitesse pendant son tour. Hors combat, personne n'est limité.",
    scope: "world",
    config: true,
    type: String,
    choices: {
      players: "👥 Joueurs seulement — le MJ déplace librement (recommandé)",
      all:     "🔒 Tout le monde, MJ compris en permanence",
      off:     "🔓 Désactivée — simple avertissement dans le chat"
    },
    default: "players",
    requiresReload: false
  });

  // ── Coût en fatigue par action ────────────────────────────────────────
  // La fatigue règle le rythme du combat, elle ne doit pas le bloquer.
  // Par défaut seule l'attaque en coûte : bouger et changer d'arme sont
  // gratuits. Les sorts gardent leur coût propre, défini sur chaque sort.
  const FATIGUE_CHOICES = { 0: "Aucun", 1: "1 point", 2: "2 points", 3: "3 points" };

  game.settings.register("rpg", "fatigueAttaque", {
    name: "Fatigue — attaque (par défaut)",
    hint: "Utilisé pour les attaques à mains nues et les armes dont le champ « Coût fatigue » n'est pas renseigné. Sinon c'est la valeur de la fiche d'arme qui décide.",
    scope: "world", config: true, type: Number,
    choices: FATIGUE_CHOICES, default: 1, requiresReload: false
  });

  game.settings.register("rpg", "fatigueDeplacement", {
    name: "Fatigue — déplacement",
    hint: "Fatigue gagnée pour un déplacement dans le tour. 0 par défaut : se déplacer ne doit pas être puni.",
    scope: "world", config: true, type: Number,
    choices: FATIGUE_CHOICES, default: 0, requiresReload: false
  });

  game.settings.register("rpg", "dualWieldDifficulty", {
    name: "Attaque à deux armes — malus",
    hint: "Ajouté au seuil de touché quand on frappe des deux armes en une action. "
        + "À 0 le dé de la seconde arme est gratuit et frapper des deux est toujours "
        + "le meilleur choix ; monte-le si le double armement domine à ta table.",
    scope: "world", config: true, type: Number,
    choices: { 0: "Aucun", 1: "+1 (défaut)", 2: "+2", 3: "+3" },
    default: 1, requiresReload: false
  });

  game.settings.register("rpg", "fatigueEchangeArme", {
    name: "Fatigue — échange d'arme",
    hint: "Fatigue gagnée en dégainant ou rengainant en combat. 0 par défaut : l'action consommée suffit comme coût.",
    scope: "world", config: true, type: Number,
    choices: FATIGUE_CHOICES, default: 0, requiresReload: false
  });

  // ── Groupe de référence de la pesée (théoriecraft MJ) ─────────────────
  // La « pesée de rencontre » d'un monstre mesure sa durée de vie face à un
  // groupe type. Ce groupe ne peut pas être une constante : deux tables n'ont
  // ni le même effectif ni le même armement, et un nombre de tours calculé
  // sur trois personnages à deux épées courtes ne dit rien d'un groupe de
  // cinq qui manie des haches. Ces deux réglages décrivent le groupe AU
  // NIVEAU 1 ; la pesée les fait ensuite progresser avec le niveau du monstre.
  // Version de la migration de vitesse de base déjà appliquée à ce monde.
  // Caché : ce n'est pas un choix de table, c'est un marqueur de passage —
  // sans lui, la migration repasserait sur les personnages à chaque `ready`
  // et écraserait une vitesse que le MJ aurait rebaissée entre-temps.
  game.settings.register("rpg", "baseSpeedVersion", {
    scope: "world", config: false, type: Number, default: 0
  });

  // Version du rattrapage des compétences déjà appliqué à ce monde. Caché,
  // même raison que baseSpeedVersion : c'est un marqueur de passage, pas un
  // choix de table. À incrémenter si SKILL_DEFS gagne une entrée.
  game.settings.register("rpg", "skillsVersion", {
    scope: "world", config: false, type: Number, default: 0
  });

  game.settings.register("rpg", "peseeGroupeTaille", {
    name: "Pesée — taille du groupe",
    hint: "Nombre de personnages joueurs pris comme référence pour estimer la durée de vie d'un monstre. Purement indicatif : n'affecte aucune règle, seulement l'encart « Pesée de rencontre » de la fiche monstre.",
    scope: "world", config: true, type: Number,
    default: 3, requiresReload: false
  });

  registerProgressionSettings();
  registerCustomStateSettings();
  applyCustomStates();
  installGeneratorButtons();

  game.settings.register("rpg", "peseeNiveauGroupe", {
    name: "Pesée — niveau du groupe",
    hint: "Niveau des personnages joueurs pris comme référence par la pesée des objets et des sorts. Il fixe la mitigation du groupe (donc ce qu'une arme lui inflige vraiment) et la caractéristique de référence du scaling de dégâts (4 au niveau 1, +2 par niveau). Purement indicatif : n'affecte aucune règle. Monte-le quand ta table monte, sinon un objet de milieu de campagne reste jugé contre des débutants.",
    scope: "world", config: true, type: Number,
    default: 1, requiresReload: false
  });

  game.settings.register("rpg", "peseeDegatsAttaque", {
    name: "Pesée — dégâts par attaque (niveau 1)",
    hint: "Dégâts bruts moyens d'UNE attaque d'un personnage débutant, seconde arme comprise. 7 par défaut = deux armes 1d6 (3,5 + 3,5). Monte-le si tes joueurs démarrent avec des armes plus lourdes.",
    scope: "world", config: true, type: Number,
    default: 7, requiresReload: false
  });

  // Régénération de PV d'un PJ par tour de combat. Le défaut 1 est celui posé
  // à la création d'un personnage (`regeneration.pv`), mais l'équipement et
  // les passifs la font monter — et c'est le nombre le plus structurant du
  // calibrage des monstres : une créature qui n'inflige pas plus que la régen
  // du groupe ne le blessera JAMAIS, quel que soit le nombre de tours. Le
  // calibrage par archétype (rules/monster-archetypes.js) le déduit de la
  // menace visée pour cette raison.
  game.settings.register("rpg", "peseeRegenGroupe", {
    name: "Pesée — régénération d'un PJ par tour",
    hint: "PV qu'un personnage récupère à chaque tour de combat, équipement et passifs compris. Le calibrage des monstres l'ajoute aux dégâts qu'une créature doit infliger : sans ça, une créature calibrée sur le papier ne blesse personne. Purement indicatif : n'affecte aucune règle.",
    scope: "world", config: true, type: Number,
    default: 1, requiresReload: false
  });

  // Combien de capacités un monstre sort réellement dans un tour. Sans ce
  // plafond, la pesée notait la menace sur la SEULE meilleure attaque, ce qui
  // sous-estimait tout monstre à deux bonnes capacités — et, à l'inverse,
  // laissait croire qu'en empiler vingt ne changeait rien. Le défaut 2 est le
  // budget d'action réel (action-budget.js, slotsTotal.max).
  game.settings.register("rpg", "peseeActionsMonstre", {
    name: "Pesée — actions d'un monstre par tour",
    hint: "Nombre de capacités qu'un monstre est censé enchaîner dans un tour. 2 = le budget d'action normal ; monte à 3 pour peser une créature épique jouée seule contre tout le groupe. Purement indicatif : ne change QUE l'encart « Pesée de rencontre », jamais le budget d'action en jeu.",
    scope: "world", config: true, type: Number,
    default: 2, requiresReload: false
  });

  // Interrupteur MJ : le MJ reste libre par défaut (poussées, téléportations,
  // repositionnements), et active la limite à la volée quand il veut jouer un
  // monstre « à la règle ». Basculé par le raccourci clavier ci-dessous.
  game.settings.register("rpg", "gmMovementLimit", {
    name: "MJ : appliquer la limite de vitesse",
    hint: "Quand c'est actif, tes propres déplacements de tokens sont bloqués au-delà de la Vitesse du token, comme pour un joueur. Bascule avec le raccourci « Limite de déplacement (MJ) ».",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    requiresReload: false
  });

  // Raccourci MJ : bascule la limite de vitesse pour ses propres déplacements.
  game.keybindings.register("rpg", "toggleGmMovementLimit", {
    name: "Limite de déplacement (MJ)",
    hint: "Active ou désactive la limite de vitesse pour les tokens que TU déplaces. Utile pour jouer un monstre à la règle, sans t'empêcher de repousser ou téléporter un token le reste du temps.",
    editable: [{ key: "KeyM", modifiers: ["Shift"] }],
    restricted: true,   // MJ uniquement
    onDown: () => {
      const cur = game.settings.get("rpg", "gmMovementLimit") === true;
      const next = !cur;
      game.settings.set("rpg", "gmMovementLimit", next);
      ui.notifications?.info?.(next
        ? "🔒 Limite de déplacement ACTIVE — tes tokens ne dépasseront plus leur Vitesse."
        : "🔓 Limite de déplacement LEVÉE — tu peux déplacer les tokens librement.");
      return true;
    }
  });

  // Affiche/masque en permanence les portées du token sélectionné (allonge de
  // mêlée + portée de l'arme équipée), sans avoir à garder la souris dessus.
  game.keybindings.register("rpg", "togglePinnedRanges", {
    name: "Afficher les portées du token sélectionné",
    hint: "Garde à l'écran la zone de mêlée et la portée de l'arme équipée du token sélectionné. Sinon, il suffit de survoler un token pour les voir brièvement.",
    editable: [{ key: "KeyR", modifiers: ["Shift"] }],
    restricted: false,
    onDown: () => {
      try { togglePinnedRanges(); } catch (e) { console.warn("[RPG] portées :", e); }
      return true;
    }
  });

  game.settings.register("rpg", "currentWeather", {
    name: "Météo actuelle",
    scope: "world",
    config: false,
    type: String,
    default: "nuageux"  // conservé pour compat — sera ignoré au profit de activeWeathers
  });

  // Nouveau : liste de conditions météo actives (array JSON)
  game.settings.register("rpg", "activeWeathers", {
    name: "Conditions météo actives",
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  // Terrain / Biome actif
  game.settings.register("rpg", "activeBiome", {
    name: "Terrain actuel",
    scope: "world",
    config: false,
    type: String,
    default: ""
  });

  // ✅ Tendance du marché par région (monde) — influence les prix au marché
  game.settings.register("rpg", "regionMarketTrend", {
    name: "Tendance du marché par région",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  // ✅ Règle des diagonales — coût d'un pas en diagonale (déplacement RP)
  game.settings.register("rpg", "diagonalRule", {
    name: "Règle des diagonales (déplacement)",
    hint: "Coût d'un pas en diagonale. « Réaliste » (1,41 m) est recommandé pour du RP : marcher en biais coûte plus qu'un pas droit. Aligne aussi la réglette de mesure de Foundry.",
    scope: "world",
    config: true,
    type: String,
    choices: {
      octile:      "📐 Réaliste — diagonale = 1,41 m (recommandé)",
      alternating: "♦️ Alterné — 1 puis 2 m (moyenne 1,5 m)",
      chebyshev:   "▫️ Simple — diagonale = 1 m"
    },
    default: "octile",
    requiresReload: false,
    onChange: () => { rpgSyncCoreDiagonals(); }
  });

  game.rpg = game.rpg ?? {};
  game.rpg.randomizeMonster = randomizeMonster;
  game.rpg.auras = RPG_AURAS;
  game.rpg.gmAura = GM_AURA;
  game.rpg.auraRender = RPG_AURA_RENDER;
  // API couleurs d'aura par élément (feu, air, lumière, ténèbres…) — pour
  // que la macro aura (qui ne peut pas faire d'import ES) affiche la même
  // palette que le rendu automatique.
  {
    const _auraColorsModule = await import("./rules/aura-colors.js");
    game.rpg.auraColors = {
      AURA_COLOR_BY_TAG: _auraColorsModule.AURA_COLOR_BY_TAG,
      auraColorHex:      _auraColorsModule.auraColorHex
    };
  }
  game[MODULE_ID] = game[MODULE_ID] || {};
  // Portée : tout est en mètres, bord à bord (utils/grid.js est LA référence).
  // Les macros ne pouvant pas importer, on expose ici ce dont elles ont besoin.
  game.rpg.measureDistance = pointDistanceMeters;
  game.rpg.checkRange      = checkRange;
  game.rpg.fmtMeters       = fmtMeters;
  const _weaponRange = await import("./rules/weapon-range.js");
  game.rpg.weaponRange = {
    check:             _weaponRange.checkWeaponRange,
    checkForActors:    _weaponRange.checkWeaponRangeForActors,
    weaponRangeMeters: _weaponRange.weaponRangeMeters,
    tokenDistance:     _weaponRange.tokenDistanceMeters,
    metersBetween:     _weaponRange.metersBetweenPoints
  };
  // API terrain (types de terrain, coût de mouvement)
  const _terrainModule = await import("./rules/region-behaviors.js");
  game.rpg.terrain = {
    getTerrainAt:          _terrainModule.getTerrainAt,
    calculateMovementCost: _terrainModule.calculateMovementCost,
    TERRAIN_TYPES:         _terrainModule.TERRAIN_TYPES
  };
  // API types de déplacement (vol, nage, etc.)
  game.rpg.movementTypes = {
    MOVEMENT_TYPES,
    getActiveMovementTypes,
    isImmuneToTerrain,
    getEffectiveSpeedMult,
    getMovementTypeLabel
  };
  // API portée de sort visuelle
  game.rpg.spellRange = { showSpellRange, showSpellRangeFromItem, clearSpellRange };
  // Ciblage d'une zone par un point cliqué (rules/spell-zone.js) : declareSpell
  // s'en sert tout seul quand un sort à rayon part sans cible désignée, mais
  // une macro doit pouvoir l'appeler — elles ne peuvent pas importer.
  game.rpg.spellZone = { pickZoneTargets, tokensInZone, pickCanvasPoint, matchesZoneTargets, ZONE_TARGETS, zoneSpec, zoneText, spellAims };
  // Rendre getTerrainAt accessible globalement pour les macros
  globalThis.getTerrainAt = _terrainModule.getTerrainAt;

  game.rpg.combat = Combat;
  game.rpg.attack = { declareAttack };

  // Pièges / zones à effet — exposé pour les macros (placer/interroger une
  // zone, déclencher un jet de Perception pour la détecter).
  game.rpg.zones = {
    getZoneEffectsAt, triggerZoneEffectsForToken,
    declareZonePerceptionCheck, revealZoneToActor,
    declareZoneDisarmCheck, disarmZone
  };

  // Diagnostic de la limite de déplacement : game.rpg.debugMovement()
  try {
    const _mt = await import("./rules/movement-tracker.js");
    game.rpg.debugMovement = _mt.debugMovement;
  } catch (e) { console.warn("[RPG] diagnostic déplacement indisponible :", e); }

  // Barre d'actions — appelée par les macros créées au glisser-déposer
  game.rpg.useItemFromHotbar = useItemFromHotbar;

  // Visibilité du chat — exposée pour les macros (qui ne peuvent pas importer)
  game.rpg.chat = { gmOnly, hpSecret };

  // Types de dégâts / résistances élémentaires — exposés pour les macros,
  // qui ne peuvent pas importer (voir le pont game.rpg.* dans CLAUDE.md).
  try {
    const _dt = await import("./rules/damage-types.js");
    game.rpg.damageTypes = {
      DAMAGE_TYPES: _dt.DAMAGE_TYPES,
      DAMAGE_TYPE_KEYS: _dt.DAMAGE_TYPE_KEYS,
      damageTypeLabel: _dt.damageTypeLabel,
      resolveDamageType: _dt.resolveDamageType,
      getResistPct: _dt.getResistPct,
      resistanceFor: _dt.resistanceFor
    };
  } catch (e) { console.warn("[RPG] types de dégâts indisponibles :", e); }

  // Actions de base (Repos…) — exposées pour un rattrapage manuel du MJ
  // runDefaultAction/defaultActionKey sont exposés pour le menu de combat
  // (macro, donc sans import possible) : sans eux il déclarait « Attaquer »
  // comme un sort ordinaire — c'est-à-dire un sort vide.
  const _defaultActions = await import("./rules/default-actions.js");
  game.rpg.defaultActions = {
    grantDefaultActions, backfillDefaultActions,
    runDefaultAction:  _defaultActions.runDefaultAction,
    defaultActionKey:  _defaultActions.defaultActionKey
  };

  // Affichage des portées — exposé pour les fiches et la macro « Menu Combat »
  game.rpg.ranges = { showSpellRange: showSpellRangeOverlay, showTokenRanges, clearRanges, togglePinnedRanges };

  // Attaque de base (mains nues) — exposée pour la macro « Menu Combat »,
  // qui n'est pas un module ES et ne peut pas importer.
  try {
    const _unarmed = await import("./rules/unarmed.js");
    game.rpg.unarmed = {
      UNARMED_ID: _unarmed.UNARMED_ID,
      isUnarmedId: _unarmed.isUnarmedId,
      buildUnarmedWeapon: _unarmed.buildUnarmedWeapon,
      getAttackWeapon: _unarmed.getAttackWeapon,
      resolveWeapon: _unarmed.resolveWeapon
    };
  } catch (e) {
    console.warn("[RPG] API mains nues indisponible :", e);
  }

  console.log("[RPG] Combat API OK:", Object.keys(game.rpg.combat ?? {}));
  // API publique
  game[MODULE_ID].api = {
    declareSpell: RPG_SPELLS.declareSpell,
    resolveDeclaredSpellFromMessage: RPG_SPELLS.resolveDeclaredSpellFromMessage
  };
  CONFIG.Actor.documentClass = RPGActor;
  CONFIG.Item.documentClass = RPGItem;

  // Enregistrement via DocumentSheetConfig plutôt que les globaux `Actors` /
  // `Items` / `ItemSheet`, dépréciés depuis V13 (avertissement à chaque
  // chargement en V14, supprimés en V15). Repli sur les globaux si l'API
  // namespacée manquait — un throw ici empêcherait tout le système de charger.
  const _DSC = foundry.applications?.apps?.DocumentSheetConfig;
  const regSheet = (docCls, legacy, cls, opts) => {
    if (_DSC?.registerSheet) _DSC.registerSheet(docCls, "rpg", cls, opts);
    else legacy.registerSheet("rpg", cls, opts);
  };
  try {
    const coreItemSheet = foundry.appv1?.sheets?.ItemSheet ?? globalThis.ItemSheet;
    if (coreItemSheet) {
      if (_DSC?.unregisterSheet) _DSC.unregisterSheet(Item, "core", coreItemSheet);
      else Items.unregisterSheet("core", coreItemSheet);
    }
  } catch (e) { console.warn("[RPG] Désenregistrement de la fiche d'objet core :", e); }

  // Actors.registerSheet("rpg", RPGCharacterSheet, { types: ["character"], makeDefault: true });
  regSheet(Actor, globalThis.Actors, RPGCharacterSheetV2, { types: ["character"], makeDefault: true });
  // Actors.registerSheet("rpg", RPGMonsterSheet, { types: ["monster"], makeDefault: true });
  regSheet(Actor, globalThis.Actors, RPGMonsterSheetV2, { types: ["monster"], makeDefault: true });

  // Items.registerSheet("rpg", RPGWeaponSheet, { types: ["weapon"], makeDefault: true });
  regSheet(Item, globalThis.Items, RPGWeaponSheetV2, { types: ["weapon"], makeDefault: true });
  // Items.registerSheet("rpg", RPGArmorSheet, { types: ["armor"], makeDefault: true });
  // Reliques : même fiche que l'armure (même mécanique d'équipement/bonus,
  // voir item-armor-sheet-v2.js), elle s'adapte via ctx.isRelic.
  regSheet(Item, globalThis.Items, RPGArmorSheetV2, { types: ["armor", "relic"], makeDefault: true });
  // Items.registerSheet("rpg", RPGSpellSheet, { types: ["spell"], makeDefault: true });
  regSheet(Item, globalThis.Items, RPGSpellSheetV2, { types: ["spell"], makeDefault: true });
  // Items.registerSheet("rpg", RPGGenericItemSheet, { types: ["loot", "consumable"], makeDefault: true });
  regSheet(Item, globalThis.Items, RPGGenericItemSheetV2, { types: ["loot", "consumable"], makeDefault: true });
  regSheet(Item, globalThis.Items, RPGRecipeSheetV2, { types: ["recipe"], makeDefault: true });
  regSheet(Item, globalThis.Items, RPGQuestSheetV2, { types: ["quest"], makeDefault: true });
  regSheet(Item, globalThis.Items, RPGTalentSheetV2, { types: ["talent"], makeDefault: true });

  // Initiative — formule volontairement SIMPLE et robuste : @init est un nombre
  // garanti fourni par getRollData() (défaut 0). Évite tout terme non résolu
  // (@effP.x undefined -> "Unresolved StringTerm undefined" au rollInitiative).
  CONFIG.Combat.initiative = {
    formula: "1d100 + @init",
    decimals: 0
  };

  // ---------------------------
  // Defaults Actor (création)
  // ---------------------------
  Hooks.on("preCreateActor", (doc, createData) => {
    const type = createData.type ?? doc.type ?? "character";
    const system = foundry.utils.deepClone(createData.system ?? {});
    let any = false;

    const setIfUndef = (path, value) => {
      const cur = foundry.utils.getProperty(system, path);
      if (cur === undefined) {
        foundry.utils.setProperty(system, path, value);
        any = true;
      }
    };

    // ✅ Niveau / XP
    setIfUndef("niveau", 1);
    const niveau = Math.max(1, Number(system.niveau ?? 1) || 1);
    if (system.niveau !== niveau) { system.niveau = niveau; any = true; }

    setIfUndef("xp", { valeur: 0 });
    setIfUndef("xp.valeur", 0);
    const xpVal = Math.max(0, Number(system.xp?.valeur ?? 0) || 0);
    if (system.xp.valeur !== xpVal) { system.xp.valeur = xpVal; any = true; }

    const palier = xpPalierForLevel(niveau);
    setIfUndef("xp.palier", palier);
    if (system.xp.palier !== palier) { system.xp.palier = palier; any = true; }

    // ✅ Stats de base : 4 pour un personnage, soit 5 au niveau 1 (le niveau en
    //    rend 1) — exactement le personnage contre lequel les monstres et la
    //    pesée sont calibrés (partyRefFor). À zéro, il naissait sous la
    //    référence dans les cinq caractéristiques. Un monstre reste à 0 : ses
    //    stats viennent de ses plages de génération.
    const statDepart = type === "character" ? 4 : 0;
    for (const k of ["force", "intelligence", "dexterite", "acuite", "endurance"]) {
      setIfUndef(`principales.${k}`, statDepart);
    }

    // ✅ Défenses base = 0
    setIfUndef("defenses", { armureFixe: 0, resistanceFixe: 0, scoreArmure: 0, scoreResistance: 0 });
    for (const k of ["armureFixe", "resistanceFixe", "scoreArmure", "scoreResistance"]) {
      setIfUndef(`defenses.${k}`, 0);
    }

    // ✅ Vitesse de base (system.deplacement.vitesse) — voir base-speed.js.
    //    Elle valait 3 ici et 6 dans template.json : selon l'ordre de fusion
    //    des données à la création, un personnage naissait à l'une ou à
    //    l'autre. Les deux lisent maintenant la même constante.
    setIfUndef("deplacement", { vitesse: BASE_VITESSE });
    setIfUndef("deplacement.vitesse", BASE_VITESSE);

    // ✅ Pods max = 50 (PJ) / 0 (monstre) + podsActuels 0
    setIfUndef("charge", { podsActuels: 0, podsMax: 0 });
    setIfUndef("charge.podsActuels", 0);
    setIfUndef("charge.podsMax", type === "character" ? 50 : 0);
    if (type === "character" && Number(system.charge.podsMax ?? 0) !== 50) { system.charge.podsMax = 50; any = true; }

    // ✅ Ressources PV/Mana (PV 30/30 ; Mana 5/5 PJ)
    setIfUndef("ressources", {});
    setIfUndef("ressources.pv", { valeur: 30, max: 30 });
    setIfUndef("ressources.pv.valeur", 30);
    setIfUndef("ressources.pv.max", 30);

    if (type === "character") {
      setIfUndef("ressources.mana", { valeur: 5, max: 5 });
      setIfUndef("ressources.mana.valeur", 5);
      setIfUndef("ressources.mana.max", 5);
    } else {
      setIfUndef("ressources.mana", { valeur: 0, max: 0 });
      setIfUndef("ressources.mana.valeur", 0);
      setIfUndef("ressources.mana.max", 0);
    }

    // ✅ Regen (tes chemins)
    setIfUndef("regeneration", { pv: type === "character" ? 1.0 : 0.0, mana: type === "character" ? 1.0 : 0.0 });
    setIfUndef("regeneration.pv", type === "character" ? 1.0 : 0.0);
    setIfUndef("regeneration.mana", type === "character" ? 1.0 : 0.0);

    // ✅ Compétences : la liste de référence (rules/skills.js). Avant, un
    //    personnage naissait avec `skills: {}` et le MJ devait les créer à
    //    la main — d'où des mondes où la clé lue par le moteur n'existait
    //    tout simplement pas, en silence.
    //    Écrit directement plutôt que par setIfUndef : celui-ci ne remplace
    //    que ce qui vaut `undefined`, alors que le cas courant est un
    //    `skills: {}` DÉFINI mais vide, qu'il aurait laissé tel quel.
    if (type === "character") {
      const cur = system.skills;
      if (!cur || typeof cur !== "object" || !Object.keys(cur).length) {
        system.skills = Skills.defaultSkills();
        any = true;
      }
    } else {
      setIfUndef("skills", system.skills ?? {});
    }

    // états
    setIfUndef("etatsActifs", []);
    setIfUndef("etatsInit", []);

    if (any) doc.updateSource({ type, system });
  });

  // ---------------------------
  // Bloquer update Actor par joueurs (sauf PV/Mana valeurs)
  // ---------------------------
  Hooks.on("preUpdateActor", (doc, changed, options, userId) => {
    const user = game.users.get(userId);

    // ✅ Barres de token : Foundry édite '.value' (miroir) → recopie dans
    // '.valeur' (le vrai champ stocké) et retire '.value'. Fait AVANT le
    // contrôle des droits joueur pour que l'édition de barre reste autorisée.
    const rr = changed?.system?.ressources;
    if (rr) {
      for (const r of ["pv", "mana", "fatigue"]) {
        if (rr[r] && rr[r].value !== undefined) {
          rr[r].valeur = rr[r].value;
          delete rr[r].value;
        }
      }
    }

    // ✅ Empêche la synchro automatique portrait → token
    // Quand on change img avec noTokenUpdate:true, on retire la mise à jour du token
    if (options?.noTokenUpdate && "img" in changed) {
      // On garde seulement img, on ne laisse pas Foundry synchro vers prototypeToken
      delete changed["prototypeToken"];
    }

    if (user?.isGM) return true;

    const flat = foundry.utils.flattenObject(changed);
    // Joueurs peuvent changer leur propre illustration
    const allowed = new Set([
      "system.ressources.pv.valeur",
      "system.ressources.mana.valeur",
      // Fatigue : consommee automatiquement a chaque action. Son absence ici
      // faisait rejeter l'update, donc aucune fatigue n'etait jamais appliquee
      // aux joueurs.
      "system.ressources.fatigue.valeur",
      "img"  // portrait : le propriétaire peut changer son illustration
    ]);
    return Object.keys(flat).every(k => allowed.has(k));
  });

  Hooks.once("ready", async () => {
    console.log("Spell sheetClasses:", CONFIG.Item.sheetClasses?.spell);

    // ✅ HUD Météo + Terrain — affichés en haut de l'écran pour tous
    initWeatherHUD();
    initBiomeHUD();

    // ✅ Aligne la règle de diagonale de Foundry sur le réglage RP (réaliste par défaut)
    rpgSyncCoreDiagonals();

    // ✅ Indicateur d'allonge (zone de menace) au survol d'un token
    try { installZoneBroadcast(); } catch (e) { console.warn("[RPG] zones de sort :", e); }
    try { installRangeOverlay(); } catch (e) { console.warn("[RPG] affichage des portées:", e); }

    // ✅ Blocage du déplacement au glisser : le token bute sur sa réserve
    try { installDragLimit(); } catch (e) { console.warn("[RPG] blocage au glisser:", e); }

    // ✅ Rendu visuel des auras (anneaux colorés en mètres, auto + manuel)
    try { RPG_AURA_RENDER.init(); } catch (e) { console.warn("[RPG] rendu des auras:", e); }

    // ✅ Barre d'actions : glisser un sort/arme depuis une fiche y crée sa macro
    try { installHotbarSupport(); } catch (e) { console.warn("[RPG] barre d'actions:", e); }

    // ✅ Permission requise pour que les sorts glissés dans la barre d'actions
    //    fonctionnent pour le rôle Joueur (voir ensureMacroScriptPermission)
    try { await ensureMacroScriptPermission(); } catch (e) { console.warn("[RPG] permission macros:", e); }

    // ✅ Empêche la prévisualisation de vision pendant le glisser d'un token
    //    (voir ensureNoTokenDragVisionPreview)
    try { await ensureNoTokenDragVisionPreview(); } catch (e) { console.warn("[RPG] réglage vision glisser:", e); }

    // ✅ Actions de base (Repos…) : rattrapage sur les acteurs déjà créés
    try { await backfillDefaultActions(); }
    catch (e) { console.warn("[RPG] actions de base:", e); }

    // ✅ Vitesse de base : rattrapage sur les personnages créés avant le
    //    passage à 8 m. Ne touche qu'aux vitesses restées sur un ancien
    //    défaut, une seule fois par monde (réglage baseSpeedVersion).
    try { await migrateBaseSpeed(); }
    catch (e) { console.warn("[RPG] vitesse de base:", e); }

    // ✅ Compétences : complète les personnages créés avant la liste de
    //    référence. N'AJOUTE que les manquantes — aucun niveau, aucune XP,
    //    aucune compétence maison n'est touchée. Une seule fois par monde,
    //    et par le seul MJ actif, comme les autres rattrapages.
    try { await backfillSkills(); }
    catch (e) { console.warn("[RPG] compétences:", e); }

    // ✅ Thème global : pose la classe sur <body> pour que TOUTES les fenêtres
    //    (y compris les dialogues de macro) héritent des variables de thème.
    try { applyGlobalTheme(); } catch (e) { console.warn("[RPG] thème global:", e); }
    // Vignettes des répertoires : même moment que le thème global (le DOM de
    // la barre latérale existe), et sans effet tant que le réglage vaut 0.
    try { installDirectoryThumbs(); } catch (e) { console.warn("[RPG] vignettes de répertoire:", e); }

    // ✅ Habille les fenêtres du système au fil de leur ouverture : les macros
    //    créent des Dialog/DialogV2 sans classe à nous, qui gardaient donc
    //    l'habillage par défaut de Foundry quel que soit le thème choisi.
    //    On ne marque QUE ce qui nous appartient (contenu reconnaissable),
    //    pour ne pas repeindre les fenêtres du cœur ou d'autres modules.
    // Marqueurs volontairement restreints : un sélecteur large comme
    // [class*='rpg-'] repeindrait la barre latérale dès qu'un de nos messages
    // apparaît dans le chat.
    const RPG_MARKERS = ".rpg-sheet, .rpg-spell-menu, .rpg-state-dialog, .rpg-window";
    const themeIfOurs = (app, el) => {
      try {
        const root = el instanceof HTMLElement ? el : (el?.[0] ?? app?.element ?? null);
        if (!root?.querySelector) return;
        // Jamais la barre latérale, le chat ni la barre de macros
        if (root.id === "sidebar" || root.closest?.("#sidebar, #chat, #hotbar")) return;

        // ── Filet de sécurité : fenêtre rendue HORS du document ────────────
        // Une fiche dont l'élément a été sorti du DOM (collision d'id, module
        // tiers, arrachage par _insertElement…) continue de se rendre dans le
        // vide : aucune fenêtre à l'écran, aucune erreur en console, et seul
        // un F5 débloque. On la raccroche, ce qui la rend de nouveau visible
        // au lieu de laisser le joueur devant une fiche « qui refuse de
        // s'ouvrir ». Sans effet quand tout va bien (cas normal).
        if (!root.isConnected && root.matches?.(RPG_MARKERS)) {
          console.warn("[RPG] Fenêtre rendue hors du document — raccrochée :", root.id);
          document.body.appendChild(root);
        }

        // Les tables aléatoires (tables de rencontre, butin…) sont une
        // fenêtre 100% native de Foundry (RollTableConfig / RollTableSheet)
        // mais font partie intégrante du jeu — contrairement aux autres
        // fenêtres cœur qu'on laisse volontairement non themées, on l'inclut
        // explicitement par TYPE de document (jamais par contenu détecté au
        // hasard) pour rester dans l'esprit "on ne marque que ce qu'on
        // reconnaît explicitement", sans risquer de repeindre une fenêtre
        // native quelconque par accident de contenu.
        const isRollTable = app?.document?.documentName === "RollTable";

        // Les journaux (fiches JournalEntry/Page) sont natifs à 100% eux
        // aussi, mais rester non themés les laissait dans un entre-deux :
        // le chrome de la fenêtre (barre latérale des pages, en-tête) suit
        // le thème CŒUR de Foundry (donc potentiellement clair), tandis que
        // la zone de lecture d'une page texte a son propre rendu par
        // défaut, sombre — plus rien à voir avec notre thème rpg-*, mais le
        // résultat est un patchwork clair/sombre illisible par endroits.
        // Ça touche autant nos propres journaux (le "Journal de Campagne"
        // auto-généré par campaign-journal.js — un document de MONDE, donc
        // jamais couvert par isOwnPack ci-dessous) que tout journal créé
        // par le MJ. Même logique que RollTable : ciblé par TYPE de
        // document, jamais par contenu détecté.
        //
        // ⚠️ Un GM (Foundry V14) a signalé qu'éditer une page de journal
        // puis fermer SANS sauvegarder rend ce journal impossible à rouvrir
        // (aucune erreur en console, seul un F5 débloque). Deux tests
        // d'isolation menés en direct sur son monde n'ont rien changé :
        // reporter la pose des classes d'un frame (élimine un problème de
        // TIMING), puis désactiver complètement le theming des journaux
        // (élimine .rpg-window/.rpg-theme-* eux-mêmes comme cause) — le bug
        // a persisté dans les deux cas. Donc SI c'est bien ce dépôt qui est
        // en cause, ce n'est pas via ce hook. Le choix de thème "natif"
        // (voir isNativeThemingDisabled dans sheet-helpers.js, choix ajouté
        // au réglage juste en dessous) offre la même échappatoire de façon
        // permanente/opt-in plutôt qu'un hardcode temporaire — themeWindow()
        // s'en charge lui-même, donc la détection ci-dessous reste normale.
        const isJournalSheet = app?.document?.documentName === "JournalEntry"
                             || app?.document?.documentName === "JournalEntryPage";

        // La fiche d'édition d'une Macro (le "Tableau de bord MJ" et consorts)
        // est native à 100% elle aussi. Signalé illisible en thème Clair :
        // l'éditeur "Script" (CodeMirror) restait sombre pendant que le reste
        // de la fenêtre suivait le rendu natif de Foundry — même famille de
        // patchwork que RollTable/Journal. Ciblé par TYPE de document, jamais
        // par contenu détecté. Voir le pin color-scheme sur .cm-editor dans
        // theme.css : marquer la fenêtre ne suffit pas seul, CodeMirror a son
        // propre thème interne qu'il faut explicitement garder cohérent.
        const isMacroSheet = app?.document?.documentName === "Macro";

        // Nos propres compendiums (Documentation, Tables de Rencontre,
        // Équipement/Monstres de référence, Macros système) et tout ce qu'on
        // ouvre DEPUIS eux (le navigateur de compendium ET les fiches
        // JournalEntry/Page — les Actor/Item de nos packs ont déjà .rpg-sheet
        // via nos propres classes de fiche, donc rien à faire pour eux ici) :
        // même logique que RollTable ci-dessus, ciblé par métadonnée de pack
        // plutôt que par contenu détecté, pour ne jamais repeindre un journal
        // ou un compendium d'un autre module/système.
        const packId = app?.collection?.metadata?.id ?? app?.document?.pack ?? null;
        const isOwnPack = typeof packId === "string" && packId.startsWith("rpg.");

        // Un répertoire (Objets, Acteurs, Scènes…) DÉTACHÉ de la barre
        // latérale dans sa propre fenêtre flottante n'est plus concerné par
        // l'exclusion "jamais la barre latérale" ci-dessus (celle-ci ne vise
        // que la barre ANCRÉE, pour ne jamais risquer de repeindre le flux de
        // chat qui y vit aussi) — mais restait quand même non reconnu, donc
        // 100% natif (fond noir quel que soit notre thème). `app.collection`
        // distingue une collection de MONDE (game.items, game.actors… pas de
        // metadata.id) d'un compendium (metadata.id présent, déjà couvert et
        // filtré par isOwnPack ci-dessus) : on ne veut détacher-thémer QUE le
        // premier cas, jamais le navigateur d'un compendium d'un autre module.
        const isWorldDirectory = !packId && typeof app?.collection?.documentName === "string";

        const isOurs = root.classList?.contains("rpg-window")
                    || root.matches?.(RPG_MARKERS)
                    || !!root.querySelector(RPG_MARKERS)
                    || isRollTable
                    || isJournalSheet
                    || isMacroSheet
                    || isWorldDirectory
                    || isOwnPack;
        if (!isOurs) return;

        // Signalé sur Foundry V14 (jamais reproduit sur les autres fenêtres
        // marquées .rpg-window comme les RollTable) : une simple bascule
        // vue → édition → fermeture SANS sauvegarder sur une page de
        // journal la rend impossible à rouvrir ensuite (aucun message en
        // console, seul un F5 la débloque, jusqu'au prochain aller-retour
        // en édition). isJournalSheet est le seul endroit de ce fichier qui
        // traite les JournalEntry/Page différemment des autres fenêtres —
        // themeWindow() posant ses classes de façon SYNCHRONE pendant le
        // hook renderApplicationV2 (donc PENDANT le pipeline de rendu
        // interne de Foundry) est la seule piste plausible restante côté
        // code : on la repousse d'une frame pour cette fenêtre précise, une
        // fois que Foundry a fini son propre rendu/bascule de mode. Les
        // autres types de fenêtre n'ont montré aucun symptôme de ce genre,
        // donc on ne change que celui-ci pour garder l'expérience ciblée.
        if (isJournalSheet) requestAnimationFrame(() => themeWindow(root));
        else themeWindow(root);
      } catch { /* habillage optionnel */ }
    };
    Hooks.on("renderApplication", themeIfOurs);
    Hooks.on("renderApplicationV2", themeIfOurs);
    Hooks.on("renderDialog", themeIfOurs);
    Hooks.on("renderDialogV2", themeIfOurs);

    // Globals
    globalThis.RPG_AURAS = RPG_AURAS;

    // ✅ API globale + game.rpg.spells (pour macros / debug)
    globalThis.RPG_SPELLS = { ...RPG_SPELLS, castSpell: RPG_SPELLS.declareSpell };
    game.rpg = game.rpg ?? {};
    game.rpg.spells = globalThis.RPG_SPELLS;

    // ✅ game.rpg.combat : API utilisée par les sheets (monster, character)
    game.rpg.combat = Combat;

    // ✅ game.rpg.status : force recompute d'un acteur
    game.rpg.status = { recompute: async (actor) => { if (actor) { actor.reset(); actor.sheet?.render(false); } } };

    // ✅ game.rpg.states : la règle d'insertion d'un état, pour les macros —
    // elles ne peuvent pas importer, et écrire un état à la main leur faisait
    // rater le remplacement par libellé et la dépose du passif homonyme.
    {
      const _st = await import("./rules/status-effects.js");
      const _lo = await import("./rules/loadout.js");
      game.rpg.states = {
        writeState: _st.writeStateOn,
        findStateSlot: _st.findStateSlot,
        dropPassifOnStateLabel: _lo.dropPassifOnStateLabel
      };
    }

    // ✅ game.rpg.budget : API budget d'actions
    game.rpg.budget = {
      getBudget, saveBudget, resetBudget, canUseSlot,
      reserveSlot, confirmSlot, releaseSlot, budgetHTML,
      addLogEntry, updateLogEntry, findLogEntry, undoAction, SLOT_DEFS
    };

    // ✅ game.rpg.actionConfirm : API messages de confirmation
    game.rpg.actionConfirm = { buildPendingMessage: (await import("./rules/action-confirm.js")).buildPendingMessage, postConfirmedMessage };

    // ✅ game.rpg.forge : API de craft (déclaration + résolution MJ)
    game.rpg.forge = { checkIngredients, computeForgeChance, declareCraft, resolveCraft, getInventoryQty };

    // ✅ game.rpg.turnEffects : API mécaniques de tour (debug / macro)
    game.rpg.turnEffects = { onTurnStartForActor };

    // ✅ game.rpg.effectLibrary : catalogue d'effets nommés (brûlure, poison...)
    game.rpg.effectLibrary = EffectLibrary;
    applyCustomStates();   // les réglages de monde sont sûrs d'être lisibles ici
    game.rpg.generator = { open: openGenerator, generate, create: createResults };
    game.rpg.customStates = { open: openCustomStates, list: customStates, save: saveCustomState };

    // ✅ game.rpg.resistances : calcul résistance équipement/buffs
    game.rpg.resistances = Resistances;

    // ✅ game.rpg.wounds : catalogue de blessures localisées permanentes
    game.rpg.wounds = WoundLibrary;

    // ✅ game.rpg.weather : météo courante, influence la magie élémentaire
    game.rpg.weather = WeatherLibrary;

    // ✅ game.rpg.reputation : réputation région/vendeur + tendance marché
    game.rpg.reputation = Reputation;

    // ✅ game.rpg.tactical : positions tactiques (couverture, flanc, angle mort)
    game.rpg.tactical = TacticalLibrary;

    // ✅ game.rpg.questGroup : synchronisation des quêtes partagées
    game.rpg.questGroup = QuestGroup;

    // ✅ game.rpg.itemLink : synchronisation opt-in armes/armures/sorts/
    // consommables/recettes/loot déjà distribués (contrepartie de questGroup)
    game.rpg.itemLink = ItemLink;

    // ✅ game.rpg.inventory : ajout d'objet à un acteur AVEC empilement des
    // Objets (loot) déjà possédés. Exposé ici parce que les macros ne sont
    // pas des modules ES et ne peuvent pas importer rules/inventory.js
    // (cf. macro/item-distribute.js).
    game.rpg.inventory = Inventory;

    // ✅ game.rpg.ammo : munitions d'une arme de tir/jet. Exposé pour le menu
    // de combat (macro/menu.js), qui doit annoncer « plus de flèches » AVANT
    // le clic — declareAttack refuserait après, mais un bouton actif qui
    // répond non se lit comme un bug.
    game.rpg.ammo = {
      ...Ammo,
      // Alias court, aligné sur game.rpg.weaponRange.check.
      check: Ammo.checkAmmo,
      stock: Ammo.ammoStock,
      pick: Ammo.pickAmmo
    };

    // ✅ game.rpg.actorRoles : qui est un PJ, qui est un PNJ (les deux sont
    // des acteurs `character`). Même critère que la « carte PNJ » des
    // fiches, réutilisé par les macros de distribution pour séparer les
    // deux catégories dans leurs listes de cibles.
    game.rpg.actorRoles = ActorRoles;

    // ✅ game.rpg.loadout : les deux emplacements (Talent, Passif). Exposé
    // parce que macro/menu.js n'est pas un module ES et ne peut pas importer
    // rules/loadout.js — sans ce pont, la bascule d'un passif dans le menu
    // de combat écrirait à côté de l'emplacement et casserait l'exclusivité.
    game.rpg.loadout = Loadout;

    // ✅ game.rpg.itemValue : pesée d'un objet (théoriecraft MJ). Exposé pour
    // qu'une macro puisse balayer un compendium entier et sortir un
    // classement — la fiche ne montre qu'un objet à la fois, ce qui ne dit
    // pas si le palier 3 est cohérent d'une pièce à l'autre.
    game.rpg.itemValue = ItemValue;

    // ✅ game.rpg.combatState : K.O., fuite, fin de combat
    game.rpg.combatState = { syncDefeatedFlag, checkCombatEndCondition, markFled, isFled, isOutOfFight, findCombatantFor };

    // ✅ game.rpg.agonie : jet de Volonté obligatoire à l'agonie (≤15% PV)
    game.rpg.agonie = { hasRolledAgonieCheck, declareAgonieCheck };

    // ✅ game.rpg.skills : XP/niveau de compétences (source unique)
    game.rpg.skills = Skills;

    // ✅ game.rpg.skillCheck : jet de compétence générique (Discrétion, Crochetage...)
    game.rpg.skillCheck = { declareSkillCheck, DIFFICULTY_TIERS };

    // ✅ game.rpg.stateBuilder : construction d'état personnalisé (MJ)
    game.rpg.stateBuilder = StateBuilder;

    // ✅ game.rpg.journal : journal de campagne automatique (accessible aux macros)
    game.rpg.journal = { appendToCampaignJournal, arcPageName };

    // ✅ Auto-installation des macros système (GM uniquement)
    // ── Mise à jour des macros système ────────────────────────────────
    // Le commentaire ci-dessus disait déjà "GM uniquement" mais rien ne le
    // vérifiait : ce bloc tournait sur CHAQUE client connecté (joueurs
    // compris) à chaque `ready`, et pire, sur chaque onglet/session GM
    // ouvert en parallèle. Deux clients qui passent la boucle de création en
    // même temps peuvent tous les deux conclure "n'existe pas encore" avant
    // que l'un des deux ait fini de le créer → doublon créé par une course,
    // pas par un bug de logique — c'est très probablement comme les anciens
    // doublons de "Terrain (MJ)" sont nés. Même souci pour le nettoyage :
    // le garde-fou `m.sheet?.rendered` (voir plus bas) n'est visible que
    // dans SON PROPRE client — un second onglet du même GM (ou un autre GM)
    // ne voit pas qu'une fiche est ouverte ailleurs, la supprime quand même,
    // et le "Enregistrer" de la fiche restée ouverte plante ensuite avec
    // "You must provide an _id for every object in the update data Array"
    // (le document a disparu sous elle entre l'ouverture et la sauvegarde).
    // `activeGM` élit un seul GM connecté pour exécuter ce genre de tâche
    // "une seule fois" — ça ne protège pas encore le cas de deux onglets du
    // MÊME GM (activeGM ne distingue pas les onglets d'un même utilisateur),
    // mais ça élimine déjà la course entre plusieurs GMs et l'exécution
    // inutile (et à risque de permissions) côté joueurs.
    if (game.user.isGM && game.user === game.users.activeGM) try {
      const MACRO_DEFS = [
        ["Menu Combat",                        "menu.js",               "icons/svg/sword.svg",           "all"],
        ["Lancer un Sort",                     "cast-spell.js",         "icons/svg/lightning.svg",       "all"],
        ["Jet de Compétence",                  "skill-check-macro.js",  "systems/rpg/assets/icons/dice.svg","all"],
        ["Retirer un État (jet)",              "remove-state-macro.js", "icons/svg/cancel.svg",          "all"],
        ["Forge",                              "forge.js",              "systems/rpg/assets/icons/anvil.svg","all"],
        ["Cibler la Zone",                     "target-zone.js",        "icons/svg/target.svg",          "all"],
        ["🎮 Tableau de bord MJ",               "dashboard-mj.js",       "icons/svg/clockwork.svg",       "gm"],
        ["📋 Aide-mémoire MJ",                  "aide-memoire-mj.js",    "icons/svg/book.svg",            "gm"],
        ["Appliquer un Effet (MJ)",            "apply-effect.js",       "icons/svg/lightning.svg",       "gm"],
        ["Créer un État (MJ)",                 "state-builder-macro.js","icons/svg/aura.svg",            "gm"],
        ["Survie : Repos / Blessures (MJ)",    "survival-tools.js",     "icons/svg/blood.svg",           "gm"],
        ["Réputation & Marché Régional (MJ)",  "reputation-tools.js",   "icons/svg/eye.svg",             "gm"],
        ["Compétences (MJ)",                   "skills-tools.js",       "icons/svg/book.svg",            "gm"],
        ["Distribuer un Objet (MJ)",           "item-distribute.js",    "icons/svg/item-bag.svg",        "gm"],
        ["Distribuer une Recette (MJ)",        "recipe-distribute.js",  "systems/rpg/assets/icons/anvil.svg","gm"],
        ["Gérer l'Or (MJ)",                    "gold.js",               "systems/rpg/assets/icons/coins.svg","gm"],
        ["🎲 Générateur (MJ)",                 "generator.js",          "systems/rpg/assets/icons/dice.svg", "gm"],
        ["📚 États personnalisés (MJ)",         "custom-states.js",      "icons/svg/aura.svg",            "gm"],
        ["Auras (mètres)",                     "aura.js",               "icons/svg/aura.svg",            "gm"],
        ["Forcer Effets de Tour (MJ)",         "force-turn.js",         "icons/svg/regen.svg",           "gm"],
        ["Déverrouiller les Compendiums (MJ)", "unlock-compendiums.js", "icons/svg/book.svg",            "gm"],
        ["Dossiers Compendium (MJ)",           "compendium-folders.js", "icons/svg/book.svg",            "gm"],
        ["Config Token Joueurs (MJ)",          "setup-player-tokens.js","icons/svg/eye.svg",             "gm"],
        ["Configurer une Zone (MJ)",           "zone-configure.js",     "icons/svg/trap.svg",            "gm"],
        ["Basculer les Repères de Carte (MJ)", "toggle-map-markers.js", "icons/svg/eye.svg",             "gm"],
        ["Repères de Carte : Configurer (MJ)", "map-markers-manager.js","icons/svg/book.svg",            "gm"],
      ];
      const getFolder = async (name) => {
        let f = game.folders.find(x => x.type === "Macro" && x.name === name);
        if (!f) f = await Folder.create({ name, type: "Macro", color: "#4a3f6b" });
        return f;
      };
      const folderAll = await getFolder("Macros système");
      const folderGM  = await getFolder("Macros système (MJ)");
      let created = 0, updated = 0;
      for (const [name, file, img, scope] of MACRO_DEFS) {
        const folder = scope === "gm" ? folderGM : folderAll;
        let cmd;
        try {
          const r = await fetch(`systems/rpg/module/macro/${file}?t=${Date.now()}`);
          if (!r.ok) continue;
          cmd = await r.text();
        } catch { continue; }
        const existing = game.macros.filter(m =>
          m.name === name || m.name === `RPG — ${name}` || m.name === `JDR — ${name}`
        );
        if (existing.length > 1) for (const d of existing.slice(1)) await d.delete().catch(()=>{});
        try {
          if (existing[0]) {
            await existing[0].update({ name, command: cmd, img, folder: folder.id,
              flags: { rpg: { systemMacro: true, version: "2.1.2" } } });
            updated++;
          } else {
            await Macro.create({ name, type: "script", command: cmd, img, folder: folder.id,
              flags: { rpg: { systemMacro: true, version: "2.1.2" } } });
            created++;
          }
        } catch (e) {
          // Une macro qui échoue ici (permission, document verrouillé, etc.)
          // ne doit pas empêcher les suivantes d'être traitées : avant ce
          // try/catch, une exception ici sortait de la boucle for entière et
          // toutes les entrées de MACRO_DEFS situées APRÈS celle en échec
          // n'étaient plus jamais créées — silencieusement, à chaque
          // rechargement, pour toujours (reporté par un MJ dont le dossier
          // "Macros système (MJ)" ne contenait plus AUCUNE des ~19 macros MJ
          // ajoutées depuis, alors que les 5 macros "all" qui précèdent la
          // première macro MJ dans la liste étaient bien présentes).
          console.error(`[RPG] Macro "${name}" (${file}) : échec de création/mise à jour`, e);
        }
      }
      console.log(`[RPG] Macros : ${created} créée(s), ${updated} mise(s) à jour.`);

      // ── Nettoyage des macros orphelines ──────────────────────────────────
      // Un nom retiré de MACRO_DEFS (renommage, macro abandonnée — ex. l'ancienne
      // "Terrain (MJ)") n'est plus jamais revisité par la boucle ci-dessus, qui ne
      // connaît que les entrées ACTUELLES : le(s) exemplaire(s) qu'il avait pu
      // laisser derrière lui dans le monde ne sont donc jamais supprimés, juste
      // parce que le code qui les créait a changé de nom ou disparu — reporté
      // directement par un MJ avec deux "Terrain (MJ)" identiques dans son
      // dossier. On ne touche qu'à ce qu'on a nous-mêmes posé (flag
      // rpg.systemMacro — jamais une macro du MJ) dans nos deux dossiers, et on
      // supprime tout nom qui ne correspond plus à une entrée courante — pas
      // seulement les doublons d'un nom encore valide, déjà gérés ligne par
      // ligne ci-dessus.
      const wantedNames = new Set(MACRO_DEFS.map(([n]) => n));
      const ourFolderIds = new Set([folderAll.id, folderGM.id]);
      let orphaned = 0;
      for (const m of game.macros) {
        if (!ourFolderIds.has(m.folder?.id)) continue;
        if (!m.getFlag("rpg", "systemMacro")) continue;
        if (wantedNames.has(m.name)) continue;
        // Ne supprime jamais un document dont la fiche est OUVERTE à l'instant :
        // un MJ en train d'éditer/regarder cette macro précise verrait son
        // formulaire pointer vers un document qui vient de disparaître sous
        // lui — Foundry n'a alors plus d'`_id` valide à envoyer et le
        // "Enregistrer" natif plante avec une erreur qui n'a plus aucun
        // rapport visible avec ce nettoyage (`You must provide an _id for
        // every object in the update data Array`). On se contente de
        // repousser sa suppression au prochain rechargement, une fois la
        // fiche refermée.
        if (m.sheet?.rendered) continue;
        await m.delete().catch(() => {});
        orphaned++;
      }
      if (orphaned) console.log(`[RPG] Macros : ${orphaned} orpheline(s) supprimée(s).`);
    } catch(e) { console.error("[RPG] Erreur macros :", e); }
    // ✅ Boutons MJ dans les messages chat (sorts + attaques)
    Hooks.on("renderChatMessageHTML", (message, html) => {
      // Retire d'abord ce que le spectateur n'a pas le droit de lire
      // (verdicts en attente de validation MJ, PV des ennemis).
      try { applyChatVisibility(html); } catch (e) { }
      try { RPG_SPELLS.bindSpellChatButtons(html, message); } catch (e) { }
      try { bindZoneRemoveButtons(html); } catch (e) { }
      try { bindAttackChatButtons(html, message); } catch (e) { }
      try { bindActionChatButtons(html, message); } catch (e) { }
      try { bindForgeChatButtons(html, message); } catch (e) { }
      try { bindSwapChatButtons(html, message); } catch (e) { }
      try { bindRemoveStateChatButtons(html, message); } catch (e) { }
      try { bindAgonieChatButtons(html, message); } catch (e) { }
      // ── Nouveau : bouton "Lancer le dé" (jet de compétence initié par MJ) ──
      {
        const _root = html instanceof HTMLElement ? html : html?.[0];
        _root?.querySelectorAll(".rpg-skillcheck-roll-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault(); btn.disabled = true;
            try {
              const actorId = btn.dataset.actorId, skillLabel = btn.dataset.skillLabel;
              const tn = Number(btn.dataset.tn)||11, secret = btn.dataset.secret==="true";
              const actor = game.actors.get(actorId);
              if (!actor) throw new Error("Acteur introuvable");
              const roll = await (new Roll("1d20")).evaluate();
              await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }),
                flavor: `🎲 ${actor.name} — ${skillLabel}${secret ? " 🔒" : ""}` });
              const success = roll.total >= tn;
              await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
                content: `<div style="font-size:13px"><b>${actor.name}</b> — <b>${skillLabel}</b><br>
                  Jet : <b>${roll.total}</b> vs TN <b>${tn}+</b>
                  ${success ? `<span style="color:#1d9e75;font-weight:700"> — ✅ Passe</span>` : `<span style="color:#c0392b;font-weight:700"> — ❌ Sous le TN</span>`}
                  <div style="display:flex;gap:8px;margin-top:8px">
                    <button type="button" class="rpg-skillcheck-resolve" data-result="fail" data-actor-id="${actorId}" data-skill-key="${btn.dataset.skillKey}" style="flex:1;padding:4px;cursor:pointer;border-radius:5px">❌ Échec</button>
                    <button type="button" class="rpg-skillcheck-resolve" data-result="success" data-actor-id="${actorId}" data-skill-key="${btn.dataset.skillKey}" style="flex:1;padding:4px;cursor:pointer;border-radius:5px;${success?"background:rgba(29,158,117,0.2)":""}">✅ Réussite</button>
                  </div></div>`,
                whisper: game.users.filter(u=>u.isGM).map(u=>u.id) });
              btn.textContent = "Lancé !";
            } catch(e){ console.error("[RPG] skillcheck roll:",e); btn.disabled=false; }
          });
        });
        _root?.querySelectorAll(".rpg-skillcheck-resolve:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          if (!game.user.isGM) { btn.style.display="none"; return; }
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            const allBtns = btn.closest("div")?.querySelectorAll("button");
            allBtns?.forEach(b => b.disabled=true);
            const actorId=btn.dataset.actorId, skillKey=btn.dataset.skillKey, success=btn.dataset.result==="success";
            const actor = game.actors.get(actorId);
            if (actor && skillKey) { const {addXpToSkill}=await import("./rules/skills.js"); await addXpToSkill(actor,skillKey,success?10:3); }
            await ChatMessage.create({ content: `${success?"✅":"❌"} <b>${actor?.name??"?"}</b> — ${success?"Réussite":"Échec"}` });
          });
        });
      }
      // ── Détection de piège/zone cachée : jet de Perception (declareZonePerceptionCheck) ──
      {
        const _root = html instanceof HTMLElement ? html : html?.[0];
        _root?.querySelectorAll(".rpg-zonecheck-roll-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault(); btn.disabled = true;
            try {
              const { actorId, tn, regionId, behaviorId, sceneId } = btn.dataset;
              const actor = game.actors.get(actorId);
              if (!actor) throw new Error("Acteur introuvable");
              const roll = await (new Roll("1d20")).evaluate();
              await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }),
                flavor: `🔍 ${actor.name} — Perception` });
              const success = roll.total >= Number(tn || 11);
              await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
                content: `<div style="font-size:13px"><b>${actor.name}</b> — Perception<br>
                  Jet : <b>${roll.total}</b> vs TN <b>${tn}+</b>
                  ${success ? `<span style="color:#1d9e75;font-weight:700"> — ✅ Passe</span>` : `<span style="color:#c0392b;font-weight:700"> — ❌ Sous le TN</span>`}
                  <div style="display:flex;gap:8px;margin-top:8px">
                    <button type="button" class="rpg-zonecheck-resolve" data-result="fail" data-actor-id="${actorId}" style="flex:1;padding:4px;cursor:pointer;border-radius:5px">❌ Échec</button>
                    <button type="button" class="rpg-zonecheck-resolve" data-result="success" data-actor-id="${actorId}" data-region-id="${regionId}" data-behavior-id="${behaviorId}" data-scene-id="${sceneId}" style="flex:1;padding:4px;cursor:pointer;border-radius:5px;${success?"background:rgba(29,158,117,0.2)":""}">✅ Réussite</button>
                  </div></div>`,
                whisper: game.users.filter(u=>u.isGM).map(u=>u.id) });
              btn.textContent = "Lancé !";
            } catch(e){ console.error("[RPG] zonecheck roll:",e); btn.disabled=false; }
          });
        });
        _root?.querySelectorAll(".rpg-zonecheck-resolve:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          if (!game.user.isGM) { btn.style.display="none"; return; }
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            const allBtns = btn.closest("div")?.querySelectorAll("button");
            allBtns?.forEach(b => b.disabled=true);
            const { actorId, result, regionId, behaviorId, sceneId } = btn.dataset;
            const actor = game.actors.get(actorId);
            const success = result === "success";
            if (!success || !actor) {
              await ChatMessage.create({ content: `${success?"✅":"❌"} <b>${actor?.name??"?"}</b> — ${success?"Réussite":"Échec"} (Perception)` });
              return;
            }
            const scene = game.scenes.get(sceneId) ?? canvas?.scene;
            const region = scene?.regions?.get(regionId);
            const behavior = region?.behaviors?.get(behaviorId);
            if (region && behavior) {
              await revealZoneToActor(region, behavior, actor);
            } else {
              await ChatMessage.create({ content: `✅ <b>${actor.name}</b> — Réussite (Perception), mais la zone visée n'existe plus.` });
            }
          });
        });
      }
      // ── Désamorçage de piège : jet de Crochetage (declareZoneDisarmCheck) ──
      {
        const _root = html instanceof HTMLElement ? html : html?.[0];
        _root?.querySelectorAll(".rpg-zonedisarm-roll-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault(); btn.disabled = true;
            try {
              const { actorId, tn, regionId, behaviorId, sceneId } = btn.dataset;
              const actor = game.actors.get(actorId);
              if (!actor) throw new Error("Acteur introuvable");
              const roll = await (new Roll("1d20")).evaluate();
              await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }),
                flavor: `🛠️ ${actor.name} — Crochetage (désamorçage)` });
              const success = roll.total >= Number(tn || 11);
              await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
                content: `<div style="font-size:13px"><b>${actor.name}</b> — Crochetage (désamorçage)<br>
                  Jet : <b>${roll.total}</b> vs TN <b>${tn}+</b>
                  ${success ? `<span style="color:#1d9e75;font-weight:700"> — ✅ Passe</span>` : `<span style="color:#c0392b;font-weight:700"> — ❌ Sous le TN</span>`}
                  <div style="display:flex;gap:8px;margin-top:8px">
                    <button type="button" class="rpg-zonedisarm-resolve" data-result="fail" data-actor-id="${actorId}" style="flex:1;padding:4px;cursor:pointer;border-radius:5px">❌ Échec</button>
                    <button type="button" class="rpg-zonedisarm-resolve" data-result="success" data-actor-id="${actorId}" data-region-id="${regionId}" data-behavior-id="${behaviorId}" data-scene-id="${sceneId}" style="flex:1;padding:4px;cursor:pointer;border-radius:5px;${success?"background:rgba(29,158,117,0.2)":""}">✅ Réussite</button>
                  </div></div>`,
                whisper: game.users.filter(u=>u.isGM).map(u=>u.id) });
              btn.textContent = "Lancé !";
            } catch(e){ console.error("[RPG] zonedisarm roll:",e); btn.disabled=false; }
          });
        });
        _root?.querySelectorAll(".rpg-zonedisarm-resolve:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          if (!game.user.isGM) { btn.style.display="none"; return; }
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            const allBtns = btn.closest("div")?.querySelectorAll("button");
            allBtns?.forEach(b => b.disabled=true);
            const { actorId, result, regionId, behaviorId, sceneId } = btn.dataset;
            const actor = game.actors.get(actorId);
            const success = result === "success";
            if (!success || !actor) {
              await ChatMessage.create({ content: `${success?"✅":"❌"} <b>${actor?.name??"?"}</b> — ${success?"Réussite":"Échec"} (Crochetage)` });
              return;
            }
            const scene = game.scenes.get(sceneId) ?? canvas?.scene;
            const region = scene?.regions?.get(regionId);
            const behavior = region?.behaviors?.get(behaviorId);
            if (region && behavior) {
              await disarmZone(region, behavior, actor);
            } else {
              await ChatMessage.create({ content: `✅ <b>${actor.name}</b> — Réussite (Crochetage), mais la zone visée n'existe plus.` });
            }
          });
        });
      }
      try {
        // Bouton "Lancer le d20" dans le message de sort
        const root = html instanceof HTMLElement ? html : html?.[0];
        // ─── Étape 2 : Joueur lance les dés ───────────────────────────
        root?.querySelectorAll(".rpg-dmg-roll-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            if (btn.disabled) return;
            btn.disabled = true;
            btn.textContent = "Calcul...";
            try {
              const raw = JSON.parse(decodeURIComponent(btn.dataset.spellDmg ?? btn.dataset.dmgBlocks ?? "{}"));
              const actorId = raw.actorId ?? btn.dataset.actorId;
              // Par UUID d'abord (token non lié d'un monstre : même id que son
              // prototype) — voir resolveDeclaredActor dans attack-declare.js.
              const casterDoc0 = raw.casterUuid ? await fromUuid(raw.casterUuid).catch(() => null) : null;
              const caster  = casterDoc0?.actor ?? casterDoc0 ?? game.actors.get(actorId);
              const targets = raw.targets ?? [];

              // ── Un seul jet de dés pour TOUTES les cibles ──────────────
              // Les dés appartiennent au sort : une boule de feu ne se relance
              // pas cible par cible. On lance chaque ligne de dégâts une fois
              // ici, et seule la mitigation (armure/%/résistance élémentaire,
              // propre à chacune) fera diverger ce qui est réellement encaissé.
              // `raw.blocks` est le format courant ; les messages postés avant
              // ce changement n'ont que `tData.blocks` (mitigation déjà fondue
              // dedans, un jet par cible) et restent résolus à l'ancienne.
              const sharedBlocks = Array.isArray(raw.blocks) ? raw.blocks : null;
              // Bonus en % accordé par un état du lanceur (attack-bonus.js) :
              // il porte sur le brut des lignes DU SORT, jamais sur les lignes
              // de bonus elles-mêmes — sinon un bonus se paierait deux fois.
              // Il ne peut être appliqué qu'ici : au moment où le message a
              // été posté, les dés n'étaient pas encore lancés.
              const bonusPct = Number(raw.bonusPct) || 0;
              const sharedRaw = [];
              if (sharedBlocks) {
                for (const b of sharedBlocks) {
                  let amount = Number(b.flat) || 0;
                  if (b.dice) {
                    const roll = await (new Roll(b.dice)).evaluate();
                    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }),
                      flavor: `🎲 ${b.label ?? "Dégâts"} — ${b.dice}`
                            + (targets.length > 1 ? ` <span style="opacity:.7">(jet commun à ${targets.length} cibles)</span>` : "") });
                    amount += roll.total;
                  }
                  if (bonusPct && !b.isBonus) amount += Math.floor(amount * bonusPct / 100);
                  sharedRaw.push(amount);
                }
              }

              /**
               * Mitigation d'une ligne pour une cible : armure/résistance fixe
               * puis %, plancher à 1 ; ensuite seulement la résistance
               * élémentaire (négative = vulnérabilité), sans replancher à 1 —
               * une immunité doit pouvoir ramener à 0.
               */
              const mitigate = (rawAmount, m) => {
                const fixe = Number(m?.fixe) || 0;
                const pct  = Number(m?.pct)  || 0;
                const afterFixe  = Math.max(0, rawAmount - fixe);
                const afterArmor = Math.max(1, Math.ceil(afterFixe * (1 - pct / 100)));
                const elemPct = Math.max(-100, Math.min(100, Number(m?.elemPct) || 0));
                const finalDmg = elemPct
                  ? Math.max(0, Math.ceil(afterArmor * (1 - elemPct / 100)))
                  : afterArmor;
                return { finalDmg, elemPct };
              };

              for (const tData of targets) {
                // ✅ Pour les tokens non-liés, utiliser le tokenUuid pour l'acteur synthétique
                const target = tData.tokenUuid
                  ? (await fromUuid(tData.tokenUuid))?.actor ?? game.actors.get(tData.id)
                  : game.actors.get(tData.id);
                let totalFinal = 0;
                let siphonTotal = 0;
                const resultLines = [];

                // Format courant : lignes partagées + mitigation par cible.
                // Format hérité : tout est déjà dans tData.blocks.
                const lines = sharedBlocks
                  ? sharedBlocks.map((b, i) => ({ b, mit: (tData.mit ?? [])[i], rawAmount: sharedRaw[i] }))
                  : (tData.blocks ?? []).map(b => ({ b, mit: b, rawAmount: null }));

                for (const { b, mit, rawAmount } of lines) {
                  let rawTotal = rawAmount;
                  if (rawTotal === null) {
                    // Hérité : le jet appartient à cette cible seule.
                    rawTotal = Number(b.flat) || 0;
                    if (b.dice) {
                      const roll = await (new Roll(b.dice)).evaluate();
                      await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }),
                        flavor: `🎲 ${b.label ?? "Dégâts"} — ${b.dice}` });
                      rawTotal += roll.total;
                    }
                  }
                  const { finalDmg, elemPct } = mitigate(rawTotal, mit);
                  totalFinal += finalDmg;
                  // Vol de vie : calculé sur les dégâts réellement encaissés,
                  // pas sur le jet brut — voler la vie d'un coup absorbé par
                  // l'armure n'aurait pas de sens.
                  const sPct = Math.max(0, Math.min(100, Number(b.siphon) || 0));
                  if (sPct > 0) siphonTotal += Math.floor(finalDmg * sPct / 100);
                  const elemPart = elemPct
                    ? ` <span style="opacity:.75;font-size:11px">(${mit?.elemLabel ?? "élément"} ${elemPct > 0 ? "−" : "+"}${Math.abs(elemPct)}%)</span>`
                    : "";
                  resultLines.push(`${b.label}: brut <b>${rawTotal}</b> → <b style="color:#c0392b">${finalDmg}</b>${elemPart}`);
                }

                const pvCur = tData.pvCur ?? Number(target?.system?.ressources?.pv?.valeur ?? 0);
                const pvMax = tData.pvMax ?? Number(target?.system?.ressources?.pv?.max ?? 0);
                const pvNew = Math.max(0, pvCur - totalFinal);

                // Encode les données pour la confirmation MJ
                // Vol de vie : on prépare le soin du lanceur pour qu'il soit
                // appliqué dans la MÊME validation que les dégâts.
                let siphon = null;
                if (siphonTotal > 0) {
                  const casterDoc = raw.casterUuid
                    ? (await fromUuid(raw.casterUuid).catch(() => null)) : null;
                  const casterActor = casterDoc?.actor ?? casterDoc ?? caster;
                  if (casterActor) {
                    const cCur = Number(casterActor.system?.ressources?.pv?.valeur ?? 0) || 0;
                    const cMax = Number(casterActor.system?.ressources?.pv?.max ?? 0) || 0;
                    siphon = {
                      uuid: raw.casterUuid ?? null,
                      actorId: casterActor.id,
                      name: raw.casterName ?? casterActor.name,
                      amount: siphonTotal,
                      pvCur: cCur, pvMax: cMax,
                      pvNew: cMax > 0 ? Math.min(cMax, cCur + siphonTotal) : cCur + siphonTotal
                    };
                  }
                }

                const confirmData = encodeURIComponent(JSON.stringify({
                  actorId, targetId: tData.id, tokenUuid: tData.tokenUuid ?? null, pvNew, totalFinal,
                  pvCur, pvMax, targetName: tData.name ?? target?.name ?? "?", siphon
                }));

                await ChatMessage.create({
                  speaker: ChatMessage.getSpeaker({ actor: caster }),
                  content: `
                    <div style="font-size:13px">
                      💥 Dégâts sur <b>${tData.name ?? target?.name}</b><br>
                      ${resultLines.join("<br>")}
                      <b>Total : <span style="color:#c0392b">${totalFinal}</span> dégâts</b>
                      ${hpSecret(target, `<br>${tData.name ?? target?.name} : ${pvCur} → <b>${pvNew}</b>/${pvMax} PV`)}
                      ${siphon ? `<br>🩸 Vol de vie : <b style="color:#1d9e75">+${siphon.amount}</b> PV pour ${siphon.name}` : ""}
                      <div class="rpg-dmg-confirm-gm" style="margin-top:8px;display:flex;gap:8px">
                        <button type="button" class="rpg-dmg-confirm-btn" data-confirm="1"
                          data-spell-confirm="${confirmData}"
                          style="flex:1;padding:4px;cursor:pointer;background:#1d9e75;color:#fff;border:none;border-radius:5px;font-weight:600">
                          ✅ Appliquer
                        </button>
                        <button type="button" class="rpg-dmg-confirm-btn" data-confirm="0"
                          data-spell-confirm="${confirmData}"
                          style="flex:1;padding:4px;cursor:pointer;background:#c0392b;color:#fff;border:none;border-radius:5px">
                          ❌ Annuler
                        </button>
                      </div>
                    </div>`
                });
              }
            } catch(e) {
              console.error("[RPG] Erreur lancer dégâts :", e);
              btn.disabled = false;
              btn.textContent = "🎲 Lancer les dégâts";
            }
          });
        });

        // ─── Récupération : le joueur lance, le MJ applique ───────────
        // Miroir du flux « dégâts » pour les sorts qui rendent des PV, du
        // mana ou de la fatigue (ex. Repos). Aucune mitigation ici.
        root?.querySelectorAll(".rpg-heal-roll-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            if (btn.disabled) return;
            btn.disabled = true;
            btn.textContent = "Calcul...";
            try {
              const raw = JSON.parse(decodeURIComponent(btn.dataset.spellHeal ?? "{}"));
              const casterDoc0 = raw.casterUuid ? await fromUuid(raw.casterUuid).catch(() => null) : null;
              const caster = casterDoc0?.actor ?? casterDoc0 ?? game.actors.get(raw.actorId);

              for (const entry of (raw.entries ?? [])) {
                const benef = entry.tokenUuid
                  ? (await fromUuid(entry.tokenUuid))?.actor ?? game.actors.get(entry.actorId)
                  : game.actors.get(entry.actorId);
                if (!benef) continue;

                const lines = [];
                const totals = {};   // ressource → montant rendu

                for (const b of (entry.blocks ?? [])) {
                  let amount = Number(b.flat) || 0;
                  if (b.dice) {
                    const roll = await (new Roll(b.dice)).evaluate();
                    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }),
                      flavor: `🎲 ${b.label ?? "Récupération"} — ${b.dice}` });
                    amount += roll.total;
                  }
                  amount = Math.max(0, amount);
                  totals[b.resource] = (totals[b.resource] ?? 0) + amount;
                  const sign = b.resource === "fatigue" ? "-" : "+";
                  lines.push(`${b.label} : <b style="color:#1d9e75">${sign}${amount}</b>`);
                }

                // La fatigue est un malus : « en rendre » revient à la faire
                // baisser. PV et mana montent, plafonnés à leur maximum.
                const RES_META = {
                  pv:      { icon: "❤️", path: "system.ressources.pv.valeur",      label: "PV" },
                  mana:    { icon: "🔷", path: "system.ressources.mana.valeur",    label: "Mana" },
                  fatigue: { icon: "😴", path: "system.ressources.fatigue.valeur", label: "Fatigue" }
                };
                const applied = [];
                for (const [resource, amount] of Object.entries(totals)) {
                  const meta = RES_META[resource];
                  if (!meta || amount <= 0) continue;
                  const pool = benef.system?.ressources?.[resource] ?? {};
                  const cur = Number(pool.valeur ?? 0) || 0;
                  const max = Number(pool.max ?? 0) || 0;
                  const next = resource === "fatigue"
                    ? Math.max(0, cur - amount)
                    : (max > 0 ? Math.min(max, cur + amount) : cur + amount);
                  applied.push({ resource, path: meta.path, icon: meta.icon,
                                 label: meta.label, amount, cur, next, max });
                }
                if (!applied.length) continue;

                const confirmData = encodeURIComponent(JSON.stringify({
                  actorId: entry.actorId, tokenUuid: entry.tokenUuid ?? null,
                  name: entry.name, applied
                }));

                const detail = applied.map(a =>
                  `${a.icon} <b>${a.label}</b> ${a.resource === "fatigue" ? "-" : "+"}${a.amount}`
                  + hpSecret(benef, ` <span style="opacity:.75">(${a.cur} → <b>${a.next}</b>${a.max ? `/${a.max}` : ""})</span>`)
                ).join("<br>");

                await ChatMessage.create({
                  speaker: ChatMessage.getSpeaker({ actor: caster }),
                  content: `
                    <div style="font-size:13px">
                      💚 Récupération de <b>${entry.name}</b><br>
                      ${lines.join("<br>")}
                      <div style="margin-top:4px">${detail}</div>
                      <div class="rpg-heal-confirm-gm" style="margin-top:8px;display:flex;gap:8px">
                        <button type="button" class="rpg-heal-confirm-btn" data-confirm="1"
                          data-heal-confirm="${confirmData}"
                          style="flex:1;padding:4px;cursor:pointer;background:#1d9e75;color:#fff;border:none;border-radius:5px;font-weight:600">
                          ✅ Appliquer
                        </button>
                        <button type="button" class="rpg-heal-confirm-btn" data-confirm="0"
                          data-heal-confirm="${confirmData}"
                          style="flex:1;padding:4px;cursor:pointer;background:#c0392b;color:#fff;border:none;border-radius:5px">
                          ❌ Annuler
                        </button>
                      </div>
                    </div>`
                });
              }
            } catch(e) {
              console.error("[RPG] Erreur lancer récupération :", e);
              btn.disabled = false;
              btn.textContent = "🎲 Lancer la récupération";
            }
          });
        });

        root?.querySelectorAll(".rpg-heal-confirm-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          if (!game.user.isGM) { btn.style.display = "none"; return; }
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            if (btn.disabled) return;
            const allBtns = btn.closest(".rpg-heal-confirm-gm")?.querySelectorAll("button");
            allBtns?.forEach(b => b.disabled = true);
            try {
              const d = JSON.parse(decodeURIComponent(btn.dataset.healConfirm ?? "{}"));
              if (btn.dataset.confirm === "1") {
                const benef = d.tokenUuid
                  ? (await fromUuid(d.tokenUuid))?.actor ?? game.actors.get(d.actorId)
                  : game.actors.get(d.actorId);
                if (benef) {
                  const updates = {};
                  for (const a of (d.applied ?? [])) updates[a.path] = a.next;
                  await benef.update(updates);
                }
                const summary = (d.applied ?? []).map(a => `${a.icon} ${a.label} ${a.resource === "fatigue" ? "-" : "+"}${a.amount}`).join(", ");
                await ChatMessage.create({
                  content: `✅ <b>${d.name}</b> récupère : ${summary}.`
                });
              } else {
                await ChatMessage.create({ content: `❌ Récupération annulée par le MJ.` });
              }
              btn.closest(".message-content")?.querySelectorAll("button").forEach(b => b.style.display = "none");
            } catch(e) {
              console.error("[RPG] Erreur confirmation récupération :", e);
              allBtns?.forEach(b => b.disabled = false);
            }
          });
        });

        // ─── Étape 3 : MJ valide l'application des dégâts ─────────────
        root?.querySelectorAll(".rpg-dmg-confirm-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          if (!game.user.isGM) { btn.style.display = "none"; return; }
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            if (btn.disabled) return;
            const allBtns = btn.closest(".rpg-dmg-confirm-gm")?.querySelectorAll("button");
            allBtns?.forEach(b => b.disabled = true);
            try {
              const d = JSON.parse(decodeURIComponent(btn.dataset.spellConfirm ?? "{}"));
              if (btn.dataset.confirm === "1") {
                const target = d.tokenUuid
                  ? (await fromUuid(d.tokenUuid))?.actor ?? game.actors.get(d.targetId)
                  : game.actors.get(d.targetId);
                if (target) await target.update({ "system.ressources.pv.valeur": d.pvNew });

                // Vol de vie : soigne le lanceur dans la même validation.
                // Le montant est appliqué en DELTA sur les PV lus à l'instant,
                // jamais via le pvNew figé au jet : en multi-cible, chaque
                // cible produit son propre message de confirmation, tous
                // calculés depuis les MÊMES PV de départ (rien n'est écrit
                // entre-temps). Écrire une valeur absolue faisait que la
                // 2e validation écrasait la 1re — le lanceur récupérait le
                // plus gros drain au lieu de leur somme.
                let siphonLine = "";
                if (d.siphon?.amount > 0) {
                  const cDoc = d.siphon.uuid
                    ? (await fromUuid(d.siphon.uuid).catch(() => null)) : null;
                  const cActor = cDoc?.actor ?? cDoc ?? game.actors.get(d.siphon.actorId);
                  if (cActor) {
                    const cCur = Number(cActor.system?.ressources?.pv?.valeur ?? 0) || 0;
                    const cMax = Number(cActor.system?.ressources?.pv?.max ?? 0) || 0;
                    const cNew = cMax > 0
                      ? Math.min(cMax, cCur + d.siphon.amount)
                      : cCur + d.siphon.amount;
                    await cActor.update({ "system.ressources.pv.valeur": cNew });
                    siphonLine = `<br>🩸 <b>${d.siphon.name}</b> draine <b>${d.siphon.amount}</b> PV.`
                               + hpSecret(cActor, ` (${cCur} → <b>${cNew}</b>/${cMax})`);
                  }
                }

                await ChatMessage.create({
                  content: `✅ <b>${d.targetName}</b> subit <b>${d.totalFinal}</b> dégâts.`
                         + hpSecret(target, ` ${d.pvCur} PV → <b>${d.pvNew}</b>/${d.pvMax} PV`)
                         + siphonLine
                });
              } else {
                await ChatMessage.create({ content: `❌ Dégâts annulés par le MJ.` });
              }
              btn.closest(".message-content")?.querySelectorAll("button").forEach(b => b.style.display = "none");
            } catch(e) {
              console.error("[RPG] Erreur confirmation dégâts :", e);
              allBtns?.forEach(b => b.disabled = false);
            }
          });
        });

        root?.querySelectorAll(".rpg-roll-d20-btn:not([data-bound])").forEach(btn => {
          btn.dataset.bound = "1";
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            btn.disabled = true;
            try {
              // Le jet n'est possible qu'une fois la déclaration validée par
              // le MJ (phase "awaitingRoll") — rollSpellDie révèle ensuite les
              // boutons de verdict sur le message MJ lié.
              await RPG_SPELLS.rollSpellDie(message);
            } catch(e) {
              console.error("[RPG] Erreur lancer d20 sort :", e);
            } finally {
              btn.disabled = false;
            }
          });
        });
      } catch (e) { }
      try {
        // Résolution du jet de retrait d'état
        if (message?.flags?.rpg?.type === "removeStateDeclaration" && game.user.isGM) {
          const root = html instanceof HTMLElement ? html : html?.[0];
          if (root && !root.dataset.rpgRemoveBound) {
            root.dataset.rpgRemoveBound = "1";
            const buttons = root.querySelectorAll(".rpg-remove-resolve");
            root.querySelector(".rpg-remove-state-gm") && buttons.forEach(btn => {
              btn.addEventListener("click", async (ev) => {
                ev.preventDefault();
                if (!game.user.isGM) return;
                for (const b of buttons) b.disabled = true;
                try {
                  const { actorId, stateId } = message.flags.rpg;
                  const actor = game.actors.get(actorId);
                  const success = btn.dataset.result === "success";
                  await message.delete();
                  if (success && actor) {
                    const list = (actor.system?.etatsActifs ?? []).filter(s => s.id !== stateId);
                    await actor.update({ "system.etatsActifs": list });
                    const stateName = (actor.system?.etatsActifs ?? []).find(s => s.id === stateId)?.label ?? "état";
                    await ChatMessage.create({
                      content: `✅ <b>${actor?.name ?? "?"}</b> se défait de l'état.`
                    });
                  } else {
                    await ChatMessage.create({
                      content: `❌ <b>${actor?.name ?? "?"}</b> n'arrive pas à se défaire de l'état.`
                    });
                  }
                } catch (e) {
                  console.error("[RPG][RemoveState]", e);
                  for (const b of buttons) b.disabled = false;
                }
              });
            });
          }
        }
      } catch (e) { }
      try { bindOpportunityAttackButtons(html); } catch (e) { }
      try {
        const root = html instanceof HTMLElement ? html : html?.[0];
        // ⚠️ Un récap de fin de combat porte PLUSIEURS boutons de loot : un par
        // dépouille + le « Tout looter » global. `querySelector` n'en liait que
        // le premier, donc seul le premier monstre était lootable — les
        // suivants et le bouton global ne faisaient strictement rien.
        const lootBtns = Array.from(root?.querySelectorAll('[data-action="lootNow"]') ?? []);
        if (lootBtns.length && game.user.isGM) {
          // Les monstres sont désignés par UUID : deux tokens non liés du même
          // monstre partagent le MÊME id d'acteur (deux « Loup de keld »), donc
          // un suivi par id confondrait les deux dépouilles en une seule.
          // `data-monster-ids` reste lu en repli pour les messages d'avant.
          const refsOf = (btn) =>
            String(btn.dataset.monsterUuids ?? btn.dataset.monsterIds ?? "").split(",").filter(Boolean);

          const looted = new Set(message?.flags?.rpg?.lootedRefs ?? []);
          const refresh = () => {
            for (const b of lootBtns) {
              if (refsOf(b).some((r) => !looted.has(r))) continue;
              b.disabled = true;
              b.textContent = "Butin tiré";
            }
          };
          refresh();

          for (const btn of lootBtns) {
            if (btn.dataset.bound) continue;
            btn.dataset.bound = "1";
            btn.addEventListener("click", async (ev) => {
              ev.preventDefault();
              // Ne tire que les dépouilles pas encore ouvertes : « Tout looter »
              // après un loot individuel ne rejoue pas ce monstre-là.
              const refs = refsOf(btn).filter((r) => !looted.has(r));
              if (!refs.length) { refresh(); return; }
              for (const r of refs) looted.add(r);
              refresh();
              await lootMonsters(refs);
              // Mémorisé sur le message : sans ça, un simple F5 réactive les
              // boutons et la même dépouille peut être tirée deux fois.
              try { await message?.setFlag?.("rpg", "lootedRefs", [...looted]); }
              catch (e) { console.warn("[RPG][Loot] état de loot non mémorisé :", e); }
            });
          }
        }
      } catch (e) { }
      try {
        const root = html instanceof HTMLElement ? html : html?.[0];
        const cdBtn = root?.querySelector('[data-action="resetCooldowns"]');
        if (cdBtn && !cdBtn.dataset.bound && game.user.isGM) {
          cdBtn.dataset.bound = "1";
          cdBtn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            cdBtn.disabled = true;
            cdBtn.textContent = "CD réinitialisés";
            const ids = (cdBtn.dataset.actorIds ?? "").split(",").filter(Boolean);
            await resetSpellCooldowns(ids);
          });
        }
        // Munitions retrouvées après le combat : le MJ écrit le nombre, ligne
        // par ligne. Rien n'est rendu tout seul.
        for (const btn of Array.from(root?.querySelectorAll('[data-action="ammoRecover"]') ?? [])) {
          if (btn.dataset.bound || !game.user.isGM) continue;
          btn.dataset.bound = "1";
          btn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            const input = btn.parentElement?.querySelector(".rpg-ammo-back");
            const qty = Number(input?.value ?? 0) || 0;
            btn.disabled = true;
            const res = await Ammo.recoverAmmo({
              actorId: btn.dataset.actorId, actorUuid: btn.dataset.actorUuid || null,
              itemId: btn.dataset.itemId, qty
            });
            if (res?.ok) {
              btn.textContent = `+${res.added} rendus`;
              ui.notifications?.info?.(`${res.name} : ${res.actorName} en a maintenant ${res.total}.`);
            } else {
              btn.disabled = false;
              ui.notifications?.warn?.(res?.reason ?? "Impossible de rendre ces munitions.");
            }
          });
        }
        const restBtn = root?.querySelector('[data-action="restoreManaFatigue"]');
        if (restBtn && !restBtn.dataset.bound && game.user.isGM) {
          restBtn.dataset.bound = "1";
          restBtn.addEventListener("click", async (ev) => {
            ev.preventDefault();
            restBtn.disabled = true;
            restBtn.textContent = "Mana & fatigue restaurés";
            const ids = (restBtn.dataset.actorIds ?? "").split(",").filter(Boolean);
            await restoreManaFatigue(ids);
          });
        }
      } catch (e) { }
      try {
        if (message?.flags?.rpg?.combatEndPrompt && game.user.isGM) {
          const root = html instanceof HTMLElement ? html : html?.[0];
          const btn = root?.querySelector('[data-action="endCombatNow"]');
          if (btn && !btn.dataset.bound) {
            btn.dataset.bound = "1";
            btn.addEventListener("click", async (ev) => {
              ev.preventDefault();
              const combat = game.combats.get(message.flags.rpg.combatId);
              btn.disabled = true;
              if (combat) await combat.delete();
              else ui.notifications?.warn?.("Combat déjà terminé.");
            });
          }
        }
      } catch (e) { }
    });

    // ---------- Aura refresh debounce (centralisé) ----------
    let _auraRefreshTimeout = null;
    const requestAuraRefresh = (delay = 50) => {
      clearTimeout(_auraRefreshTimeout);
      _auraRefreshTimeout = setTimeout(() => {
        try { globalThis.RPG_AURAS?.refreshAuras?.(); } catch (e) { console.error(e); }
      }, delay);
    };

    // ---------- Token move : budget + refresh auras ----------
    Hooks.on("preUpdateToken", (tokenDoc, changes, options) => {
      // ⚠️ On DOIT renvoyer le résultat : si onPreUpdateToken renvoie false
      // (déplacement au-delà de la réserve, pas son tour, K.O.…), Foundry annule
      // le déplacement. Sans ce return, la limite de Vitesse n'était jamais appliquée.
      try {
        return onPreUpdateToken(tokenDoc, changes, options);
      } catch (e) {
        // Ne pas avaler l'erreur en silence : sans trace, une limite qui ne
        // s'applique plus est indétectable.
        console.error("[RPG] limite de déplacement :", e);
        return;
      }
    });

    Hooks.on("updateToken", async (tokenDoc, changes, options) => {
      if (!("x" in changes || "y" in changes)) {
        // Changer de camp, grandir ou se cacher change aussi qui est dans
        // quelle aura, sans qu'aucun token n'ait bougé.
        if (["disposition", "hidden", "width", "height"].some(k => k in changes)) requestAuraRefresh(50);
        return;
      }

      // Pousse la position dans l'override aura
      const x = ("x" in changes) ? changes.x : tokenDoc.x;
      const y = ("y" in changes) ? changes.y : tokenDoc.y;
      setTokenPosOverride(tokenDoc.id, x, y);
      requestAuraRefresh(0);

      // Suivi budget déplacement (GM seulement)
      try { await onUpdateToken(tokenDoc, changes, options); } catch (e) {
        console.warn("[RPG] movement-tracker:", e);
      }

      // ✅ Fuite par sortie de la carte : si un combattant actif quitte les
      // limites de la scène, on le marque comme ayant fui (compte comme
      // "hors combat" pour la condition de fin de combat)
      try {
        if (game.user.isGM && game.combat?.started) {
          const scene = tokenDoc.parent;
          const dims = scene?.dimensions;
          if (scene && dims) {
            const outOfBounds = x < 0 || y < 0 || x > dims.width || y > dims.height;
            if (outOfBounds) {
              const combatant = findCombatantFor(tokenDoc.actor, { tokenId: tokenDoc.id });
              if (combatant && !combatant.getFlag("rpg", "fled") && !combatant.getFlag("core", "defeated")) {
                await markFled(game.combat, combatant.id, "sorti de la carte");
              }
            }
          }
        }
      } catch (e) {
        console.warn("[RPG] flee-on-exit:", e);
      }
    });

    // (Optionnel) si tu veux aussi quand on drop un token / téléport
    Hooks.on("createToken", () => requestAuraRefresh(200));

    // L'émetteur qui quitte la carte emporte son aura. Et le token retiré, s'il
    // est LIÉ, laisserait sinon sur la fiche des effets reçus « tant qu'il
    // reste à portée » — donc pour toujours, plus aucun passage ne le voyant.
    Hooks.on("deleteToken", async (tokenDoc) => {
      requestAuraRefresh(100);
      if (!isPrimaryGM() || !tokenDoc?.actorLink) return;
      try {
        const a = tokenDoc.actor;
        const cur = Array.isArray(a?.system?.etatsActifs) ? a.system.etatsActifs : [];
        if (cur.some(s => s?.type === "auraApplied")) {
          await a.update({ "system.etatsActifs": cur.filter(s => s?.type !== "auraApplied") }, { rpgAura: true });
        }
      } catch (e) { console.warn("[RPG] nettoyage d'aura :", e); }
    });

    // Poser, modifier ou retirer un état d'aura — depuis n'importe quelle
    // surface — et mettre un porteur K.O. ou le relever.
    Hooks.on("updateActor", (actor, changed, options) => {
      if (options?.rpgAura) return;
      const etats = changed?.system?.etatsActifs !== undefined;
      const pv = changed?.system?.ressources?.pv?.valeur !== undefined
        && Loadout.effectiveStates(actor).some(s => s?.isAura);
      if (etats || pv) requestAuraRefresh(100);
    });

    // First refresh
    requestAuraRefresh(500);

    // ---------- Item changes : refresh auras si sort/aura modifié ----------
    Hooks.on("updateItem", (item, changed) => {
      const actor = item?.parent;
      if (!actor) return;

      const flat = foundry.utils.flattenObject(changed ?? {});
      const relevant = Object.keys(flat).some(k =>
        // Équiper ou déposer un PASSIF allume ou éteint son aura : ses effets
        // ne sont écrits nulle part, ils sont relus depuis l'emplacement
        // (loadout.js). Sans cette clé, l'aura d'un passif ne changeait qu'au
        // premier déplacement d'un token.
        k === "system.equipe" ||
        k.startsWith("system.aura") ||
        k.startsWith("system.range") ||
        k.startsWith("system.effectsUI") ||
        k.startsWith("system.cooldown") ||
        k.startsWith("system.recharge") ||
        k === "name" ||
        k === "img"
      );

      if (!relevant) return;
      requestAuraRefresh(150);

      // Les effets d'un PASSIF porté valent comme des états (loadout.js) :
      // équiper ou déposer change donc les icônes du token, alors qu'aucune
      // écriture n'a touché system.etatsActifs — le miroir branché sur
      // updateActor ne pouvait pas le voir.
      if (game.user.isGM && flat["system.equipe"] !== undefined) {
        syncActorStatusIcons(actor).catch(e => console.warn("[RPG] icônes de statut :", e));
      }
    });

    // ---------- Item renommé/réimagé : rafraîchit les fenêtres qui
    // l'affichent ailleurs que dans sa propre fiche ----------
    // Deux cas distincts, tous deux invisibles à l'utilisateur sans ce hook :
    //  1) Une fiche Quête (récompense) ou Monstre (butin) déjà ouverte
    //     résout nom/image EN DIRECT depuis l'objet référencé, mais
    //     seulement à un vrai render (voir _prepareContext dans
    //     item-quest-sheet-v2.js / monster-sheet-v2.js) — rien ne la
    //     prévenait qu'un item qu'elle référence par UUID venait de changer
    //     pendant qu'elle était déjà ouverte.
    //  2) Un répertoire ou navigateur de compendium déjà ouvert montrant la
    //     MÊME collection que l'objet renommé (onglet Objets ancré, mais
    //     surtout un DOSSIER détaché dans sa propre fenêtre — voir
    //     isWorldDirectory plus haut : ce cas précis a été rapporté en
    //     direct, capture à l'appui — le nom changeait bien sur la fiche
    //     ouverte à droite mais restait figé dans la liste de gauche tant
    //     que cette fenêtre-dossier n'était pas fermée/rouverte). Comparer
    //     app.collection === item.collection couvre indifféremment le monde
    //     (game.items) et un pack de compendium (item.collection est alors
    //     ce pack précis), sans avoir à distinguer les deux cas.
    Hooks.on("updateItem", (item, changed) => {
      const flat = foundry.utils.flattenObject(changed ?? {});
      if (!("name" in flat) && !("img" in flat)) return;

      for (const app of Object.values(ui.windows ?? {})) {
        if (app instanceof RPGQuestSheetV2) {
          const items = app.document?.system?.recompense?.items;
          if (Array.isArray(items) && items.some(ri => ri?.uuid === item.uuid)) {
            app._awaitPendingFieldSave().then(() => app.render());
          }
        } else if (app instanceof RPGMonsterSheetV2) {
          // asList : cf. utils/indexed-list.js — un butin aplati en objet doit
          // rester reconnu, sinon la fiche ouverte ne suit plus le renommage.
          if (asList(app.document?.system?.butin?.entries).some(e => e?.uuid === item.uuid)) {
            app.render();
          }
        } else if (app?.collection && app.collection === item.collection) {
          app.render();
        }
      }
    });
  });

  // ---------------------------
  // Menu Combat : le tenir à jour en direct
  // ---------------------------
  // Le menu est du HTML figé, construit une fois : mana, recharges et slots y
  // sont des nombres recopiés au moment du rendu. Il ne se redessinait qu'au
  // CHANGEMENT DE TOUR. Quand le MJ refuse une déclaration, spells.js rembourse
  // le mana, remet la recharge à zéro et libère le slot — mais le menu resté
  // ouvert continuait d'afficher le sort « en recharge (3 tours) » et son
  // bouton grisé « Slot épuisé pour ce tour ». À la table ça se lit exactement
  // comme « le refus coûte quand même le sort », alors que les données, elles,
  // étaient justes.
  //
  // Ces hooks ne sont PAS réservés au MJ : le joueur voit son menu se mettre à
  // jour quand le MJ tranche. Le rappel est groupé côté menu (une validation
  // écrit l'acteur, l'objet et le combat coup sur coup).
  const refreshMenu = (actorId = null) => {
    try { game.rpg?._menuRefresh?.(actorId); } catch { /* menu fermé */ }
  };

  // Budget d'actions (slots, journal) — vit dans les flags du Combat.
  Hooks.on("updateCombat", (combat, changed) => {
    const rpgFlags = changed?.flags?.rpg;
    if (!rpgFlags || !("budget" in rpgFlags || "log" in rpgFlags)) return;
    refreshMenu();
  });

  // Mana, fatigue, PV, états : tout ce que le menu affiche de l'acteur.
  Hooks.on("updateActor", (actor) => refreshMenu(actor?.id));

  // Recharge d'un sort ou d'une arme : `system.cooldown.restant` est remis à 0
  // quand le MJ refuse, et c'est ce nombre que le menu affiche.
  Hooks.on("updateItem", (item) => {
    if (!item?.parent?.id) return;
    refreshMenu(item.parent.id);
  });

  let _lastTurnKey = null;

  // ---------------------------
  // Tick tour combat (cooldowns + effets + auras + regen)
  // ---------------------------
  Hooks.on("updateCombat", async (combat, changed) => {
    if (!isPrimaryGM()) return;  // un seul MJ, voir utils/primary-gm.js
    if (!("turn" in changed) && !("round" in changed)) return;
    if (!canvas?.ready) return;

    // ✅ clé unique plus robuste (combat.id inclus)
    const key = `${combat.id}:${combat.round}:${combat.turn}`;
    if (key === _lastTurnKey) return;
    _lastTurnKey = key;

    const combatant = combat.combatant;
    const actor = combatant?.actor ?? null;
    if (!actor) return;

    // ✅ UNIQUE tick: cooldowns + états (-1) + suppression à 0 + recompute
    // Reset du budget d'actions au début du tour
    // Sur LE combattant dont c'est le tour, jamais sur une recherche par
    // acteur : trois gobelins posés depuis le même prototype partagent leur
    // actorId, et chercher par lui rendait toujours le premier — les deux
    // autres ne récupéraient plus jamais leurs actions après leur premier tour.
    await resetBudget(combat, combatant.id).catch(e => console.warn("[RPG] resetBudget:", e));

    await onTurnStartForActor(actor, { combat });

    // Zones restées au sol : celles qui s'achèvent d'abord, pour qu'aucune ne
    // frappe une fois de trop, puis celles où cette créature se tient. APRÈS le
    // décompte des états, sinon l'état d'un tour qu'elles posent s'éteindrait
    // dans la seconde.
    try {
      await expireSpellZones(combat);
      await tickZonesForToken(combatant.token);
    } catch (e) { console.warn("[RPG] zones persistantes :", e); }

    // ✅ refresh auras après tick (si aura source expire, auraApplied disparaît)
    await RPG_AURAS?.refreshAuras?.();

    // ✅ Auto-refresh du Menu Combat si ouvert
    try { game.rpg?._menuRefresh?.(); } catch { /* menu fermé ou non ouvert */ }

    // ✅ Regen (PV/Mana uniquement)
    const pvCur = Number(actor.system?.ressources?.pv?.valeur ?? 0) || 0;
    const pvMax = Number(actor.system?.ressources?.pv?.max ?? 0) || 0;
    const manaCur = Number(actor.system?.ressources?.mana?.valeur ?? 0) || 0;
    const manaMax = Number(actor.system?.ressources?.mana?.max ?? 0) || 0;

    const regenPv = Number(actor.system?.regeneration?.pv ?? 0) || 0;
    const regenMana = Number(actor.system?.regeneration?.mana ?? 0) || 0;

    if (regenPv !== 0 || regenMana !== 0) {
      await actor.update({
        "system.ressources.pv.valeur": Math.min(pvMax, pvCur + regenPv),
        "system.ressources.mana.valeur": Math.min(manaMax, manaCur + regenMana)
      });

      await ChatMessage.create({
        content: hpSecret(actor, `<b>Régénération</b> → +${regenPv} PV, +${regenMana} Mana`),
        speaker: ChatMessage.getSpeaker({ actor })
      });
    }

    // ✅ Passif porté : son coût en mana est prélevé UNE FOIS, au premier
    // tour de cet acteur dans ce combat (loadout.js). Volontairement APRÈS
    // la régénération ci-dessus : le porteur doit encaisser sa régen avant
    // de payer, sinon son premier tour lui coûte plus cher que s'il avait
    // équipé le passif au tour suivant. Sans passif porté, il n'y a rien à
    // payer — l'emplacement vide est un choix.
    try {
      const { chargePassifOnFirstTurn } = await import("./rules/loadout.js");
      await chargePassifOnFirstTurn(actor, combat);
    } catch (e) {
      console.warn("[RPG] prélèvement du passif :", e);
    }
  });

  // ---------------------------
  // Permissions items (joueurs)
  // ---------------------------
  Hooks.on("preCreateItem", (doc, createData, options, userId) => {
    const user = game.users.get(userId);
    if (user?.isGM) return true;
    return doc.parent?.documentName === "Actor" ? false : true;
  });

  Hooks.on("preDeleteItem", (doc, options, userId) => {
    const user = game.users.get(userId);
    if (user?.isGM) return true;
    return doc.parent?.documentName === "Actor" ? false : true;
  });

  Hooks.on("preUpdateItem", (doc, changed, options, userId) => {
    const user = game.users.get(userId);
    if (user?.isGM) return true;
    if (doc.parent?.documentName !== "Actor") return true;

    const flat = foundry.utils.flattenObject(changed ?? {});

    // Foundry joint sa propre comptabilité à toute écriture : `_id` sur les
    // écritures groupées (updateEmbeddedDocuments, utilisées dès qu'équiper
    // implique d'en déséquiper un autre), `_stats` sur les mises à jour de
    // document, `sort` au réordonnancement. Les comparer à la liste blanche
    // faisait échouer l'écriture entière, en silence : c'est ce qui empêchait
    // un joueur d'équiper quoi que ce soit. Seules les clés de données
    // comptent ici.
    const isBookkeeping = (k) =>
      k === "_id" || k === "sort" || k === "_key" ||
      k.startsWith("_stats") || k.startsWith("flags.") ||
      // Foundry rappelle le type du document dans les écritures groupées, pour
      // que le bon modèle de données valide la mise à jour. On ne l'ignore que
      // s'il est INCHANGÉ : transformer une armure en arme resterait refusé.
      (k === "type" && flat[k] === doc?.type);

    const allowed = new Set([
      "system.equipe",
      // Emplacement : écrit quand le joueur équipe via les slots de sa fiche
      // (une arme passe de main droite à main gauche). Sans cette clé la
      // sélection d'emplacement échouait en silence côté joueur.
      "system.emplacement",
      "system.actif",
      // Marqueur d'équipement d'un passif, écrit en même temps que
      // system.equipe (loadout.js). `system.aura.enabled` a disparu avec le
      // reste du bloc hérité.
      "system.aura.active",
      // Recharge : c'est le SYSTÈME qui l'écrit quand le joueur lance son
      // sort. Sans ces clés, l'update etait rejetee en silence et le sort
      // restait indefiniment disponible (aucune recharge appliquee).
      "system.cooldown.restant",
      "system.cooldown.max",
      "system.recharge.restant",
      "system.recharge.max"
    ]);

    const refusees = Object.keys(flat).filter(k => !isBookkeeping(k) && !allowed.has(k));
    if (refusees.length) {
      // Un refus de hook est silencieux côté Foundry : sans cette trace, une
      // clé oubliée se manifeste par « rien ne se passe », sans explication.
      console.warn("[RPG] Écriture d'objet refusée pour un joueur — clés non autorisées :",
                   refusees, "| objet :", doc?.name, "| reçu :", changed);
      return false;
    }
    return true;
  });

  // Actions de base (Repos…) attribuées à chaque nouvel acteur
  try { installDefaultActions(); } catch (e) { console.warn("[RPG] actions de base:", e); }

  // Codex : les joueurs ne voient dans les compendiums que ce qu'ils ont eu
  try { installCodex(); } catch (e) { console.warn("[RPG] codex:", e); }

  // Synchro d'objets liés (armes/armures/sorts/consommables/recettes/loot),
  // chez TOUS les porteurs — PJ, PNJ et monstres : voir rules/item-link.js.
  // Active par défaut, avec désistement par exemplaire (case "🔗 Synchro" sur
  // la fiche) ; contrepartie de quest-group.js pour tout ce qui n'est pas une
  // quête.
  try { ItemLink.installItemLinkSync(); } catch (e) { console.warn("[RPG] synchro objets liés:", e); }

  // ---------------------------
  // Génération automatique : token monstre
  // ---------------------------
  // ── Gestion des acteurs monstres importés depuis le compendium ──────────
  // Foundry doit créer un acteur monde comme "prototype" pour les tokens non-
  // liés. On les range dans un dossier dédié et on évite les doublons.
  const MONSTER_IMPORT_FOLDER = "_Monstres (prototypes)";

  Hooks.on("createActor", async (actor, options, userId) => {
    if (userId !== game.userId) return;
    if (!game.user.isGM) return;
    if (actor.type !== "monster") return;

    // Vérifie si cet acteur vient du compendium système
    const sourceId = actor._stats?.compendiumSource ?? actor.flags?.core?.sourceId ?? "";
    if (!sourceId) return;

    // Cherche ou crée le dossier "prototypes"
    let folder = game.folders.find(f => f.type === "Actor" && f.name === MONSTER_IMPORT_FOLDER);
    if (!folder) {
      folder = await Folder.create({ name: MONSTER_IMPORT_FOLDER, type: "Actor", color: "#4a3f6b" });
    }

    // Cherche un doublon existant (même sourceId, pas cet acteur)
    const duplicate = game.actors.find(a =>
      a.id !== actor.id &&
      a.type === "monster" &&
      (a._stats?.compendiumSource === sourceId || a.flags?.core?.sourceId === sourceId)
    );

    if (duplicate) {
      // Un prototype de ce type existe déjà → supprime le nouveau (doublon)
      await actor.delete();
    } else {
      // Premier import de ce type → range dans le dossier prototypes
      if (actor.folder?.id !== folder.id) {
        await actor.update({ folder: folder.id });
      }
    }
  });


  // preCreateToken : intercepte avant la création pour forcer actorLink:false
  // et injecter les stats randomisées dans le delta du token (chaque token
  // a ses propres stats indépendantes, même si l'acteur source est identique)
  Hooks.on("preCreateToken", (tokenDoc, createData, options, userId) => {
    if (!game.user.isGM) return;

    const actor = tokenDoc.actor ?? game.actors.get(tokenDoc.actorId);
    if (!actor || actor.type !== "monster") return;

    const bands = actor.system?.gen?.bands ?? {};
    if (!Object.keys(bands).length) return;

    // Tire des stats aléatoires pour CE token
    const randomUpdates = buildRandomUpdatesForActor(actor);
    if (!randomUpdates) return;

    // Convertit les clés pointées en objet imbriqué pour le delta V13
    const delta = {};
    for (const [k, v] of Object.entries(randomUpdates)) {
      foundry.utils.setProperty(delta, k, v);
    }

    // Force le token à être non-lié (indépendant) + injecte les stats dans son delta
    tokenDoc.updateSource({
      actorLink: false,
      delta
    });
  });

  // Nettoyage post-création (plus besoin du hook createToken pour la génération)
  Hooks.on("createToken", async (tokenDoc, options, userId) => {
    try {
    if (userId !== game.userId) return;
    await RPG_AURAS?.refreshAuras?.();
      } catch(e) { console.error("[RPG] createToken:", e); }
  });

  // ---------------------------
  // Recalc palier si GM change le niveau
  // ---------------------------
  Hooks.on("updateActor", async (actor, changed, options) => {
    if (!isPrimaryGM()) return;  // un seul MJ, voir utils/primary-gm.js
    if (!("system" in changed) || !("niveau" in (changed.system ?? {}))) return;
    if (options.rpgXpSync || options.rpgLevelSync) return;

    const lvl = Math.max(1, Number(actor.system?.niveau ?? 1) || 1);
    await actor.update({ "system.xp.palier": xpPalierForLevel(lvl) }, { rpgXpSync: true });
  });

  // ---------------------------
  // Level up automatique dès qu'un PJ gagne de l'XP
  // ---------------------------
  Hooks.on("updateActor", async (actor, changed, options) => {
    if (!isPrimaryGM()) return;  // un seul MJ, voir utils/primary-gm.js
    if (actor.type !== "character") return;
    if (options.rpgXpSync || options.rpgLevelSync) return;
    if (changed?.system?.xp?.valeur === undefined) return;

    try {
      await applyLevelUps(actor);
    } catch (e) {
      console.error("[RPG] Erreur level up automatique :", e);
    }
  });

  // ---------------------------
  // Miroir : états maison (system.etatsActifs) → icônes de statut du token
  // Les états posés par un sort ou l'éditeur s'affichent/disparaissent tout seuls.
  // ---------------------------
  Hooks.on("updateActor", async (actor, changed, options) => {
    if (!isPrimaryGM()) return;  // un seul MJ, voir utils/primary-gm.js
    if (changed?.system?.etatsActifs === undefined) return;
    await syncActorStatusIcons(actor);
  });

  // ---------------------------
  // Journal : note quand un PJ ou monstre tombe à 0 PV (une seule fois)
  // + synchronise le flag K.O. natif + vérifie la fin de combat
  // ---------------------------
  const _downLogged = new Set();
  Hooks.on("updateActor", async (actor, changed, options) => {
    if (!isPrimaryGM()) return;  // un seul MJ, voir utils/primary-gm.js
    const newPv = changed?.system?.ressources?.pv?.valeur;
    if (newPv === undefined) return;

    // Synchronise le flag K.O. (icône crâne du tracker) + vérifie fin de combat
    await syncDefeatedFlag(actor);
    if (game.combat) await checkCombatEndCondition(game.combat);

    if (Number(newPv) > 0) {
      _downLogged.delete(actor.uuid); // remonté au-dessus de 0 -> peut re-logger une future chute
      return;
    }
    if (_downLogged.has(actor.uuid)) return; // déjà loggé, évite le spam
    _downLogged.add(actor.uuid);

    const label = actor.type === "character" ? "tombe inconscient" : "est vaincu";
    appendToCampaignJournal(`<b>${actor.name}</b> ${label} (PV à 0).`).catch(() => {});
  });

  Hooks.on("combatStart", async (combat) => {
    if (game.user.isGM) await RPG_AURAS.refreshAuras();

    // Message d'instruction initiative pour tous les joueurs
    if (game.user.isGM) {
      // Construit la liste des PJ participants
      const pjLines = combat.combatants
        .filter(c => c.actor?.type === "character")
        .map(c => {
          const ini = c.actor?.system?.derived?.initiativeMod ?? 0;
          return `<li><b>${c.name}</b> — bonus initiative : <b>+${ini}</b></li>`;
        }).join("");

      await ChatMessage.create({
        content:
          `<h3>⚔️ Début du combat — Jetez votre initiative !</h3>` +
          `<p>Chaque joueur doit cliquer sur son token dans le <b>Tracker de combat</b> ` +
          `et cliquer sur le dé 🎲 pour lancer son initiative (1d100 + bonus).</p>` +
          (pjLines ? `<ul>${pjLines}</ul>` : "") +
          `<p style="font-size:11px;opacity:0.7">Formule : 1d100 + (Dextérité + Acuité) / 2</p>`
      });
    }
  });

  // ---------------------------
  // Fin de combat → XP + Loot
  // ---------------------------
  Hooks.on("deleteCombat", async (combat) => {
    if (!isPrimaryGM()) return;  // un seul MJ, voir utils/primary-gm.js
    try { await clearCombatZones(combat); } catch (e) { console.warn("[RPG] zones de fin de combat :", e); }
    try {
      await resolveEndOfCombat(combat);
    } catch (e) {
      console.error("[RPG] Erreur fin de combat (XP/Loot) :", e);
    }
    // Munitions dépensées : message SÉPARÉ, parce que resolveEndOfCombat
    // renonce dès qu'il manque un PJ ou un monstre (combat PvP, entraînement)
    // — or les flèches, elles, ont bel et bien été tirées.
    try {
      const content = Ammo.buildAmmoRecoveryContent(combat);
      if (content) await ChatMessage.create({ content, whisper: ChatMessage.getWhisperRecipients("GM") });
    } catch (e) {
      console.error("[RPG] Erreur récapitulatif munitions :", e);
    }
  });
});