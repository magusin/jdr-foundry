# Guide de progression — monstres et équipements

Ce guide répond à une seule question, à chaque niveau : **quels chiffres écrire
pour que le combat reste un combat et que les joueurs sentent qu'ils montent ?**

Tous les nombres qu'il contient sont *calculés* par le code du système
(`module/rules/item-value.js`, `module/rules/monster-archetypes.js`), pas
estimés à la louche. Si tu changes les réglages du monde, ils changent — le
guide dit lesquels et où.

---

## Avant tout : une campagne prête à jouer

La macro **« 📚 Installer la campagne (MJ) »** installe *Les Marches de
Cendrebrume* : 25 monstres calibrés par ce guide (archétype × thème), 7 PNJ
avec leurs secrets, 9 quêtes (trame principale en cinq actes du niveau 1 au
niveau 10, plus quatre secondaires), le butin, les récompenses (pesées au
palier annoncé) et un journal « Guide du MJ » (lieux, factions, rythme).
Règle d'abord les réglages ci-dessous : les monstres sont calibrés au moment
de l'installation.

## 0. À faire une fois : les quatre réglages du monde

Paramètres du jeu → Réglages du système. Tout le reste en dépend.

| Réglage | Ce que c'est | Valeur de départ |
|---|---|---|
| `peseeGroupeTaille` | Nombre de PJ à ta table | 3 |
| `peseeDegatsAttaque` | Dégâts moyens d'une attaque de PJ au niveau 1 | 7 |
| `peseeNiveauGroupe` | **Niveau réel de ton groupe, aujourd'hui** | 1 |
| `peseeRegenGroupe` | PV qu'un PJ récupère **par tour de combat**, équipement compris | 1 |

Le quatrième est le plus sous-estimé : un personnage régénère **1 PV par tour**
d'origine (`regeneration.pv`), et l'équipement fait monter ce chiffre. Une
créature qui n'inflige pas davantage que cette régen ne blessera **jamais**
personne, quel que soit le nombre de tours — le calibrage l'ajoute donc à la
menace visée avant de dimensionner les dés. Si ton groupe régénère 4 PV par
tour et que tu laisses le réglage à 1, tes monstres perdent trois points de
dégâts par tour chacun sans que rien ne le dise.

Le troisième est celui qu'on oublie. Mets-le à jour à chaque montée de niveau
du groupe : la pesée d'un objet, celle d'un sort et le calibrage des monstres
le lisent tous. Laissé à 1 pendant six niveaux, tout est jugé contre des
débutants et tout paraît « Épique ».

---

## 1. Le groupe de référence : la seule table à connaître

C'est l'étalon. Un PJ de niveau N gagne +1 à chaque principale (automatique),
~4 PV, ~+1 de dégâts moyens, et son équipement doit lui apporter la mitigation
indiquée. **Tout le reste du guide se déduit de cette table.**

| Niveau | PV d'un PJ | Dégâts par attaque | Mitigation visée | Score d'armure total | ...soit par pièce (7 pièces) | Dex/Acuité | Arme principale visée |
|---|---|---|---|---|---|---|---|
| 1 | 30 | 7 | 5 % | 8 | ~2 | 5 | 1d6+0 (moy. 3.5) |
| 2 | 34 | 8 | 8 % | 14 | ~2 | 7 | 1d6+1 (moy. 4.5) |
| 3 | 38 | 9 | 11 % | 20 | ~3 | 9 | 1d6+1 (moy. 4.5) |
| 4 | 42 | 10 | 14 % | 26 | ~4 | 11 | 1d6+2 (moy. 5.5) |
| 5 | 46 | 11 | 17 % | 33 | ~5 | 13 | 1d6+2 (moy. 5.5) |
| 6 | 50 | 12 | 20 % | 40 | ~6 | 15 | 1d6+3 (moy. 6.5) |
| 7 | 54 | 13 | 23 % | 48 | ~7 | 17 | 1d6+3 (moy. 6.5) |
| 8 | 58 | 14 | 26 % | 56 | ~8 | 19 | 2d6+0 (moy. 7.0) |
| 9 | 62 | 15 | 29 % | 65 | ~10 | 21 | 2d6+1 (moy. 8.0) |
| 10 | 66 | 16 | 32 % | 75 | ~11 | 23 | 2d6+1 (moy. 8.0) |
| 11 | 70 | 17 | 35 % | 86 | ~13 | 25 | 2d6+2 (moy. 9.0) |
| 12 | 74 | 18 | 38 % | 98 | ~14 | 27 | 2d6+2 (moy. 9.0) |

Lecture pratique :

- **« Mitigation visée »** est ce que l'ÉQUIPEMENT doit produire, pas un cadeau
  automatique. Un groupe de niveau 8 sans armure à jour joue avec la mitigation
  du niveau 1 : il prend 26 % de dégâts en trop à chaque coup reçu, à tous les
  combats. C'est la première cause de « on trouve ça trop dur ».
- **« Score d'armure total »** est la somme de toutes les pièces portées, bonus
  d'Endurance compris (l'Endurance donne ⌊END/3⌋ de score et ⌊END/5⌋ de PV).
- **« Arme principale visée »** suppose une seconde main qui frappe aussi. Une
  arme à deux mains seule doit atteindre la colonne « Dégâts par attaque »
  entière.

---

## 2. Les monstres : arrête de remplir les plages à la main

### Le bouton

Fiche du monstre → onglet **🎲 Configuration aléatoire** :

1. **Niveaux possibles** : `2,4,6` (les niveaux auxquels cette créature peut
   apparaître).
2. **⚡ Calibrer (archétype)** ← le nouveau bouton.
3. Une fenêtre montre les sept archétypes **chiffrés à ton niveau**, avec leurs
   PV, leur armure, les dégâts de leur capacité, le nombre de tours que le
   groupe mettra à les abattre et l'XP qu'ils rapportent. Tu choisis sur des
   nombres, pas sur un adjectif.
4. Choisis un **thème** (Bête, Mort-vivant, Spectre, Feu, Glace, Orage,
   Pierre, Venin, Ombre, Sacré, Profondeurs…) : il donne l'élément des coups,
   les résistances et faiblesses, l'état infligé par la capacité signature
   (Brûlure, Givre, Empoisonnement…), et corrige les PV pour que la créature
   tienne toujours le même nombre de tours. « Aucun » garde l'ancien
   comportement.
5. Coche « créer aussi la capacité d'attaque recommandée » si la créature n'a
   pas encore d'attaque, et valide. Ses dégâts **suivent le niveau** tiré par
   chaque exemplaire (via le scaling de Force/Intelligence).

Toutes les plages de tous les niveaux déclarés sont remplies d'un coup, et le
bloc **Pesée** de la fiche affiche immédiatement le palier obtenu (Trivial /
Mineur / Sérieux / Élite / Boss). Les deux calculs sont indépendants : quand
ils tombent d'accord, ta créature est calibrée.

> ⚠️ **Un monstre n'a pas d'armes dans ce système.** Ses attaques *sont* ses
> items de type « sort ». Un monstre parfaitement calibré mais sans capacité
> est un sac de PV qui ne fait rien — c'est exactement l'effet « il manque des
> stats aux monstres » : les stats étaient là, la menace n'existait pas.
> Laisse la case cochée.

### Les sept archétypes

| Archétype | Rôle à la table | Combien en jeter |
|---|---|---|
| 🐀 **Piétaille** | figurant, tombe vite mais use le groupe | 6 |
| 🗡️ **Soldat** | l'unité de base d'une rencontre | 3 |
| 🪓 **Brute** | lente, blindée, frappe très fort | 1 (+ du menu fretin) |
| 🏹 **Rôdeur** | rapide, dur à toucher, fragile ; tire et décroche | 2 |
| ✨ **Mage** | frappe très fort à distance, s'effondre au contact | 2 (protégés par le reste) |
| 🛡️ **Élite** | mini-boss ; ~10 tours et une capacité qui fait mal | 1 |
| 👑 **Boss** | combat de fin d'arc, ~15 tours | 1, jamais accompagné d'autre chose que de la piétaille |

Le nombre d'exemplaires n'est pas décoratif : **le calibrage compte dessus**.
La régénération du groupe est un flux unique sur le PJ visé, pas un flux par
assaillant — elle est donc partagée entre les créatures de la rencontre. Jouer
une piétaille toute seule donne une créature inoffensive ; en jouer douze donne
un massacre.

### Ce que le bouton écrit, niveau par niveau

Les résistances élémentaires restent à **0** : elles relèvent du *thème* de la
créature (un élémentaire de feu, une ombre), pas de son calibrage. C'est à toi
de les saisir — et une valeur négative est une **vulnérabilité**, le levier le
plus intéressant du système pour récompenser un groupe qui prépare le combat.

#### Niveau 1

| Archétype | À jouer par | PV | Réduction arm./rés. | Armure fixe | Dex | End | Capacité(s) | Vitesse | XP | Palier (pesée) |
|---|---|---|---|---|---|---|---|---|---|---|
| 🐀 Piétaille | 6 | 11 | 8 % / 5 % | 0/0 | 5 | 3 | 1d6+1 | 8 m | 11 | Trivial |
| 🗡️ Soldat | 3 | 18 | 15 % / 10 % | 1/0 | 5 | 5 | 2d6+1 | 8 m | 25 | Mineur |
| 🪓 Brute | 1 | 25 | 25 % / 12 % | 2/0 | 4 | 8 | 5d6+4 | 6 m | 38 | Sérieux |
| 🏹 Rôdeur | 2 | 16 | 8 % / 8 % | 0/0 | 7 | 4 | 4d6+6 | 11 m | 30 | Sérieux |
| ✨ Mage | 2 | 16 | 5 % / 25 % | 0/1 | 4 | 3 | 5d6+3 | 7 m | 30 | Sérieux |
| 🛡️ Élite | 1 | 44 | 25 % / 22 % | 2/1 | 6 | 7 | 1d6+2 · 6d6+4 (recharge 2) | 9 m | 75 | Élite |
| 👑 Boss | 1 | 44 | 32 % / 30 % | 3/2 | 7 | 10 | 1d6+1 · 4d6+4 (recharge 2) | 9 m | 188 | Boss |

#### Niveau 3

| Archétype | À jouer par | PV | Réduction arm./rés. | Armure fixe | Dex | End | Capacité(s) | Vitesse | XP | Palier (pesée) |
|---|---|---|---|---|---|---|---|---|---|---|
| 🐀 Piétaille | 6 | 14 | 8 % / 5 % | 0/0 | 8 | 5 | 1d6+2 | 8 m | 11 | Trivial |
| 🗡️ Soldat | 3 | 21 | 15 % / 10 % | 1/0 | 9 | 9 | 2d6+2 | 8 m | 25 | Mineur |
| 🪓 Brute | 1 | 37 | 25 % / 12 % | 2/0 | 6 | 14 | 6d6+7 | 6 m | 38 | Sérieux |
| 🏹 Rôdeur | 2 | 20 | 8 % / 8 % | 0/0 | 13 | 6 | 6d6+6 | 11 m | 30 | Sérieux |
| ✨ Mage | 2 | 20 | 5 % / 25 % | 0/1 | 7 | 5 | 6d6+6 | 7 m | 30 | Sérieux |
| 🛡️ Élite | 1 | 65 | 25 % / 22 % | 2/1 | 11 | 13 | 2d6 · 7d6+8 (recharge 2) | 9 m | 75 | Élite |
| 👑 Boss | 1 | 73 | 32 % / 30 % | 3/2 | 12 | 18 | 1d6+1 · 5d6+5 (recharge 2) | 9 m | 188 | Boss |

#### Niveau 5

| Archétype | À jouer par | PV | Réduction arm./rés. | Armure fixe | Dex | End | Capacité(s) | Vitesse | XP | Palier (pesée) |
|---|---|---|---|---|---|---|---|---|---|---|
| 🐀 Piétaille | 6 | 17 | 8 % / 5 % | 0/0 | 12 | 8 | 1d6+3 | 8 m | 11 | Trivial |
| 🗡️ Soldat | 3 | 24 | 15 % / 10 % | 2/0 | 13 | 13 | 3d6+2 | 8 m | 25 | Mineur |
| 🪓 Brute | 1 | 37 | 25 % / 12 % | 3/0 | 9 | 21 | 8d6+7 | 6 m | 38 | Sérieux |
| 🏹 Rôdeur | 2 | 25 | 8 % / 8 % | 0/0 | 18 | 9 | 8d6+6 | 11 m | 30 | Sérieux |
| ✨ Mage | 2 | 25 | 5 % / 25 % | 0/2 | 10 | 8 | 8d6+6 | 7 m | 30 | Sérieux |
| 🛡️ Élite | 1 | 65 | 25 % / 22 % | 3/2 | 16 | 18 | 2d6+2 · 9d6+10 (recharge 2) | 9 m | 75 | Élite |
| 👑 Boss | 1 | 73 | 32 % / 30 % | 4/3 | 17 | 26 | 1d6+1 · 6d6+6 (recharge 2) | 9 m | 188 | Boss |

#### Niveau 8

| Archétype | À jouer par | PV | Réduction arm./rés. | Armure fixe | Dex | End | Capacité(s) | Vitesse | XP | Palier (pesée) |
|---|---|---|---|---|---|---|---|---|---|---|
| 🐀 Piétaille | 6 | 20 | 8 % / 5 % | 0/0 | 17 | 11 | 2d6+2 | 8 m | 11 | Trivial |
| 🗡️ Soldat | 3 | 30 | 15 % / 10 % | 3/0 | 19 | 19 | 4d6+3 | 8 m | 25 | Mineur |
| 🪓 Brute | 1 | 50 | 25 % / 12 % | 4/0 | 13 | 30 | 11d6+11 | 6 m | 38 | Sérieux |
| 🏹 Rôdeur | 2 | 29 | 8 % / 8 % | 0/0 | 27 | 13 | 11d6+10 | 11 m | 30 | Sérieux |
| ✨ Mage | 2 | 32 | 5 % / 25 % | 0/3 | 15 | 11 | 11d6+9 | 7 m | 30 | Sérieux |
| 🛡️ Élite | 1 | 87 | 25 % / 22 % | 4/3 | 23 | 27 | 3d6+2 · 13d6+11 (recharge 2) | 9 m | 75 | Élite |
| 👑 Boss | 1 | 102 | 32 % / 30 % | 5/4 | 25 | 38 | 1d6+3 · 8d6+9 (recharge 2) | 9 m | 188 | Boss |

#### Niveau 12

| Archétype | À jouer par | PV | Réduction arm./rés. | Armure fixe | Dex | End | Capacité(s) | Vitesse | XP | Palier (pesée) |
|---|---|---|---|---|---|---|---|---|---|---|
| 🐀 Piétaille | 6 | 26 | 8 % / 5 % | 0/0 | 24 | 16 | 3d6+3 | 8 m | 11 | Trivial |
| 🗡️ Soldat | 3 | 36 | 15 % / 10 % | 4/0 | 27 | 27 | 6d6+5 | 8 m | 25 | Mineur |
| 🪓 Brute | 1 | 62 | 25 % / 12 % | 5/0 | 19 | 43 | 17d6+15 | 6 m | 38 | Sérieux |
| 🏹 Rôdeur | 2 | 34 | 8 % / 8 % | 0/0 | 38 | 19 | 15d6+14 | 11 m | 30 | Sérieux |
| ✨ Mage | 2 | 41 | 5 % / 25 % | 0/4 | 22 | 16 | 15d6+14 | 7 m | 30 | Sérieux |
| 🛡️ Élite | 1 | 109 | 25 % / 22 % | 5/4 | 32 | 38 | 4d6+4 · 19d6+18 (recharge 2) | 9 m | 75 | Élite |
| 👑 Boss | 1 | 131 | 32 % / 30 % | 6/5 | 35 | 54 | 2d6+3 · 13d6+11 (recharge 2) | 9 m | 188 | Boss |

---

## 2 bis. Ce que coûte réellement une rencontre

Ces chiffres ne sont pas une estimation : ils sortent de **1 000 combats joués
aux dés par case**, avec le **vrai moteur du système** (les stats dérivées de la
fiche, le seuil de touché, l'armure, l'arrondi des dégâts) et les valeurs que
le bouton ⚡ écrit. Groupe de 3 PJ de référence, **sans aucune tactique** : pas
de soin, pas de potion, pas de garde, pas de terrain, et des monstres qui
concentrent parfaitement leurs coups. Trois valeurs par case : **niveau 1 / 5 / 10**.

| Rencontre | Tours de combat | PV du groupe dépensés | PJ à terre (sur 3) | Combats gagnés | Plus gros coup (moyen) |
|---|---|---|---|---|---|
| 6 × 🐀 Piétaille | 11 / 11 / 10 | 57 % / 57 % / 54 % | 1,4 / 1,3 / 1,2 | 81 % / 84 % / 86 % | 17 % / 15 % / 14 % |
| 3 × 🗡️ Soldat | 10 / 9 / 10 | 63 % / 54 % / 60 % | 1,6 / 1,2 / 1,4 | 71 % / 84 % / 77 % | 27 % / 26 % / 24 % |
| 1 × 🪓 Brute | 6 / 6 / 6 | 47 % / 40 % / 46 % | 1,1 / 0,9 / 1,1 | 82 % / 89 % / 87 % | 70 % / 67 % / 67 % |
| 2 × 🏹 Rôdeur | 5 / 5 / 5 | 50 % / 52 % / 56 % | 1,2 / 1,3 / 1,4 | 78 % / 79 % / 71 % | 63 % / 65 % / 58 % |
| 2 × ✨ Mage | 5 / 5 / 5 | 51 % / 50 % / 55 % | 1,2 / 1,2 / 1,4 | 77 % / 80 % / 76 % | 67 % / 65 % / 59 % |
| 1 × 🛡️ Élite | 11 / 10 / 13 | 53 % / 46 % / 64 % | 1,3 / 1,1 / 1,7 | 76 % / 86 % / 61 % | 80 % / 78 % / 74 % |
| 1 × 👑 Boss | 14 / 13 / 17 | 54 % / 45 % / 66 % | 1,3 / 1,0 / 1,7 | 79 % / 93 % / 63 % | 60 % / 54 % / 52 % |

Ce qu'il faut y lire :

- **C'est le pire cas, et il est gagné trois fois sur quatre.** Une rencontre
  normale coûte environ la moitié des PV du groupe et met en moyenne un PJ à
  terre. Tout ce que tes joueurs font de malin (soigner, boire une potion, se
  mettre à couvert, protéger le blessé, étaler les coups) fait baisser ces
  chiffres — c'est exactement la marge où le combat devient tactique.
- **Les combats sont longs, et c'est voulu.** Une bande de piétaille ou une
  escouade de soldats tient une dizaine de tours ; une élite 10 à 13 ; un boss
  13 à 17.
- **Les gros monstres tapent fort, et c'est voulu aussi.** Une brute, un
  rôdeur ou un mage enlèvent **60 à 70 % des PV d'un PJ en un seul coup**, et
  la capacité à recharge d'une élite en enlève ~80 %. La menace n'est pas
  étalée à l'identique tous les tours : la capacité de base porte 50 % de la
  menace, la spéciale en porte 200 % et tombe un tour sur trois. Un gros coup
  qu'on voit venir se joue (on se met en garde ce tour-là, on s'abrite, on
  écourte) ; la même menace lissée n'est qu'une soustraction.
- **Un boss est un vrai risque**, pas une exécution : battu deux fois sur trois
  à quatre fois sur cinq sans tactique. Garde-le quand même pour le niveau 3 et
  au-delà, et jamais accompagné d'autre chose que de la piétaille.
- **Deux potions de soin par PJ** font passer une rencontre de soldats de 54 %
  à 44 % de PV dépensés (niveau 5). **Se mettre en garde** en renonçant à
  attaquer est un mauvais calcul sauf au bon moment (le tour de la capacité
  spéciale) ; attaquer *et* se garder est rentable mais coûte 2 points de
  fatigue par tour — épuisé au cinquième.

> ℹ️ Ces tableaux ont été refaits après un audit du calibrage contre le moteur.
> Les monstres calibrés **avant** gardent leurs anciennes plages : relance ⚡ sur
> leur fiche, ou coche « ♻️ Recalibrer » dans la macro « 📚 Installer la
> campagne » (seules les capacités générées sont remplacées, jamais les tiennes).

---

## 2 ter. Un boss contre un vrai groupe de 4, équipé

Le tableau précédent est le pire cas d'un groupe de référence abstrait. Celui-ci
joue **quatre personnages distincts et équipés** — un guerrier au bouclier, un
voleur à deux lames, un mage, un soigneur — dont les stats, les PV et l'armure
suivent la table du §1, passés dans le **vrai calcul de fiche** du système
(équipement, états, épuisement). Mana, fatigue, potions, garde, soins, brûlure
du mage, état posé par le boss, capacité spéciale sur deux cibles : tout y est.
600 combats aux dés par case (`node tools/simulation/boss-contre-groupe.mjs`).

Lecture d'une case : **victoires · tours · PJ à terre (sur 4) · PV du groupe
perdus à la fin**.

**Le réglage « taille du groupe » décide de tout.** Boss sans thème :

| Niveau | Calibré pour 3, joué à 4 (sans tactique) | Calibré pour 4, sans tactique | Calibré pour 4, groupe qui joue bien + 1 potion chacun |
|---|---|---|---|
| 3 | 94 % · 10 t · 0,7 · 42 % | 71 % · 15 t · 1,7 · 63 % | 95 % · 15 t · 0,4 · 33 % |
| 5 | 99 % · 7 t · 0,2 · 28 % | 91 % · 11 t · 0,8 · 46 % | 100 % · 11 t · 0,1 · 25 % |
| 8 | 96 % · 10 t · 0,4 · 39 % | 77 % · 14 t · 1,3 · 58 % | 99 % · 14 t · 0,2 · 30 % |
| 10 | 98 % · 8 t · 0,3 · 34 % | 86 % · 13 t · 0,9 · 51 % | 100 % · 12 t · 0,2 · 28 % |
| 12 | 98 % · 9 t · 0,3 · 34 % | 89 % · 13 t · 0,8 · 49 % | 100 % · 13 t · 0,1 · 27 % |

- **À 4 joueurs avec le réglage laissé à 3, le boss est une formalité.** Mets la
  taille réelle de ta table, puis relance ⚡.
- **Un groupe organisé avec un soigneur bat le boss « du livre » presque à coup
  sûr**, en y laissant un quart à un tiers de ses PV. Le calibrage vise un groupe
  sans tactique ; dès que les joueurs jouent bien, il faut durcir (ci-dessous).

**Ce que vaut chaque levier des joueurs** (boss calibré pour 4) :

| Levier | Niveau 5 | Niveau 10 |
|---|---|---|
| rien | 89 % · 46 % des PV | 86 % · 51 % |
| un soigneur | 98 % · 31 % | 97 % · 36 % |
| une potion par PJ | 93 % · 41 % | 90 % · 46 % |
| se mettre en garde le tour de la capacité spéciale | 94 % · 39 % | 87 % · 47 % |
| reprendre son souffle avant l'épuisement | 93 % · 46 % | 89 % · 49 % |
| tout à la fois | 100 % · 25 % | 99 % · 27 % |
| rien, et le MJ acharne le plus blessé | 84 % · 49 % | 73 % · 57 % |

Le soigneur pèse à lui seul plus que tous les autres leviers réunis. Un MJ qui
concentre ses coups sur le plus blessé rend le combat nettement plus dur contre
un groupe passif, et ne change presque rien contre un groupe soigné.

**Le thème change le combat — pour qui ne lit pas le monstre.** Boss de feu,
niveau 10 : **58 %** de victoires si le mage s'entête à lancer du feu (résisté à
55 %), **100 %** s'il passe au givre (le boss y est vulnérable). Les autres
thèmes restent dans la fourchette du boss sans thème (86 à 96 % sans tactique).

**Composition, niveau 8, groupe qui joue bien :** équilibré 98 % · 14 tours ;
sans soigneur 97 % · 11 tours (plus court, 35 % des PV) ; sans guerrier 98 % ;
quatre guerriers 92 % · 18 tours ; deux mages et deux soigneurs **76 % · 32
tours** — plus de mana, plus de dégâts.

### Durcir pour un groupe qui joue bien : « régénération d'un PJ par tour »

C'est le réglage de difficulté. Il dit au calibrage combien de PV un personnage
récupère par tour, **soins compris** ; les monstres frappent d'autant plus fort.
Groupe de 4 qui joue bien, une potion chacun, boss calibré pour 4 :

| Régénération déclarée | Niv. 3 | Niv. 5 | Niv. 8 | Niv. 10 | Niv. 12 |
|---|---|---|---|---|---|
| 1 (défaut) | 95 % · 34 % | 99 % · 26 % | 99 % · 31 % | 100 % · 28 % | 100 % · 27 % |
| **3** (un soigneur) | 69 % · 54 % | 90 % · 37 % | 87 % · 42 % | 94 % · 35 % | 94 % · 37 % |
| 5 (groupe très soigné) | 40 % · 75 % | 71 % · 54 % | 65 % · 60 % | 76 % · 51 % | 82 % · 47 % |
| 7 | 21 % · 87 % | 43 % · 73 % | 42 % · 75 % | 55 % · 67 % | 62 % · 62 % |

**Avec un soigneur, mets 3** : le boss redevient un combat qu'on peut perdre
(une fois sur dix) et qui coûte plus du tiers des PV. À 5, c'est un combat de
fin d'arc au sens fort — un ou deux PJ à terre en moyenne. Le niveau 3 reste le
plus dangereux à tous les réglages : garde les boss pour le niveau 5 si tu
durcis. Ce réglage durcit **tout** le bestiaire, pas seulement les boss ; relance
⚡ (ou « ♻️ Recalibrer ») après l'avoir changé.

> Ces chiffres dépendent des quatre personnages simulés (décrits en tête de
> `tools/simulation/boss-contre-groupe.mjs`) : un soin d'environ 0,8 × les dégâts
> d'une attaque + 2 PV pour 2 mana, par exemple. Si les sorts de ta table sont
> plus forts ou plus faibles, adapte le fichier et relance-le. Ne sont pas
> simulés : déplacements, portées, couverture, agonie, sbires autour du boss.

---

## 3. Composer une rencontre, et l'XP qui va avec

> 💡 La macro **« ⚔️ Générateur de Rencontres (MJ) »** fait ce calcul pour
> toi : niveau du groupe, nombre de PJ, difficulté (facile 0,6 → boss 2,6),
> thème éventuel. Elle tire dans tes monstres calibrés, compte un monstre plus
> haut que le groupe ×1,3 par niveau d'écart, et pose les jetons cachés **au
> bon niveau**. Le réglage **« Niveau des monstres posés »** → « Au niveau du
> groupe » fait de même pour les monstres que tu déposes à la main.

**100 XP par niveau**, partagés entre les PJ présents à la fin du combat
(`rules/combat-end.js`). L'XP écrite par le calibrage vise **quatre combats par
niveau** pour un groupe de 3 : chaque rencontre rapporte ~75 XP au total, soit
25 XP par PJ.

Une rencontre « normale » = **1 point de menace**, à composer librement :

| Créature | Vaut |
|---|---|
| Piétaille | 0,15 |
| Soldat | 0,33 |
| Rôdeur / Mage | 0,4 |
| Brute | 0,5 |
| Élite | 1 |
| Boss | 2,5 |

Exemples qui font 1 :
- 3 soldats (`0,33 × 3`) — la rencontre étalon ;
- 1 brute + 3 piétailles (`0,5 + 0,45`) — un mur et du bruit autour ;
- 1 mage + 1 rôdeur + 1 soldat (`0,4 + 0,4 + 0,33`) — les joueurs doivent
  choisir une cible ;
- 1 élite seule — un duel.

Un **boss** compte 2,5 dans le budget et rapporte 2,5 fois l'XP : c'est le
combat le plus long du bestiaire (~15 tours), il coûte en moyenne 55 à 65 % des
PV du groupe et se perd une fois sur quatre sans tactique. Ne l'accompagne que
de piétaille, et prévois une sortie (fuite, phase 2, renfort) plutôt qu'un TPK.

**Rythme conseillé par niveau** : 3 rencontres normales + 1 rencontre plus dure
(élite, ou double rencontre), et la montée de niveau tombe.

---

## 3 bis. Les leviers tactiques des joueurs

- **🛡️ Se défendre** (action de base, chaque personnage et monstre l'a) :
  une action, et jusqu'à son prochain tour le personnage a **+2 au seuil**
  des attaques qui le visent. Attaquer puis se mettre en garde = le tour entier.
- **Positions** (macro « 🛡️ Position tactique (MJ) », sur les jetons
  sélectionnés et ciblés) : couverture légère / moyenne / totale +1 / +2 / +4,
  en contrebas −1, pris en flanc −2, angle mort −3. C'est toi qui juges la
  carte ; l'outil applique et le seuil suit.
- **Esquive sur l'équipement** : un bouclier peut donner +1 d'esquive (champ
  « Esquive » de la fiche d'armure ou d'arme). Pesée : autant qu'un point de
  toucher — reste à **+2 au total** sur tout un équipement.
- **Consommables** : bouton 🧪 dans l'onglet Consommables. En combat, boire
  ou panser coûte l'action « Récupération ». Remplis la partie « Usage » de
  l'objet (PV, mana, fatigue, états guéris) ; sans elle, il ne fait rien.
  Repère : une potion de soin à 2d6+2 rend ~30 % des PV d'un PJ de niveau 1,
  ~15 % au niveau 10 — c'est voulu, les potions sont un dépannage, pas un soin.

## 4. Les équipements : ce qui fait vraiment progresser

### La hiérarchie des champs, et elle est brutale

Tous les champs de la grille de bonus ne se valent pas, et l'écart est d'un
facteur 30. Ce que dit la pesée (`STAT_WEIGHTS`, `rules/item-value.js`) :

| Champ | Poids | Pourquoi |
|---|---|---|
| **Armure fixe / Résistance fixe** | **10** | Retirée de **chaque** coup reçu avant le pourcentage. Sur des coups à 7-18, +1 vaut ~10 % de tout ce que le porteur encaisse dans sa vie. |
| Toucher physique / magique | 10 | Le seuil ne tient que sur une bande de 10 valeurs : +1 = +5 points de % de touche, à chaque jet. |
| Vitesse | 4,5 | Un mètre sur une base de 8. |
| Force / Intelligence | 0,55 | Dégâts (⌊stat/`per`⌋) + pods ou mana. |
| Dextérité / Acuité | 1,4 | Un seuil de touché chacune. |
| **Score d'armure / de résistance** | **0,3** | Courbe `S/(S+160)` : le 50ᵉ point vaut le quart du premier. |

Conséquences directes pour écrire une pièce :

1. **Le score d'armure ne fera jamais monter une pièce de palier.** Une pièce
   qui apporte le score du niveau (colonne « par pièce » de la table du §1) pèse
   1 à 4 points : « Village ». C'est **normal et voulu** — elle fait pourtant
   exactement son travail, qui est de tenir la mitigation du groupe à jour. Ne
   la gonfle pas pour faire joli sur la pesée.
2. **1 point d'armure fixe ≈ 36 points de score d'armure.** C'est le levier des
   pièces marquantes, et celui qui casse une campagne s'il est distribué à la
   légère : sur les dix emplacements, +1 par pièce = 10 de réduction sur chaque
   coup, soit l'immunité aux petites armes. Compte au maximum **1 point
   d'armure fixe par tranche de 3 niveaux, sur l'ensemble du set**.
3. **Le toucher est le cadeau le plus discret et le plus fort.** +1 de toucher
   sur une arme, c'est +5 % de touche à chaque attaque, pour toujours.

### Combien vaut une pièce, à quel niveau ?

Le palier affiché par la pesée est une **échelle absolue de puissance**, pas
une échelle de niveau : une épée longue vaut « Commun » au niveau 1 comme au
niveau 10. Sers-t'en pour décider ce que la pièce est, et de la table du §1
pour décider **quand** la donner.

| Palier | Objet | Arme | À donner |
|---|---|---|---|
| Village | ≤ 5 | ≤ 20 | achat courant, butin de piétaille |
| Commun | ≤ 15 | ≤ 35 | récompense de rencontre, forge |
| Rare | ≤ 30 | ≤ 55 | fin de donjon, quête |
| Épique | ≤ 55 | ≤ 80 | fin d'arc narratif |
| Légendaire | au-delà | au-delà | une par campagne |

(Une arme à **deux mains** occupe deux emplacements : ses seuils sont relevés
de ×1,5, parce qu'elle doit valoir une arme *et* une main gauche.)

Quelques pièces types, pesées par le système :

| Pièce | Contenu | Pesée | Palier |
|---|---|---|---|
| Tunique de cuir | score d'armure 6 | 2 | Village |
| Cotte de mailles | score 20 + armure fixe 1 | 16 | Rare |
| Harnois | score 40 + fixe 2, vitesse −1 | 28 | Rare |
| Anneau de vigueur (relique) | +3 Endurance, +5 PV max | 12 | Commun |
| Amulette du duelliste (relique) | +1 toucher physique, +2 Dextérité | 13 | Commun |
| Épée courte | 1d6 | 18 | Village |
| Épée longue | 1d8+1 | 27 | Commun |
| Hache à deux mains | 2d6+2, scaling Force `per 5` | 39 | Commun |
| Arc | 1d8, +1 toucher physique | 33 | Commun |

Note le harnois : `vitesse −1` **retire** des points. Une pièce dont le total
est bas parce qu'elle a un vrai défaut est une bonne pièce, pas une pièce
ratée — c'est ce qui rend un choix d'équipement intéressant.

### Le levier à utiliser avant tous les autres : `damage.scaling.per`

Sur chaque arme : `system.damage.scaling = {stat, per, perStep}`. Le porteur
gagne ⌊stat ÷ `per`⌋ de dégâts. La base est `per 10`.

C'est **le** moyen de faire compter la Force ou l'Intelligence, et il se règle
arme par arme : une hache à deux mains à `per 5` rend le double d'une épée à
`per 10` pour le même guerrier. Ne touche pas à un diviseur global, ne gonfle
pas les stats de l'équipement — descends le `per` des armes qui doivent
récompenser la stat.

C'est aussi ce qui fait qu'une arme *grandit avec son porteur* : au niveau 1
une hache `per 5` rend +1, au niveau 8 elle rend +3. Une arme trouvée tôt peut
rester pertinente longtemps si son `per` est bas — voilà l'« avancée réelle »
sans inflation de butin.

---

## 5. Les erreurs qui reviennent

- **`peseeNiveauGroupe` laissé à 1.** Tout est jugé contre des débutants.
- **Des monstres jamais recalibrés.** Le bouton ⚡ se re-clique : ouvre les
  vieilles créatures, ajoute leur nouveau niveau dans « Niveaux possibles »,
  recalibre.
- **Un monstre sans capacité.** Il ne fait rien du tout. Regarde la ligne
  « menace » de sa pesée : à 0, il n'a pas d'attaque.
- **De l'armure fixe partout.** Trois pièces à +2 et les piétailles ne peuvent
  plus blesser personne — le combat devient une formalité, puis un mur le jour
  où le MJ compense.
- **Du score d'armure gonflé pour « faire Rare ».** La courbe absorbe tout : de
  40 à 80 de score, on passe de 20 % à 33 % de réduction. Mieux vaut +1 de
  toucher.
- **Oublier la vulnérabilité.** Une résistance élémentaire **négative** sur un
  monstre est la meilleure récompense que tu puisses donner à un groupe qui a
  enquêté avant le combat.
