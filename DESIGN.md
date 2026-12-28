# Srub — living design reference

**Current baseline: v0.7.1.** This file records settled creative and product choices so that a future session can restore the project's intent without reconstructing every conversation. See README for deployment and ROADMAP for planned work. Keep this document current as significant decisions change; no ticket process is required.

## Purpose and scope
A small, original strategy board game for family/friends to play remotely in a browser. Keep the tactical board legible and the interaction immediate. Russian and English UI, Slavic-inspired folklore with Belarusian/Polesian traditions as the starting point, selectively incorporating neighboring traditions when relevant. Game lore is fictional; documented folklore is separate and cited on bestiary cards. Do not imitate the interface, artwork, or specific assets of another game. Vercel Hobby deployment; no external DB provider. Maintain local practice, but online results alone earn progression.

## Core board rules
- Nineteen hexagonal spaces; 2–4 players. Alternating freely chosen initial placements, randomly chosen first player; rematch rotates the starting seat. 2p: two dolls each. 3p: one owned doll each plus one shared charcoal doll, placed last by the starter. 4p: one each. The charcoal doll can use the controller's patron power, move and build but cannot win by height. A possessed enemy doll likewise cannot win by height.
- Turn: move a controllable doll to an adjacent free cell, ascend at most one level, descend freely; then build adjacent to the acting doll. Buildings are neutral and can be used by everyone; build on the vacated cell if eligible. Ground → first log tier → second log tier → finished house → burnt ruins. Ruins close a tile permanently.
- Only an owned doll ascending from second tier to finished house claims height victory; commit confirms result and no build is needed. An opponent blocked from legal turns or resigning is eliminated with their dolls; last surviving player wins. When no owned/controllable doll is available solely through temporary possession, skip instead of eliminate.
- Players see actual provisional moves, building and undo in real time; not opponents' guidance overlays. Until End Turn, undo reverses one action at a time; placement is immediate. **Controls sit on either side of the acting doll**, not on the player tablet. If the second move is optional, the hammer proceeds to construction. Victory is provisional until confirmed. Setup has a name + placement instruction, with special charcoal wording.
- Both mushroom types persist until consumed; two plantings per game instead of build, including occupied eligible squares. Porcini grants temporary immunity to tile restrictions through the owner's next turn. Fly agaric transfers control through the end of the controller's next turn: in a duel to the eater's opponent; in 3–4p only to the planter (if eliminated, mushroom is consumed without control transfer). Planting on one's own pawn in 3–4p leaves that pawn under one's own control. Protected dolls ignore fly agaric.
- A patron is a single supernatural being granting its power to the player's wooden dolls, not a plural race. One modular power per patron; power definitions own their usage limit, hooks, legal targets and effects. Creature-to-power mapping is independent of art/lore and changeable in the catalog.

## Patrons and progression
| Patron | Position / water earned | Power | Limit |
|---|---|---|---|
| Домовой (Domovoi) | Trunk, Living Water | Оберег: temporary no-move/no-build on a structure | 2 |
| Леший (Leshy) | Trunk, Dead Water | Бурелом: temporary no-move/no-build on bare ground | 2 |
| Волат (Volat) | Crown, Living Water | Up to two builds with same doll | Passive |
| Знахарка (Healer) | Crown, Living Water | Боровик | 2 |
| Волколак (Werewolf) | Roots, Dead Water | Up to two moves with same doll | Passive |
| Ведьма (Witch) | Roots, Dead Water | Мухомор | 2 |

The initial graph has Domovoi and Leshy as starters on a central trunk. Crown branches are rooted in Domovoi; root branches in Leshy. All six nodes are visible: locked nodes grey, hover name only; unlocked nodes reveal portrait/card, power and lore, click to read historical information. Clicking a locked node shows cost and prerequisites, not powers. Each win gives **one Живая вода / Living Water or Мёртвая вода / Dead Water** in the winning patron's affinity. No losing reward. One matching water per initial unlock, prerequisites enforced. Subsequent characters and prices are data-driven; an unlock is permanent. Local practice is unrestricted and never earns water. Online duel selections are unique; for 3–4 players repeated patrons are permitted to avoid blocking rooms composed of starter profiles; colored collars and player identity distinguish same-patron dolls.

Nickname is the profile identity; trim/collapse whitespace, normalize NFC and ignore case, derive a stable ID. Persist profile unlocked IDs and water balances in private Vercel Blob separately from room data. No registration, password or authentication of nickname ownership; room access still requires a separate secret token. Anyone using the same nickname accesses that profile: appropriate only for trusted family/friends. Room result saved before reward settlement; record a unique room+match key in the profile and credit only once via CAS. Retry settlement on result reads/rematch; if Blob remains unavailable until the room expires, reward recovery is not guaranteed. Development store is process-memory, production profiles are persistent. No historical backfill from old ephemeral rooms.

## Visual and interaction direction
- Original board-game illustration, autumn birch forest palette: calm ivory, muted ochre, rusty red, deep charcoal, subdued moss. Not childish, not photorealistic, not hyper-detailed. Hand-cut bark, clay, slate, wooden pieces. References of broad tabletop graphic aesthetics only; maintain distinct Srub identity.
- Wooden dolls with abstract carvings, similar silhouette with subtle differences; not round face tokens or literal illustrations. Avatar and full card depict the same being with matching art; simple varied illustration angles, no repetitive front-facing portraits. Avoid heavy ornament and repeated/mirrored assets.
- Coherent single playable scene; own interactive tablet at bottom; opponent plaques at top, distinct materials, limited information. Current turn obvious. Match should work fullscreen; settings (rules, fullscreen, connection, surrender) grouped, locale switch landing only. No extraneous text, headings, legends or phase memos on the board.
- Available tile/power outlines are static uneven dry charcoal, not gold glow or running animation. Board moves: click or drag; build default click. Power token draggable/selectable and legal targets highlighted only locally. Hover immediately; touch hold 200 ms, hide on drag. Status effects on relevant dolls/tablet; grey unavailable dolls. Use thematic icons, including hammer for construction, match/fire for burning ruins; previous path is shared tile edges.
- Tree is a real expandable graph, with trunk and branching crown/roots, not a background picture of a tree. Different composition from the match; warm vellum and ink/wood branches, actual character portraits and charcoal outlines from the game's visual vocabulary. Locked node shows name only via hover; do not reveal rules in locked-node card. Show both water balances and unlock price. Support future tiers, multiple prerequisite edges and cross-branch connections without rewriting layout.
- Bundled free fonts (Lora, Cormorant Garamond) support both alphabets. Design for desktop and touch/mobile with turn controls close to active objects.

## Architecture and testing
- `public/rules.js` owns core game rules, `public/engine/` reusable board/pawn/effect logic, `public/powers/` power modules, `public/creatures/` patron catalog, folklore and progression graph. UI models in `public/ui/`; DOM in `public/app.js`; art in `public/assets/`.
- `public/room-flow.js` is shared serializable lifecycle and undo; `lib/game-service.js` authorizes room actions and validates revision, `lib/store.js` handles Blob CAS, `lib/profiles.js` owns nickname resolution and idempotent profile writes. Keep profile changes server-authoritative.
- Host/join by code and nickname → lobby choice → everyone ready → 3-second countdown → placement → game → results and rematch vote → choice again. Room expiry is 24h. Profiles do not expire.
- Test rule changes and UI models separately, then full `npm test` and `npm run build`. Check actual browser layout and interaction at desktop and narrow widths where possible, and confirm GitHub/Vercel deployment. Use a guarded non-force update to main only after tests pass.
- Future: balance progression/prerequisite costs; expand the mythological roster and tree; achievements and profile statistics; improve accessibility and art as needed. No automatic gameplay changes merely for novelty: preserve tactical interactions; consider tile effects and alternative victory conditions only after explicit design agreement. 

## Decision log — changes that must not regress

| Milestone | Decision / supersedes |
|---|---|
| Base prototype | Use 19 hexes, alternating free placement, random starter, neutral buildings, one-level ascent and confirmed height-based victory. Preserve move/build interaction and route denial. |
| First powers | Separate creature catalog from power behaviors; one power per patron, independently configurable uses. Оберег and Бурелом both temporarily block movement **and** construction. |
| Art direction | Original calm autumn forest and Slavic-inspired woodcut-like board-game aesthetic (Belarusian/Polesian folklore foundation). Wooden abstract dolls, not round tokens; finished house followed by burnt ruin. |
| Board refinement | Own tablet at **bottom**, opponents at top. Single illustrated board with textured material plaques. Static irregular charcoal replaces gold glow or marching animation. Fullscreen settings popup, no administrative bars. |
| Multiplayer and draft turns | 2–4 players, four dolls total; shared charcoal in 3p, no player elimination merely for temporary possession. Explicit end-turn with stepwise undo replaces immediate commit; provisional win confirmed through End Turn. |
| Mushrooms | Both grant tile effects until consumed; may plant under a standing pawn. Fly agaric control: opposing player in 2p, planter alone in 3–4p. |
| v0.7.0 | Controls move from tablet to active doll. Placement banner uses player name + action, not regular turn wording. Shared/possessed dolls cannot win by elevation. Singular patron identities. |
| v0.7.0 progression | Replace old preview/all-unlocked online roster with persistent nicknames, two starters, graph prerequisites and water. Win grants affinity water; losing grants nothing (supersedes initial win/crown, loss/roots concept). Domovoi life, Leshy death. One water per initial unlock. No registration or external DB. 3–4p may repeat patrons; local practice all unlocked, no rewards. |
| v0.7.1 visual follow-up | Real tapered branches, decorative autumn leaves and branching roots from graph geometry; grey opaque medallions for locked portraits, name-only hover. No literal tree backdrop. |
