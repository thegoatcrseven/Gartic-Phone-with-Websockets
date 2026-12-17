# Organisation du TP — Gartic Phone WebSockets

Équipe : **King** (tech lead), **Fedi**, **Greg**.

> Le travail à trois est validé avec l'enseignant.
> Contrainte technique : **WebSockets natifs uniquement** (paquet `ws` déjà installé). **Socket.IO est interdit.** Aucune bibliothèque de ce type ne doit être ajoutée.

## 1. Principe de travail

- **Le serveur décide, le client affiche.** Le client envoie des intentions (`ready`, `word`, `stroke`, `guess`). Le serveur valide et diffuse l'état.
- **Un seul propriétaire par fichier.** Personne ne modifie le fichier d'un autre.
- **Une branche par personne.** Les tâches se fusionnent dans la branche perso, puis dans `main` par PR.
- **King merge dans `main`.** Il relit, teste et fusionne. Fedi et Greg ouvrent les PR.
- **Toute évolution du protocole** se discute et se note dans `PROTOCOL.md` avant le code.

## 2. Rôles et branches

| Personne | Rôle | Branche | Fichiers possédés |
|----------|------|---------|-------------------|
| **King** (tech lead) | Réseau, lobby, intégration, merge, README | `feat/backend-lobby` | `server.js`, `src/lobby.js`, `PROTOCOL.md`, `README.md` |
| **Fedi** | Moteur de jeu + salles | `feat/backend-game` | `src/game.js`, `src/rooms.js`, `src/words.js` |
| **Greg** | Frontend complet | `feat/frontend` | `public/index.html`, `public/app.js`, `public/style.css` |

Répartition de charge : King porte aussi les merges, la revue de code et le README. Le bonus multi-room est donc confié à Fedi (backend) et Greg (écrans), pas à King.

## 3. Étape 0 — commune à trois (sur `main`)

À faire ensemble avant tout code de logique. King rédige, Fedi et Greg valident.

| # | Tâche | Responsable | Livrable |
|---|-------|-------------|----------|
| T0.1 | Protocole WebSocket : liste des messages client → serveur et serveur → client, avec leurs champs | King | `PROTOCOL.md` |
| T0.2 | Arborescence des fichiers et rôle de chaque module | King | `PROTOCOL.md` |
| T0.3 | Interface lobby ↔ moteur : fonctions que le lobby appelle, messages que le moteur renvoie | King + Fedi | `PROTOCOL.md` |
| T0.4 | Créer les branches `feat/backend-lobby`, `feat/backend-game`, `feat/frontend` | King | Branches créées |
| T0.5 | Protéger `main` sur GitHub : PR obligatoire avant merge, pas de push direct | King | Push direct refusé sur `main` |

## 4. Tâches — King (tech lead, `feat/backend-lobby`)

| # | Tâche | Dépend de | Terminé quand |
|---|-------|-----------|---------------|
| K1 | Connexion : réception du pseudo, unicité, liste des joueurs diffusée | T0.1 | Deux navigateurs se voient dans la liste |
| K2 | Bouton « Prêt » côté serveur + démarrage auto quand tous sont prêts | K1, T0.3 | Le serveur démarre la manche seul |
| K3 | Routage des messages clients vers le moteur (mot, trait, devinette) | T0.3 | Chaque message arrive au bon endroit |
| K4 | Diffusion : le moteur peut envoyer à un joueur précis ou à tous | T0.3 | Un message ciblé n'arrive qu'au bon joueur |
| K5 | Déconnexion : détecter, prévenir le moteur, prévenir les autres joueurs | K1, K4 | Un départ est signalé proprement |
| K6 | Arrivée en cours de partie : le joueur est spectateur jusqu'à la manche suivante | K2, K5 | Un arrivant n'entre pas dans la manche en cours |
| K7 | Reconnexion / problème réseau : tolérance et message clair | K5 | Coupure puis retour sans crash |
| K8 | Intégration : revue des PR, merges dans `main`, tests à 3 navigateurs | K1–K7 | `main` fonctionne de bout en bout |
| K9 | `README.md` : lancer, jouer, choix techniques, déconnexions, arrivées en cours | K8 | Readme complet et relu par l'équipe |

## 5. Tâches — Fedi (moteur de jeu, `feat/backend-game`)

| # | Tâche | Dépend de | Terminé quand |
|---|-------|-----------|---------------|
| F1 | États de partie : `lobby → choixMot → dessin → interpretation → … → final → nouvelleManche` | T0.3 | Les phases s'enchaînent côté serveur |
| F2 | Timers 90 s et passage de phase automatique | F1 | La phase change seule |
| F3 | Attribution aléatoire des mots (jamais son propre mot) + rotation complète | F1 | Chaque mot traverse tous les joueurs |
| F4 | Stockage des dessins (`toDataURL`) et des devinettes, historique par mot | F1 | Le fil complet est conservé |
| F5 | Phase finale : construire les fils `mot → dessins → interprétations` | F3, F4 | Le résultat est prêt à afficher |
| F6 | Nouvelle manche : reset propre de l'état | F5 | On rejoue sans redémarrer le serveur |
| F7 | Retrait d'un joueur en cours de manche (déconnexion signalée par King) | F1, K5 | La manche ne bloque pas |
| F8 | Bonus multi-room côté serveur : état isolé par room, création, code d'invitation | F6 | Deux rooms jouent en parallèle |

## 6. Tâches — Greg (frontend, `feat/frontend`)

| # | Tâche | Dépend de | Terminé quand |
|---|-------|-----------|---------------|
| G1 | Écran de connexion : saisie du pseudo | T0.1 | Le pseudo s'envoie au serveur |
| G2 | Lobby : liste des joueurs en direct, indicateur « prêt », bouton Prêt | K1, K2 | La liste se met à jour en direct |
| G3 | Écran de choix de mot | F1 | Le mot s'envoie |
| G4 | Canvas : crayon + choix de couleur uniquement, effacer, envoi | G1 | On dessine et on envoie |
| G5 | Synchronisation du tracé : afficher les traits reçus | K4, G4 | Le trait de l'autre apparaît en direct |
| G6 | Timer visuel 90 s | F2 | Le compte à rebours suit le serveur |
| G7 | Écran d'interprétation : saisie de la devinette | F1 | La réponse s'envoie |
| G8 | Affichage final en fil de discussion | F5 | Le fil se lit de haut en bas |
| G9 | Bouton « Nouvelle manche » | F6 | La partie repart |
| G10 | Réseau côté client : statut de connexion, joueur parti, écran « attente prochaine manche » | K6, K7, F7 | Pas de crash si ça coupe |
| G11 | Bonus multi-room côté client : écrans créer / rejoindre par code | F8 | On entre dans une room par code |

## 7. Protocole et intégration

- `PROTOCOL.md` est la référence unique. King le tient à jour.
- King et Fedi s'accordent sur l'interface lobby ↔ moteur (T0.3) avant de coder K2–K4 et F1.
- Greg peut tester son interface avec des messages simulés tant que le backend n'est pas prêt.
- Greg dépend de King pour K1–K4 et de Fedi pour F1–F2. Ces tâches sont donc prioritaires au début.

## 8. Ordre de travail et jalons

| Jalon | Contenu | Qui |
|-------|---------|-----|
| J0 | T0.1 à T0.5 | Tous |
| J1 | K1–K4, F1–F3, G1–G4 | Tous en parallèle |
| J2 | K5–K7, F4–F7, G5–G10 | Tous |
| J3 | F8, G11 (bonus multi-room) | Fedi + Greg |
| J4 | K8, K9 : intégration, tests à 3, README | King + tous pour les tests |

## 9. Règles Git

- Branches personnelles : `feat/backend-lobby`, `feat/backend-game`, `feat/frontend`.
- Commits petits et fréquents, messages clairs (`feat: liste des joueurs`, `fix: timer dessin`).
- PR vers `main` uniquement. `git pull --rebase origin main` avant chaque PR.
- King relit et merge. Fedi et Greg ne mergent pas eux-mêmes dans `main`.
- Une PR = une tâche ou un petit groupe cohérent. Pas de gros merge final.

## 10. Critère de fin d'une tâche

- Ça marche avec au moins 2 navigateurs (3 pour les tests finaux).
- Aucune erreur dans la console.
- Le cas de base et le cas limite sont vérifiés.
- Le code est lisible et commenté si nécessaire.
