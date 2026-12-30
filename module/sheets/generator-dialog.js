// module/sheets/generator-dialog.js
//
// « 🎲 Générateur » : on choisit quoi, à quel niveau et de quelle qualité ; la
// fenêtre montre des propositions chiffrées ; on relance, on renomme, on
// décoche ; puis on crée. Les calculs vivent dans rules/generator.js.

import { KINDS, QUALITIES, THEMES, STAT_NAMES, generate } from "../rules/generator.js";
import { peseeLevel } from "../rules/item-value.js";
import { addItemToActor } from "../rules/inventory.js";
import { splitCharacters } from "../rules/actor-roles.js";
import { buildSpellEffectsPreview } from "../rules/spells.js";

const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const options = (map, sel) => Object.entries(map).map(([k, l]) => `<option value="${esc(k)}" ${k === sel ? "selected" : ""}>${esc(l)}</option>`).join("");
const any = (label) => ({ "": label });
const signed = (v) => (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
const dice = (d) => `${d.dice}${d.flat ? ` ${d.flat > 0 ? "+" : "−"} ${Math.abs(d.flat)}` : ""}`;

/** Le résumé d'une proposition, en une ligne lisible. */
export function describeResult(r) {
  const s = r.data.system ?? {};
  const out = [];
  if (r.data.type === "weapon") {
    out.push(`${dice(s.damage)} dégâts (+1 par ${s.damage.scaling.per} ${STAT_NAMES[s.damage.scaling.stat]})`);
    if (s.twoHands) out.push("deux mains");
    if (s.range.max > 3) out.push(`portée ${s.range.max} m`);
    if (s.ammo.kind) out.push(`munition : ${s.ammo.kind}`);
    if (s.cooldown.max) out.push(`recharge ${s.cooldown.max}`);
    for (const e of s.effects ?? []) out.push(`${e.label} ${e.dot.base}/tour`);
  }
  for (const [k, v] of Object.entries(s.bonus ?? {})) if (v) out.push(`${signed(v)} ${STAT_NAMES[k] ?? k}`);
  for (const m of s.mods ?? []) out.push(`${signed(m.value)}${m.mode === "pct" ? " %" : ""} ${STAT_NAMES[m.stat] ?? m.stat}`);
  if (r.data.type !== "monster") for (const [k, v] of Object.entries(s.resistancesElem ?? {})) if (v) out.push(`${signed(v)} % résistance ${THEMES[k]?.label ?? k}`);
  for (const x of s.resistances ?? []) if (x.immune) out.push(`immunisé : ${x.effectKey}`);
  if (r.data.type === "spell") {
    for (const d of s.damages) out.push(`${dice(d)} dégâts`);
    for (const d of s.restores) out.push(`rend ${dice(d)} PV`);
    if (s.zoneRadius) out.push(`zone de ${s.zoneRadius} m${s.zoneTurns ? ` pendant ${s.zoneTurns} tours` : ""}`);
    for (const fx of buildSpellEffectsPreview({ item: r.data })) out.push([fx.label, fx.summary].filter(Boolean).join(" : "));
    if (s.speed === "passif") out.push(`${s.coutMana} mana par combat`);
    else out.push(`${s.coutMana} mana${s.cooldown.max ? `, recharge ${s.cooldown.max}` : ""}`);
    if (r.vsWeapon != null && s.speed !== "passif") out.push(`×${r.vsWeapon} une attaque à l'arme`);
  }
  if (s.effet && r.data.type === "consumable") out.push(s.effet);
  if (r.data.type === "monster") {
    out.push(`${s.ressources.pv.max} PV`, `vitesse ${s.deplacement.vitesse} m`, `${s.recompenses.xp} XP`);
    for (const i of r.data.items) out.push(`${i.name} (${i.system.damages.map(dice).join(", ")})`);
    if (r.loot?.length) out.push(`butin : ${r.loot.map(l => l.data.name).join(", ")}`);
  }
  if (r.data.type === "character") out.push(r.data.items.filter(i => ["weapon", "spell", "talent"].includes(i.type)).map(i => i.name).join(", "));
  if (r.advice) out.push(r.advice);
  return out.join(" · ");
}

/* ------------------------------------------------------------ */
/* Création                                                     */
/* ------------------------------------------------------------ */

async function folderFor(type) {
  const found = game.folders.find(f => f.type === type && f.getFlag("rpg", "generated"));
  return found ?? Folder.create({ name: "🎲 Générés", type, flags: { rpg: { generated: true } } });
}

/**
 * Deux objets du monde de même type et de même nom sont tenus pour le MÊME
 * objet (item-link.js, inventory.js) : modifier l'un modifierait l'autre.
 */
function freeName(collection, name, type, taken) {
  const used = (x) => taken.has(`${type}:${x.toLowerCase()}`)
    || collection.some(d => d.type === type && d.name.toLowerCase() === x.toLowerCase());
  let out = name;
  for (let i = 2; used(out); i++) out = `${name} ${i}`;
  taken.add(`${type}:${out.toLowerCase()}`);
  return out;
}

const own = (d) => (["loot", "consumable"].includes(d.type) ? d
  : { ...d, flags: { ...(d.flags ?? {}), rpg: { ...(d.flags?.rpg ?? {}), linkSync: false } } });

/** Crée les résultats. `actor` : donne les objets à ce personnage au lieu du monde. */
export async function createResults(results, { actor = null } = {}) {
  if (!game.user.isGM) return [];
  const made = [];
  const taken = new Set();
  const worldItem = async (data) => Item.create({
    ...data, name: freeName(game.items, data.name, data.type, taken), folder: (await folderFor("Item")).id
  });

  for (const r of results) {
    if (["character", "monster"].includes(r.data.type)) {
      const data = foundry.utils.deepClone(r.data);
      data.items = data.items.map(own);
      data.folder = (await folderFor("Actor")).id;
      data.name = freeName(game.actors, data.name, data.type, taken);
      if (data.prototypeToken) data.prototypeToken.name = data.name;
      if (r.loot?.length) {
        const entries = [];
        for (const l of r.loot) {
          // La même potion sert à tous les monstres qui la portent.
          const same = ["loot", "consumable"].includes(l.data.type) && game.items.find(d => d.type === l.data.type
            && d.name === l.data.name && (d.system.effet ?? "") === (l.data.system.effet ?? ""));
          const item = same || await worldItem(l.data);
          if (item) entries.push({ uuid: item.uuid, pct: l.pct, qtyMin: l.qtyMin, qtyMax: l.qtyMax, tries: 1 });
        }
        data.system.butin = { tableUuid: "", entries };
      }
      const doc = await Actor.create(data);
      if (!doc) continue;
      if (doc.type === "character") {
        // Les maximums dépendent du niveau et de l'équipement : on part plein.
        const up = {
          "system.ressources.pv.valeur": doc.system.ressources.pv.max,
          "system.ressources.mana.valeur": doc.system.ressources.mana.max
        };
        for (const [k, v] of Object.entries(r.skills ?? {})) if (doc.system.skills?.[k]) up[`system.skills.${k}.level`] = v;
        await doc.update(up);
      }
      made.push(doc);
      continue;
    }
    for (const data of [r.data, ...r.extras]) {
      if (actor) {
        const res = await addItemToActor(actor, data, { qty: data.system.qte ?? 1 });
        if (res.refused) ui.notifications.warn(res.reason);
        else if (res.item) made.push(res.item);
      } else {
        const doc = await worldItem(data);
        if (doc) made.push(doc);
      }
    }
  }
  return made;
}

/* ------------------------------------------------------------ */
/* Fenêtre                                                      */
/* ------------------------------------------------------------ */

const last = { kind: "arme", sub: "", material: "", quality: "", theme: "", count: 3, level: null };

function targets() {
  const seen = new Map();
  for (const t of canvas?.tokens?.controlled ?? []) if (t.actor) seen.set(t.actor.uuid, `${t.actor.name} (token sélectionné)`);
  const { pjs, npcs } = splitCharacters();
  for (const a of [...pjs, ...npcs]) if (!seen.has(a.uuid)) seen.set(a.uuid, a.name);
  return { "": "Dossier « Générés » du monde", ...Object.fromEntries(seen) };
}

function formHtml() {
  const k = KINDS[last.kind];
  const subs = k.subs(), mats = k.materials?.();
  const auto = ["personnage", "pnj"].includes(last.kind) ? "Selon le niveau" : "Au hasard";
  const field = (label, inner) => `<label style="display:flex;flex-direction:column;gap:2px;flex:1 1 130px"><span style="font-size:11px;opacity:.8">${label}</span>${inner}</label>`;
  return [
    field("Que veux-tu créer ?", `<select data-f="kind">${options(Object.fromEntries(Object.entries(KINDS).map(([x, v]) => [x, v.label])), last.kind)}</select>`),
    Object.keys(subs).length ? field(last.kind === "rencontre" ? "Difficulté" : "Lequel ?", `<select data-f="sub">${options({ ...any(last.kind === "rencontre" ? "Normale" : "Au hasard"), ...subs }, last.sub)}</select>`) : "",
    mats ? field("Matière", `<select data-f="material">${options({ ...any("Au hasard"), ...mats }, last.material)}</select>`) : "",
    field("Niveau", `<input type="number" data-f="level" min="1" max="20" value="${last.level}"/>`),
    k.quality ? field("Qualité", `<select data-f="quality">${options({ ...any(auto), ...Object.fromEntries(Object.entries(QUALITIES).map(([x, v]) => [x, v.label])) }, last.quality)}</select>`) : "",
    field("Élément", `<select data-f="theme">${options({ ...any("Au hasard"), ...Object.fromEntries(Object.entries(THEMES).map(([x, v]) => [x, v.label])) }, last.theme)}</select>`),
    last.kind === "rencontre" ? "" : field("Combien", `<input type="number" data-f="count" min="1" max="30" value="${last.count}"/>`)
  ].join("");
}

const rowHtml = (r, i) => `
  <div data-i="${i}" style="display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.25)">
    <input type="checkbox" data-pick ${r.off ? "" : "checked"} title="Créer celui-ci" style="margin-top:8px"/>
    <img src="${esc(r.data.img)}" style="width:32px;height:32px;border:0"/>
    <div style="flex:1;min-width:0">
      <div style="display:flex;gap:6px;align-items:center">
        <input type="text" data-name value="${esc(r.data.name)}" style="flex:1;font-weight:700"/>
        <span style="font-size:11px;white-space:nowrap;opacity:.85">${esc(r.tier)}${r.score != null ? ` · ${r.score} pts` : ""}</span>
      </div>
      <div style="font-size:12px;margin-top:3px">${esc(describeResult(r))}</div>
    </div>
    <button type="button" data-do="reroll" title="Relancer celui-ci" style="width:32px">🎲</button>
  </div>`;

export async function openGenerator(kind = null) {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  if (KINDS[kind] && kind !== last.kind) Object.assign(last, { kind, sub: "", material: "" });
  last.level ??= peseeLevel();
  let results = [];

  const dlg = new foundry.applications.api.DialogV2({
    window: { title: "🎲 Générateur", resizable: true },
    position: { width: 640, height: "auto" },
    content: `<div class="rpg-window rpg-generator">
      <div data-form style="display:flex;flex-wrap:wrap;gap:8px">${formHtml()}</div>
      <button type="button" data-do="go" style="margin:10px 0">🎲 Générer</button>
      <div data-list style="max-height:46vh;overflow:auto"></div>
      <div data-foot hidden style="display:flex;gap:8px;align-items:center;margin-top:10px">
        <select data-target style="flex:1"></select>
        <button type="button" data-do="create" style="flex:0 0 auto;width:auto">✅ Créer la sélection</button>
      </div></div>`,
    buttons: [{ action: "close", label: "Fermer", default: true }]
  });
  await dlg.render(true);
  const root = dlg.element.querySelector(".rpg-generator");
  const q = (s) => root.querySelector(s);

  const read = () => {
    for (const el of root.querySelectorAll("[data-f]")) {
      const f = el.dataset.f;
      last[f] = ["level", "count"].includes(f) ? Math.max(1, Math.min(f === "level" ? 20 : 30, Number(el.value) || 1)) : el.value;
    }
  };
  const paint = () => {
    q("[data-list]").innerHTML = results.map(rowHtml).join("");
    const foot = q("[data-foot]");
    foot.hidden = !results.length;
    foot.style.display = results.length ? "flex" : "none";
    const sel = q("[data-target]");
    sel.hidden = results.some(r => ["character", "monster"].includes(r.data.type));
    const cur = sel.value;
    sel.innerHTML = options(targets(), cur);
  };
  paint();

  root.addEventListener("change", (ev) => {
    if (ev.target.matches("[data-f='kind']")) {
      read();
      Object.assign(last, { sub: "", material: "" });
      q("[data-form]").innerHTML = formHtml();
      results = [];
      paint();
    }
    const row = ev.target.closest("[data-i]");
    if (row && ev.target.matches("[data-pick]")) results[Number(row.dataset.i)].off = !ev.target.checked;
    if (row && ev.target.matches("[data-name]") && ev.target.value.trim()) results[Number(row.dataset.i)].data.name = ev.target.value.trim();
  });
  // Entrée dans un champ validerait la fenêtre, donc la fermerait.
  root.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" || !ev.target.matches("input")) return;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.target.matches("[data-f]")) { read(); results = generate(last.kind, last); paint(); }
    else ev.target.blur();
  });

  let busy = false;
  root.addEventListener("click", async (ev) => {
    const btn = ev.target.closest("[data-do]");
    if (!btn || busy) return;
    ev.preventDefault();
    if (btn.dataset.do === "go") { read(); results = generate(last.kind, last); return paint(); }
    if (btn.dataset.do === "reroll") {
      const i = Number(btn.closest("[data-i]").dataset.i);
      const old = results[i];
      const oneOf = last.kind === "rencontre" ? "monstre" : last.kind;
      const next = generate(oneOf, { ...last, sub: oneOf === "monstre" ? old.sub : last.sub, count: 1 })[0];
      if (old.count) Object.assign(next, { count: old.count, advice: old.advice });
      results[i] = next;
      return paint();
    }
    const chosen = results.filter(r => !r.off);
    if (!chosen.length) return ui.notifications.warn("Coche au moins une proposition.");
    busy = true; btn.disabled = true;
    try {
      const uuid = q("[data-target]").hidden ? "" : q("[data-target]").value;
      const made = await createResults(chosen, { actor: uuid ? await fromUuid(uuid) : null });
      ui.notifications.info(`${made.length} élément(s) créé(s) : ${made.map(d => d.name).slice(0, 5).join(", ")}${made.length > 5 ? "…" : ""}`);
      results = [];
      paint();
      if (made.length === 1 && !uuid) made[0].sheet?.render(true);
    } catch (e) {
      console.error("RPG | Générateur", e);
      ui.notifications.error("La création a échoué, voir la console (F12).");
    } finally { busy = false; btn.disabled = false; }
  });
}

/** Bouton « 🎲 Générer » en tête des onglets Acteurs et Objets. */
export function installGeneratorButtons() {
  const add = (kind) => (_app, html) => {
    if (!game.user.isGM) return;
    const root = html instanceof HTMLElement ? html : html?.[0];
    const bar = root?.querySelector(".header-actions, .action-buttons");
    if (!bar || bar.querySelector(".rpg-generate-btn")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "rpg-generate-btn";
    b.textContent = "🎲 Générer";
    b.addEventListener("click", () => openGenerator(kind));
    bar.append(b);
  };
  Hooks.on("renderItemDirectory", add("arme"));
  Hooks.on("renderActorDirectory", add("monstre"));
}
