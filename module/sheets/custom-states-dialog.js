// module/sheets/custom-states-dialog.js
//
// « 📚 États personnalisés » : la liste des modèles d'état de la table, pour les
// créer, les modifier, leur donner une icône ou les supprimer.

import { customStates, saveCustomState, setCustomStateImage, deleteCustomState } from "../rules/custom-states.js";
import { iconForTag } from "../rules/status-icons.js";
import { decorateStates } from "./character-sheet-v2.js";
import { editStateDialog, stateDefaults } from "./state-dialog.js";

const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function rowsHtml() {
  const list = Object.entries(customStates()).sort((a, b) => a[1].label.localeCompare(b[1].label, "fr"));
  if (!list.length) return `<p style="opacity:.75">Aucun état pour l'instant. Crée le tien : il apparaîtra partout où
    l'on choisit un effet (sorts, armes, résistances, pièges), avec ses valeurs déjà remplies.</p>`;
  return list.map(([key, c]) => {
    let sum = "";
    try { const s = [{ ...c.model, id: key }]; decorateStates(s); sum = s[0].summary ?? ""; } catch { /* résumé facultatif */ }
    return `<div data-key="${esc(key)}" style="display:flex;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid rgba(128,128,128,.25)">
      <img src="${esc(c.img || iconForTag(c.tag))}" data-do="img" title="Changer l'icône" style="width:32px;height:32px;cursor:pointer;border:0"/>
      <div style="flex:1;min-width:0"><b>${esc(c.label)}</b><div style="font-size:11px;opacity:.75">${esc(sum)}</div></div>
      <button type="button" data-do="edit" title="Modifier" style="width:32px">✎</button>
      <button type="button" data-do="del" title="Supprimer" style="width:32px">🗑️</button>
    </div>`;
  }).join("");
}

export async function openCustomStates() {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  const { DialogV2 } = foundry.applications.api;
  const dlg = new DialogV2({
    window: { title: "📚 États personnalisés", resizable: true },
    position: { width: 520, height: "auto" },
    content: `<div class="rpg-window rpg-custom-states"><div data-list>${rowsHtml()}</div>
      <button type="button" data-do="new" style="margin-top:10px">+ Nouvel état</button></div>`,
    buttons: [{ action: "close", label: "Fermer", default: true }]
  });
  await dlg.render(true);
  const root = dlg.element;
  const refresh = () => { const l = root.querySelector("[data-list]"); if (l) l.innerHTML = rowsHtml(); };

  root.addEventListener("click", async (ev) => {
    const el = ev.target?.closest?.("[data-do]");
    if (!el) return;
    ev.preventDefault();
    const key = el.closest("[data-key]")?.dataset.key;
    const cur = key ? customStates()[key] : null;
    if (el.dataset.do === "new" || el.dataset.do === "edit") {
      const start = cur?.model ?? { ...stateDefaults(), label: "Nouvel état", type: "custom" };
      const st = await editStateDialog(start, { title: cur ? `Modifier « ${cur.label} »` : "Nouvel état", modelMode: true });
      if (!st) return;
      const res = await saveCustomState(st, { img: cur?.img });
      if (!res.ok) return ui.notifications.warn(res.reason);
      if (key && res.key !== key) await deleteCustomState(key);   // renommé
    } else if (el.dataset.do === "del") {
      if (!await DialogV2.confirm({
        window: { title: "Supprimer l'état" },
        content: `<p>Supprimer le modèle « ${esc(cur?.label)} » ? Ceux déjà posés sur des personnages restent.</p>`
      })) return;
      await deleteCustomState(key);
    } else if (el.dataset.do === "img") {
      const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
      new FP({ type: "image", current: cur?.img, callback: async (p) => { await setCustomStateImage(key, p); refresh(); } }).render(true);
      return;
    }
    refresh();
  });
}
