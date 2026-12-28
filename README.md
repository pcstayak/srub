# Srub / Сруб — v0.9.1

An original, small Russian/English 2–4 player strategy prototype with Slavic spirits.
The approved baseline uses a compact 19-hex board, alternating free placement, and turn-based elevation and route-denial tactics. Original hand-illustrated autumn forest and transparent WebP artwork replace the schematic graphics. The current rules, design decisions and outstanding plans are recorded in [DESIGN.md](DESIGN.md) and [ROADMAP.md](ROADMAP.md).

## Current rules and interface (v0.9.1)

- Four pawns on the original 19 hexes: two each in 1v1, one each plus a shared charcoal pawn for three players, one each for four players. The starting player places the charcoal pawn last; the current controller uses their own patron power. Only a player’s own doll may win by climbing from level 2 to level 3; the shared and possessed dolls must complete an ordinary turn.
- Ten singular patrons exist. Домовой / Оберег, Леший / Бурелом, Волколак / Волчий шаг (up to two movements with the same pawn without revisiting a tile), Волат / Исполинская сила (up to two builds with the same pawn on different tiles), Знахарка / Боровик, Ведьма / Мухомор, Русалка / Зов русалки, Ночница / Ночной крик, Мара / Чужой облик, Водяной / Водоворот. Online profiles begin with Домовой and Леший; permanent unlocks remain in the tree. For playtesting, all ten are selectable by default; the host can turn off Developer mode → Allow all characters. Local practice has all ten. Знахарка and Ведьма have two mushroom tokens each, expiring at the start of the planter’s next turn if unconsumed. Occupied tiles may consume them immediately.
- Porcini protects an individual pawn from tile restrictions and hostile powers (forced movement, possession and mimicry) through the end of its owner's next turn; fly agaric grants control for one complete turn: in a duel to the eater’s opponent, in three- or four-player games exclusively to the planter. If that planter has been eliminated, the mushroom is consumed without transferring control. A protected pawn ignores fly agaric. These are fictional magical effects. Temporary wards and windfalls expire at the owner's next turn. Eliminated players' pawns are removed; remaining players continue. A player with no available pawn solely because of temporary possession skips the turn rather than being permanently eliminated.
- Русалка and Ночница have two uses each. Select the token and a controllable casting doll, before or after moving. Rusalka pulls all eligible enemy dolls within two hexes one step toward it; Nochnitsa pushes all adjacent enemies one step directly away. Geometry determines direction. Equally aligned directions are resolved deterministically to move as many victims as possible. Ruins, absent/occupied destinations, restrictions, climbs greater than one and immunity prevent displacement. The caster's own, shared charcoal, and currently caster-controlled dolls are not targets; no forced climb wins. All displacements are one undoable action.
- Мара borrows once per turn from a specific adjacent opponent doll. Her tablet displays available power types; select a source doll, then use its reserve power with her casting doll, charging the source player's stock only on actual use. Borrowed passives last the current turn and can extend the current move/build phase. A prior move still counts, and all same-pawn/no-repeat restrictions apply. Choosing a source and consuming its token are separate undo steps. Exhausted sources, immune pawns, and another Mara are ineligible.
- Водяной has two permanent water tokens, placed on adjacent vacant ground as extra actions. The owner/controller enters a single unpaired pool normally. Once paired, entering either immediately teleports the pawn to the other as one core move or forced landing; a blocked exit prevents entry. Build from the exit after voluntary movement. Other players cannot enter; construction is blocked for everyone. Porcini immunity bypasses both restrictions but grants no teleport. Pools persist through elimination; no removal mechanic yet. A stolen water token creates a pool owned by Mara, and two of her own pools link.
- Progression: Crown → Знахарка → Русалка → Водяной; Roots → Ведьма → Ночница → Мара. Each new node costs one water of its branch; developer override remains on by default.
- Placement is immediate. All movement/build/power actions are live but provisional until the carved checkmark confirms the turn. The carved reverse arrow undoes one action at a time, including a winning move and consumed effects. The server validates and publishes every change. Spectators see actual changes but not targeting guides. New rooms use this turn flow.
- The viewer’s tablet is below the board, with compact opponent avatars above. Undo and end-turn controls travel with the acting pawn; the optional second-move power substitutes a construction button while the player can choose to stop moving. Setup announcements show the active player’s name and a distinct placement instruction, including the shared charcoal pawn. Card and avatar art share the same character. Hover or touch-hold (200ms) to inspect powers and pawn statuses.
- Host chooses capacity before creating a room; all participants join using the same code, pick from all patrons by default (or their own unlocked patrons if the host disables the override), and vote Ready. Duplicate patrons remain prohibited in duels; 3–4-player online rooms allow repeats with seat-colored collars. On results, all participants vote for rematch.
- Bilingual UI. Room state and session score remain ephemeral. Nicknames resolve to persistent profiles in the private Supabase Postgres database, without registration. Crown victories grant 1 Living Water (Живая вода), root victories grant 1 Dead Water (Мёртвая вода). Unlocking a connected node costs 1 matching water. Domovoy earns life and Leshy death. Unlocked nodes reveal cards and become selectable; locked nodes show a name but no ability details. Practice sessions do not grant water.

Production uses Supabase Postgres, with private room and profile tables accessible only by the Vercel API. Realtime sends small revision notifications rather than continuous polling. There is no registration: anyone who knows a nickname can use its profile. Use private, distinct nicknames. Supabase is the sole production persistence provider. Pre-Supabase playtesting profiles are retired; there is no data import.

All reserve tokens are additional actions before movement, between movement and construction, or after construction before End Turn. Mandatory movement and building still apply. Token use is separately recorded and reversible. Observers see a short lift–slide–settle animation for remote doll moves and undos, with coalesced steps following the recorded route. Buildings appear immediately; the acting player sees changes directly.

Opponent turn banners name the active player. On supported devices, the online player receives one short vibration when their turn or placement begins. Selecting a multi-move doll shows all reachable destinations (double dots indicate two-step paths); click or drag directly to one. The shortest legal route is chosen with a stable direction-order tie break. Undo and movement counts remain stepwise; alternate routes can be taken manually.

A persistent status line beneath the opponent plaques names the active player and shows placement progress or the current turn and action. It is visible to every player. Victory is announced on the final board with a short animated plaque, Rematch and Leave; all online players must vote to rematch. The winner’s earned water is shown without detailed statistics. Fullscreen remains active until leaving the board. Local rematch needs one click.

Opponent plaques reuse the four existing illustrated tablet materials, selected by the patron’s doll palette rather than seat index. Golden dolls use clay, green dolls use slate, dark-brown dolls use ash wood, and red-brown dolls use redwood. The viewer’s own birch tablet and duplicate-patron collars remain unchanged. Each material has coordinated readable ink: pale lichen, warm parchment, walnut, or earth-brown, instead of pure black or white.

The sections below document earlier versions and are retained as release history.

## Match settings token and static charcoal (v0.6.13)

The playing field contains no administrative controls between its tablets and hexes. A carved settings token on the viewer's tablet opens a compact dialog with match/turn information, the online room code and connection status (where applicable), rules, fullscreen and surrender. The RU/EN selector is available only on the landing screen. The dialog is inside the persistent fullscreen root, and incoming room updates continue while it is open. Active pawn and token outlines are static dry-charcoal marks with uneven pressure, partial second strokes and dust; the running animation has been removed. Cormorant Garamond Bold is bundled with its OFL license for player names and prominent labels; locally hosted Lora remains for smaller text. Both fonts cover Cyrillic and Latin. No game rules or online behavior changed.

## Board-only match and forest-floor details (v0.6.11)

The playmat contains match status, room code, resign, fullscreen, rules and both language choices. Native fullscreen targets the persistent match root so action renders do not exit it; unsupported browsers have a board-only focus fallback. The match ends by returning to the ordinary results screen. Dialogs and drag previews live inside the fullscreen root. Standard build targets display the illustrated hammer, while placement uses a quiet dot. The playmat illustration itself contains asymmetric, unique ambient forest-floor details, without cloned tile art or extra gameplay information. Lora is bundled locally with its OFL license and supports Cyrillic and Latin; it is used for the match and brand. No rule changes.

## Dry-charcoal readiness (v0.6.10)

Playable pawn cells and ability reserve tokens use original irregular alpha stamps with variable stroke widths, dark grain, worn patches and transparent paper pores. The shared animation moves a soft pressure wave across the stamp rather than drawing ruler-straight dash segments. Selection and reduced-motion states retain a static textured outline. The source generator is `scripts/render-charcoal.mjs`; both web-ready masks are committed, so no rendering dependency is needed at runtime. No gameplay or layout changes.

## Unified illustrated clearing and charcoal readiness (v0.6.9)

The match now uses a single illustrated scene with embedded bark tablets, one continuous forest floor and quiet scenic details. The active UI controls remain ordinary responsive elements. Instead of gold light, playable pawn cells and ability tokens have substantial marching charcoal outlines (static for reduced motion). The viewer comes first in player lists, match tablets, results and rematch votes; local play keeps seat 0 at the top. Pawn and tablet portrait sizes are reduced. All rules, action targeting and authoritative seat identities are unchanged.

## Illustrated player trays and physical ability tokens (v0.6.8)

The illustrated player tablet is a reusable transparent WebP sheet of peeled birch bark, showing the warm inner face and curling white outer bark at its ends. Player name and portrait, drawn token wells and a turn indicator are rendered independently. Both trays join the board edges; each remaining ability use appears as its actual illustrated Ward or Windfall piece. The current player's playable tokens and movable/acting pawn cells have a pronounced amber glow. Spent wells remain empty; larger or unlimited reserves use a counted stack. The visual position of an identical spent token is client-local, while legal targets and remaining uses remain authoritative.

Ordinary construction is the default immediately after movement. Clicking a glowing token filters the board to its legal targets; clicking it again, an invalid tile or Escape cancels. Drag a token directly to a legal target to apply it; an invalid drop returns it without using a charge. The same `turnActions`/targeting model handles clicks and drags, without a build/power or experimental interface switch. Power and build drops use a presentation-only prediction while server validation is pending. Changing the creature-power assignment automatically picks the assigned power's art, charge count and targeting.

## Previous board-first prototype (v0.6.7)

The match screen is now a compact table: the opponent at the top (seat 1 in local play), the board in the center, and the local player at the bottom. The active player is highlighted and power charges are shown as pips. Tap either player's power icon to read its description; phase instructions, repeated victory rules, and last-turn paragraphs have been removed from the match screen.

In v0.6.7, a temporary browser-local **Tile / Action** switch allowed playtesting both interaction styles (superseded in v0.6.8). Tile (default) shows every legal target and both icons where actions overlap; single choices commit immediately and multiple choices open a small anchored icon menu. Click outside or press Escape to dismiss without committing. Action shows an icon dock on the active player's strip if there are multiple action groups; selecting an icon filters the board to its legal targets. Both use the presentation-only `public/ui/turn-actions.js` model and the same existing, authoritative room actions. The preference is saved locally; it does not change or synchronize gameplay state. No gameplay, persistence or progression rules have changed.

## Actionable pawn highlights (v0.6.6)

A subtle pulsing amber glow marks the current player’s pawns with legal moves, then follows the acting pawn through construction or ability use. The glow is hidden while requests are pending, during placement, on the remote opponent’s turn, and after game over. Reduced-motion preferences retain a static highlight. No rules change.

## Languages

The header provides RU / EN. Russian is the default. The selected language is saved independently in each browser; switching it changes the presentation, not room state or the other player’s setting. All labels and canonical server errors are translated through `public/i18n.js`. Player nicknames are unchanged.

## Character bestiary (v0.6.4)

The character tree is accessible from character selection before play and from match results. Select a character node to open a responsive illustrated card, then return to the tree. The independent RU/EN preference applies to every card. Remote ready/countdown and rematch transitions take precedence over an open tree or card.

The approved art direction is Belarusian-first (particularly Polesia and Belarusian village, woodland and textile traditions), with other Slavic, Baltic and Finnic traditions treated as distinct neighboring inspirations. Folklore notes cite Belarusian regional ethnographic accounts and are separated from fictional Srub backstory. The card portrait art is separate from the small pawn sprites; the two approved illustrations have been exported from the original diptych to WebP. 

- `public/creatures/bestiary.js`: singular names, Belarusian aliases, fictional lore, historical notes and source links.
- `public/art/catalog.js`: separate portrait URLs (not pawn art).
- `public/ui/character-card.js`: joins the creature, portrait, localized folklore and currently assigned power at render time; usage comes from the power's `maxUses` and supports unlimited use.
- `public/i18n.js`: both languages, including lore. Power descriptions are canonical across cards, rules, selection and gameplay.
- This release adds no profile, unlock, scoring, server-schema or gameplay changes.

## Crown and roots graph (v0.6.5)

The tree is an expandable prerequisite graph, not a fixed illustration. Add a creature's node to `public/creatures/progression.js` with its ID, region (`trunk`, `crown` or `roots`) and prerequisite IDs (`requires`). The trunk's nodes define the default unlocked starter roster. Crown and root nodes need at least one prerequisite; multiple prerequisites and branching are supported. The layout validates the graph and computes depth, spacing, connections and scrollable dimensions without hardcoded creature coordinates. Configure the creature, power, bestiary art and translation catalogs as before. Registered locked nodes can be inspected through their cards, but are not unlocked by viewing them.

- `public/ui/tree-layout.js`: validates the graph; lays out regions, ranks, connection paths and open branch tips for undesigned regions.
- `public/ui/character-tree.js`: renders the connections and keyboard-accessible creature buttons; uses the player's current unlocked list for presentation.
- Open tips are undecided branches, not unlockable characters. The updated reward design awards a point for a win based on the winning creature’s crown/root affinity, not for a loss. The two resources unlock characters only in their matching region. Starter affinities, resource names, costs, match eligibility, profile persistence and unlock validation are still deferred until approved. No progress is awarded yet.

## Visual architecture (v0.5)

- `art-source/`: the original concept, full-resolution empty forest background, transparent 3×3 generated sprite atlas, and separate burned-house sprite. These are editable artwork masters; they are not served to browsers.
- `public/assets/`: individually trimmed and optimized WebP files for the forest, lobby preview, two timber construction stages, a completed house and a burned-out ruin, both creature pawns, ward, windfall, gate and an illustrated construction marker.
- `public/art/catalog.js`: maps creatures, building heights, effect kinds and route-marker kinds to image URLs, independently of the power and rule modules.
- `public/art/route-markers.js`: converts ordered movement paths into shared hex-border highlights and independent construction marks; falls back to legacy from/move records.
- `public/style.css`: draws a precise, responsive hex grid over the illustrated background, positions the sprites, and highlights legal targets and last actions. A restrained moss-green highlight marks every common edge crossed on the movement path. The independent hammer marks construction, including construction on a departed tile. The final destination has no arrival badge. There is no tile geometry baked into the background.
- `scripts/export-assets.sh`: re-exports the web-ready sprites from the original artwork in the fixed atlas order; requires ImageMagick 7. If replacing individual artwork rather than the entire atlas, export transparent WebP files to the same paths.
- `scripts/build-demo.mjs`: bundles the game modules and embeds the images and CSS as data URLs, so the standalone demo works completely offline. The Vercel build serves separate files for browser caching.

No Phaser, PixiJS, additional runtime packages or external art services are required. Dedicated narrative character portraits are a future art pass.

## Quick start on a computer

Node 22+ is required.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Create a game on one device and use its six-character code on another browser on the same network (the other device must use the first computer's LAN IP address, e.g. http://192.168.1.10:3000). For a single-device trial, use «Пробная игра на одном устройстве». The local server stores sessions only in RAM. A server restart clears them.

Run the engine and service tests: `npm test`.

Build an offline, standalone local-only demo: `node scripts/build-demo.mjs`. Open the resulting HTML file in a browser.

## Deploy on Vercel (Hobby)

1. Put this directory in a Git repository and push it to GitHub or another repository supported by Vercel. No terminal is required: create a private repository named `srub` at https://github.com/new without initializing a README, extract the project ZIP, and upload the extracted contents (including hidden `.gitignore`) via the repository’s upload page. Make sure `package.json`, `vercel.json`, `public/` and `api/` are directly at the repository root.
2. In Vercel, import the repository as a new project. Select framework preset **Other** (the included vercel.json already defines the static build and API route). Keep the root directory at the project root.
3. Connect a dedicated Supabase project to Vercel and enable production environment variables. The backend requires `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`) and `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`). For Realtime, provide `SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, or legacy anon-key variants). Never expose a server key to the browser.
4. Apply `supabase/migrations/20261228_srub_storage.sql` to that project via the SQL Editor or migrations. Deploy/redeploy after connecting Supabase.
5. Open the deployment URL on each device. Player 1 enters their nickname and creates a room; others join using its code. All choose a character and press Ready.

The Vercel function reads/writes a private room row and persistent profile rows. Each conditional write compares a unique ETag in the same atomic SQL statement, ensuring that concurrent requests cannot overwrite a newer state. Room codes are public invitations, not seat credentials: each seat receives a separate secret for refresh recovery. Rooms expire after 24 hours without a write and are pruned when a new room is created; profiles do not expire. Room state and series score are still ephemeral. No previous testing data is needed or imported.

Sync uses a Realtime broadcast with only a revision and an unguessable per-room topic, then the existing authenticated API fetches authoritative state. While connected the client reconciles once a minute as a safety net, or at the exact countdown deadline. If the websocket disconnects, it retries with backoff and polls every four seconds until restored; failed HTTP reads back off as well. Hidden pages disconnect and reconcile on resume. Every gameplay action is still individually validated and persisted so refresh recovers mid-turn state. Monitor free-tier Realtime usage and Vercel functions; no other storage provider is required.

References:
- https://supabase.com/docs/guides/realtime/broadcast
- https://supabase.com/docs/guides/realtime/protocol
- https://supabase.com/pricing
- https://vercel.com/docs

## Room lifecycle (v0.6)
- Host/join: nickname and optional six-character code; no account required.
- Lobby: each player chooses a character from their own starter roster. Both currently have Домовые and Лешие unlocked. Characters must be distinct so the pawn art remains unambiguous. Click your selected card again to release it before readying. A ready player can unready to change.
- Both ready → a single server-side timestamp starts a three-second countdown (can be cancelled before the deadline) → automatic alternating placement. The countdown's transition is derived from server time, with no persistent timer or worker.
- Victory, inability to move or resignation immediately opens a separate results view. Shows real moves, constructions, powers used, room wins and losses. A power-only action is not counted as construction. No persistent achievement, point rewards, or unlock transactions yet.
- The tree button opens a preview of the crown/root layout and currently unlocked starter characters. Actual graph prerequisites, reward eligibility, profiles and costs remain to be designed.
- Each participant independently votes for a rematch; either can withdraw their vote until both agree. Two votes clear ready states and selections, retain the room score, alternate the starting player and return to the lobby.
- Session isolation: v0.6 uses a new room schema/storage prefix and browser session key. Version 0.6.1 uses the Srub storage prefix and browser session key; rooms from the previous branding cannot be resumed. The v0.6.2 storage fix preserves this namespace and session key, so existing Srub rooms can continue after redeployment if they have not expired.

## Approved base rules (unchanged since v0.3)

See «Правила игры» in the app.

- 19 ground hexes, two spirits per player, no fixed starting cells.
- The first player is randomly selected by the server (or the local browser for the demo). Players place alternately A → B → A → B on any vacant cell. The first placer takes the first move. Rematches alternate the starting player and return both players to character selection.
- Select one of your spirits and move to a free adjacent hex without a ruin. Climb at most one level; descend as far as desired.
- After moving, build once on a free neighboring hex. Build on ground to create the first timber level; build again for level 2; finish the house for level 3. Building on a completed house instead permanently ruins it. Structures are neutral: neither player owns a building, and either may enter or build on them subject to the same rules. The space you vacated can be built on.
- Invalid movement attempts now explain the exact restriction; pawn numbers, structure labels and player-card height numbers are hidden. The accessible tile descriptions retain the height and state. A ruined tile cannot be entered or built on. The internal state retains the legacy `roof` flag and action kind for compatibility; only the art and terminology changed.
- Entering a completed house from level 2 with either spirit ends the game immediately; no further construction. A player unable to make a legal turn loses.
- Each creature has exactly one selected power. The standard move/build rules and ordinary victory condition are unchanged. No progression system is implemented yet.

## Powers (v0.6)

- **Домовой — Оберег:** twice per game, instead of constructing, ward an adjacent vacant existing structure (level 1, level 2 or completed house). No level is added. The cell blocks movement and construction for both players until the start of the power owner's next turn. Ground and ruins cannot be warded.
- **Леший — Бурелом:** twice per game, select the power during the building phase and click an eligible adjacent vacant ground hex. This substitutes for construction, leaving height 0. The temporary windfall blocks movement and construction until the start of the owner's next turn.
- A power only consumes a use if its legal action is committed by the engine; selecting the power button does not spend it.
- The existing inability-to-move defeat rule applies during temporary effects as well. Effects expire before checking movement for the owner's following turn.
- The buttons switch the active targeting mode; they do not add a confirmation step.

## Modular power architecture

- `public/creatures/catalog.js`: creature identities, presentation and exactly one `powerId` per creature. Reassign by editing the ID; do not modify rules.js.
- `public/powers/catalog.js`: register new power definitions. Each definition owns its name, description, icon, `maxUses` (integer or null for unlimited), instructions and action label.
- `public/powers/obereg.js`, `public/powers/burelom.js`: pure candidate generation (`actions(ctx)`) and application (`apply(ctx)`) for each special action. Return action objects keyed by target and powerId; the dispatcher validates against legal candidates. The module can also provide optional `modifyMoves`, `modifyBuildActions` and lifecycle hooks (`onTurnStart`, `onMove`, `onBuild`, `onTurnEnd`). Candidate hooks must be side-effect-free; application hooks mutate the cloned, already-authorized state.
- `public/engine/power-engine.js`: dispatch, usage accounting, optional callbacks, independent per-power limits. Each match records the assigned power ID and uses spent for each seat; it stores serializable data only, not functions.
- `public/engine/status-effects.js`: shared data-driven restrictions on move/build targets, ownership rules and expiration. Effects are serialized alongside positions and board and consumed by both UI and server.
- `public/engine/board.js`: board geometry, occupancy and default construction.
- `public/rules.js`: generic validation, turn phases, victory and defeat. It does not inspect creature names or specific power IDs.

Add a new module, register it, and set a creature's powerId. For the build-phase API, special candidates must have unique targets per power; more elaborate multi-step abilities may need an extension to the UI/phase model. Use `npm test` for rule, modular-reassignment, usage-limit, expiration and service regressions. `node scripts/build-demo.mjs` bundles the same module graph into the standalone HTML with esbuild.

## Interaction

A legal drop or click immediately draws the moving spirit at its destination while the server confirms the action. The preview is presentation-only and tied to the submitted revision; further moves and building remain disabled until confirmation. A rejected move restores the authoritative position.

- Click an empty highlighted hex during placement.
- Click a spirit, then a highlighted destination; or drag a spirit directly onto a legal hex. Both mouse and touch dragging are supported.
- The move commits immediately when accepted; then click a legal building cell. The build type is automatic, with no confirmation or undo.
- The current phase is synchronized independently. Reloading an online match during construction preserves the already committed move. The standalone demo is temporary and does not preserve a local match on page refresh.
- Wooden tiers are stacked visually; a shared edge indicates each movement segment and a hammer indicates actual construction. The board has no legend, decorative title, or repeated footer instruction. Desktop and mobile controls stay in Russian.

**Lore:** household and forest spirits contest a deserted khutor. They manipulate the old log structures to control the high ground.

## Structure

- public/room-flow.js: pure room lifecycle, independent character arsenals, ready/countdown, match statistics and mutual rematch.
- public/rules.js: pure game engine (shared between browser and server).
- public/app.js, index.html, style.css: Russian/English interface.
- lib/game-service.js: validation, seat authentication, room lifecycle.
- lib/store.js: in-memory development adapter, server-only Supabase production adapter.
- api/game.js: Vercel Function.
- server.mjs: local HTTP server.
- test/: engine and service unit tests.

Next: play-test these two powers before expanding the roster or adding the deferred character progression graph.
