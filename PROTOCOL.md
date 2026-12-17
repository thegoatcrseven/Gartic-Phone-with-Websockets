# PROTOCOL.md — Contrat technique du TP Gartic Phone

Document de référence unique (tâches T0.1, T0.2, T0.3 de `ORGANISATION.md`).
King le tient à jour. Tout changement se discute avant d'être codé.

## Conventions

- Tous les messages sont du **JSON texte** : `{ "type": "...", ...champs }`.
- Un seul WebSocket par joueur, sur `ws://<hôte>:3000`.
- **Le serveur décide, le client affiche.** Le client envoie des intentions. Le serveur valide, stocke et diffuse.
- Les identifiants joueurs (`playerId`) sont générés par le serveur (chaîne unique).
- Les dates (`endsAt`) sont des timestamps Unix en millisecondes (`Date.now()` côté serveur).
- Un message inconnu ou invalide est ignoré. Le serveur peut répondre `error`.

---

## T0.1 — Protocole WebSocket

### 1. Messages client → serveur (intentions)

| `type` | Champs | Envoyé quand | Effet attendu |
|--------|--------|--------------|---------------|
| `join` | `pseudo` (string, 2–20 car.), `roomCode` (string, optionnel) | À la connexion | Crée le joueur. Sans `roomCode` : room par défaut (ou room créée). Le serveur répond `welcome` puis diffuse `playerList`. |
| `createRoom` | — | Bonus multi-room, avant `join` | Le serveur crée une room et répond `roomCreated` avec le code. |
| `ready` | `ready` (boolean) | Clic sur « Prêt » | Met à jour le statut. Si tous les joueurs connectés sont prêts, la manche démarre (serveur). |
| `chooseWord` | `word` (string, 1–30 car.) | Phase `chooseWords` | Enregistre le mot du joueur. |
| `stroke` | `stroke` (objet, voir ci-dessous) | Pendant le dessin | Relayé en temps réel par le serveur aux joueurs concernés. |
| `clearCanvas` | — | Pendant le dessin | Relayé aux joueurs concernés. |
| `submitDrawing` | `dataUrl` (string, `canvas.toDataURL('image/png')`) | Fin du dessin ou fin du temps | Enregistre le dessin final du joueur pour cette étape. |
| `guess` | `text` (string, 1–60 car.) | Phase `guess` | Enregistre la devinette du joueur. |
| `newRound` | — | Phase `final` | Vote « prêt pour une nouvelle manche ». Quand tous ont voté, le serveur relance le lobby. |

**Format d'un `stroke`** (coordonnées normalisées entre 0 et 1, pour être indépendantes de la taille du canvas) :

```json
{
  "color": "#000000",
  "width": 4,
  "points": [{ "x": 0.12, "y": 0.45 }, { "x": 0.13, "y": 0.47 }]
}
```

`stroke` est envoyé par paquets de points pendant que le crayon bouge (par exemple toutes les 50 ms ou tous les 5 points), pas à chaque pixel.

### 2. Messages serveur → client (état et événements)

| `type` | Champs | Quand | Rôle |
|--------|--------|-------|------|
| `welcome` | `playerId`, `roomCode`, `spectator` (boolean) | Après `join` | Identifie le joueur. `spectator: true` s'il arrive en cours de manche. |
| `roomCreated` | `roomCode` | Après `createRoom` | Code à partager. |
| `error` | `code`, `message` | À tout moment | Voir liste des codes. |
| `playerList` | `players`: `[{ playerId, pseudo, ready, connected, spectator }]` | À chaque changement de joueur ou de statut | Met à jour le lobby chez tous les joueurs de la room. |
| `phaseChange` | `phase`, `stepIndex`, `totalSteps`, `duration` (secondes, ou `null`), `endsAt` (ms, ou `null`) | À chaque changement de phase | **Message clé** qui pilote l'interface. |
| `yourTask` | `kind` (`word` \| `draw` \| `guess`), `prompt` (string, ou `null`) | Au début d'une phase qui demande une action au joueur | `word` : `prompt = null`. `draw` : `prompt` = texte à dessiner. `guess` : `prompt` = `dataUrl` du dessin à deviner. |
| `stroke` | `stroke` (objet), `from` (playerId) | Pendant une phase `draw` | À afficher sur le canvas. |
| `clearCanvas` | `from` (playerId) | Pendant une phase `draw` | À vider. |
| `drawingResult` | `dataUrl`, `from` (playerId) | Quand un dessin est finalisé (`submitDrawing` ou fin du temps) | Permet d'afficher le résultat figé. |
| `roundEnded` | `reason` (`allReady` \| `timeout`) | Fin d'une phase | Information d'interface. |
| `results` | `threads`: voir ci-dessous | Phase `final` | Affiche la phase finale. |
| `roundReset` | — | Après `newRound` accepté | Retour au lobby pour une nouvelle manche. |

**Phases (`phaseChange.phase`)** :

| Phase | Action demandée | Durée |
|-------|-----------------|-------|
| `lobby` | Se déclarer prêt | aucune |
| `chooseWords` | Choisir un mot | 60 s (valeur proposée, à ajuster par Fedi) |
| `draw` | Dessiner le mot ou le texte reçu | 90 s |
| `guess` | Deviner le dessin reçu | 45 s (valeur proposée) |
| `final` | Lire les résultats, voter `newRound` | aucune |

Une manche alterne `draw` puis `guess` jusqu'à ce que tous les mots aient circulé. `stepIndex` commence à 0 et `totalSteps` vaut le nombre d'étapes de transformation (ex. `N - 1` pour `N` joueurs). Fedi fixe la règle exacte dans `src/game.js`, les clients se basent uniquement sur `stepIndex` / `totalSteps`.

**Structure de `results.threads`** :

```json
[
  {
    "wordId": "w1",
    "word": "chat",
    "steps": [
      { "kind": "draw", "playerId": "p2", "pseudo": "Fedi", "dataUrl": "data:image/png;base64,..." },
      { "kind": "guess", "playerId": "p3", "pseudo": "Greg", "text": "chien" },
      { "kind": "draw", "playerId": "p1", "pseudo": "King", "dataUrl": "data:image/png;base64,..." }
    ]
  }
]
```

Le mot initial est toujours en tête, puis les étapes dans l'ordre.

**Codes d'erreur (`error.code`)** : `PSEUDO_TAKEN`, `INVALID_PSEUDO`, `ROOM_NOT_FOUND`, `NOT_YOUR_TURN`, `INVALID_PHASE`, `INVALID_PAYLOAD`.

### 3. Flux type d'une manche

1. Client → `join`. Serveur → `welcome` + `playerList` à tous.
2. Chaque client → `ready`. Serveur → `playerList` à chaque changement.
3. Tous prêts : serveur → `phaseChange` (`chooseWords`) puis `yourTask` (`kind: "word"`).
4. Chaque client → `chooseWord`. Tous ont choisi : serveur → `phaseChange` (`draw`, `stepIndex: 0`) puis `yourTask` (`kind: "draw"`, `prompt` = mot d'un autre joueur).
5. Pendant le dessin : client → `stroke` / `clearCanvas`, serveur relaie. Fin : client → `submitDrawing` (ou timeout). Serveur → `drawingResult`.
6. Serveur → `phaseChange` (`guess`) puis `yourTask` (`kind: "guess"`, `prompt` = `dataUrl`). Chaque client → `guess`.
7. Serveur → `phaseChange` (`draw`, `stepIndex: 1`), etc.
8. Toutes les étapes finies : serveur → `phaseChange` (`final`) + `results`.
9. Chaque client → `newRound`. Tous ont voté : serveur → `roundReset` + `playerList` (statuts prêts remis à `false`), retour au point 2.

---

## T0.2 — Arborescence et rôle des modules

```
.
├── server.js              # Point d'entrée : Express + http + WebSocketServer. Câble lobby et rooms. (King)
├── src/
│   ├── lobby.js           # Connexion, pseudos, playerList, ready, routage des messages, envoi ciblé. (King)
│   ├── rooms.js           # Table des rooms, codes, création / recherche, une instance lobby+game par room. (Fedi)
│   ├── game.js            # Moteur : phases, timers, attribution des mots, historique, résultats, reset. (Fedi)
│   └── words.js           # Liste de mots proposés (optionnel). (Fedi)
├── public/
│   ├── index.html         # Structure des écrans. (Greg)
│   ├── app.js             # Connexion WebSocket, état client, rendu des écrans, canvas. (Greg)
│   └── style.css          # Styles. (Greg)
├── PROTOCOL.md            # Ce document. (King)
├── ORGANISATION.md        # Répartition des tâches. (King)
└── README.md              # Rendu final. (King)
```

Règles de dépendance :

- `server.js` → `rooms.js` → `lobby.js` → `game.js`.
- `game.js` ne connaît **ni** les sockets **ni** `ws`. Il reçoit des fonctions de transport.
- `lobby.js` ne contient aucune règle de jeu.
- Le front ne contient aucune règle de jeu. Il réagit aux messages du serveur.

---

## T0.3 — Interface lobby ↔ moteur

### Côté moteur (`src/game.js`, Fedi)

```js
/**
 * Crée le moteur d'une room.
 * @param {object} options
 * @param {(target: string|'all', message: object) => void} options.send
 *   Fonction fournie par le lobby. Envoie un message à un joueur (`playerId`)
 *   ou à tous les joueurs de la room (`'all'`).
 * @returns {Game}
 */
function createGame({ send }) { ... }

// Game
game.addPlayer(playerId, pseudo)      // ajoute un joueur (spectateur si une manche est en cours)
game.removePlayer(playerId)           // retire un joueur / gère la déconnexion en cours de manche
game.setReady(playerId, ready)        // met à jour le statut prêt, démarre la manche si tous prêts
game.handleMessage(playerId, type, payload)
  // type ∈ 'chooseWord' | 'stroke' | 'clearCanvas' | 'submitDrawing' | 'guess' | 'newRound'
  // Le moteur valide la phase et l'auteur, puis envoie les réponses via `send`.
game.getPlayerState(playerId)         // { spectator } — utile au lobby pour `welcome`
game.destroy()                        // nettoie les timers (fermeture de room)
```

Le moteur est seul responsable des messages `phaseChange`, `yourTask`, `stroke`, `clearCanvas`, `drawingResult`, `roundEnded`, `results`, `roundReset`. Il n'envoie jamais `welcome`, `playerList` ni `roomCreated`.

### Côté lobby (`src/lobby.js`, King)

```js
/**
 * @param {(playerId: string, message: object) => void} broadcastAll
 * @param {(playerId: string, message: object) => void} sendTo
 */
function createLobby({ broadcastAll, sendTo }) { ... }

// Lobby
lobby.onJoin(socket, { pseudo, roomCode }) // valide le pseudo, crée le playerId, appelle game.addPlayer,
                                           // envoie welcome, diffuse playerList
lobby.onMessage(playerId, message)         // traite ready (lobby) ; sinon route vers game.handleMessage
lobby.onClose(playerId)                    // appelle game.removePlayer, retire le joueur, diffuse playerList
lobby.getPlayers()                         // liste pour playerList : [{ playerId, pseudo, ready, connected, spectator }]
```

- C'est le lobby qui construit et diffuse `playerList` (King).
- C'est le lobby qui fournit `send` au moteur (adaptateur vers les sockets de la room).
- Le lobby passe `roomCode` et les fonctions de transport à `rooms.js` pour créer une room.

### Côté rooms (`src/rooms.js`, Fedi)

```js
function createRoomManager({ broadcastAllFactory, sendToFactory }) { ... }
rooms.createRoom()            // génère un code court (ex. 4 caractères), crée lobby + game
rooms.getRoom(code)           // retourne la room ou null
rooms.removeRoomIfEmpty(code) // nettoie une room vide
```

---

## Points à valider par l'équipe avant de coder

1. **King + Fedi** : valider les signatures T0.3 (noms de fonctions et forme de `send`).
2. **King + Fedi** : valider la rotation des mots (nombre d'étapes = `N - 1` ?) et les durées `chooseWords` / `guess`.
3. **Greg** : valider que chaque écran est couvert par un message du tableau T0.1.
4. Créer les branches (T0.4) et activer la protection de `main` (T0.5).
