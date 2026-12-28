# Srub / Сруб — project roadmap

## Current baseline (v0.9.1)

- Opponent plaques use the material closest to the patron’s wooden doll; reuse the existing four-material pool, with material-specific ink colors.

- Persistent actor and phase line; inset avatar alignment; animated named victory overlay on the final board with rematch and leave. Detailed statistics are no longer displayed.
- [x] Four additional modular powers and illustrated character cards/avatars.
- [x] 2–4 player rooms, variable pawn distribution and shared charcoal pawn.
- [x] Live draft actions, stepwise undo and explicit commit, with controls beside the acting pawn.
- [x] Placement-specific two-line announcements and planter-only fly agaric control in multiplayer.
- [x] Opponent-name turn banners, supported-device turn vibration, full multi-step movement range with one-tap paths and stepwise undo.
- [x] Per-pawn status, instant hover/touch hold, compact opponent plaques, center announcements.
- [x] Supabase-only production storage and Realtime synchronization; legacy testing progress retired.
- [x] Persistent nickname profiles; crown/root water earned by winning and prerequisite-gated unlocks.
- [x] Extra-action tokens, one-round mushroom lifetime, distinct wolf/giant targets, default host-controlled roster override, and remote move animations.
- [x] Organic vertical trunk, expanding crown/root paths; locked node name only, unlocked bestiary hover.
- [x] Shared or possessed doll cannot win by height; singular patron names.
- [x] Four more patrons: Rusalka (radial pull), Nochnitsa (radial push), Mara (source-specific active theft / passive borrow), Vodyanoi (persistent paired pools).
- [x] Paired pools automatically transport on entry; validate both cells, count the crossing as one action.
- [x] Generalized pawn-level porcini immunity; deeper graph tiers and original cards, avatars, carved dolls and tokens.
- [ ] Add a future patron that removes persistent water and/or other permanent tile statuses.
- [ ] Playtest balance of all ten patrons, particularly possession and neutral-pawn interactions.
- [ ] Evaluate progression pace (1 win per node initially), add deeper antagonistic branches and unlock requirements.
- [ ] Achievements and lifetime statistics beyond the water economy; optional account recovery/auth if private nickname-only play expands.

## Historical milestones (v0.3–v0.6.5)
These are historical release notes, not the current rules or active backlog.
- [x] 19 hexes, free alternating placement, random first player, direct move/build, immediate height victory, ruined-house blockers.
- [x] Russian interface, drag-and-drop, room code, remote state synchronization.
- [x] Approve and implement powers: Домовой — Оберег; Леший — Бурелом (temporary, blocks movement and construction). Both currently have two uses each. Usage limits live on individual power definitions, not in a global rule. Each creature has exactly one power; the separate catalog/module assignment is configurable.
- [ ] Play-test and balance the two powers.
- [x] Verify the Vercel production deployment.
- [x] v0.5: original birch-forest backdrop, WebP pawn, building and status-effect sprites; responsive interactive hex grid and light autumn-themed UI.
- [x] v0.5.1: first and second timber levels, finished house, burned-out ruin; victory is entering a finished house from level 2 (unchanged engine rules).
- [x] v0.5.2: hide pawn/height/ruin labels, show invalid-move explanations, verify neutral construction and opponent-warded house victory for both spirits.
- [x] v0.5.3: illustrated wooden last-move source/destination and construction markers replace the old badges.
- [x] v0.5.4: rotating path arrows on departed tiles, separate hammer; both appear together if needed, no arrival badge, prepared for multi-step routes.
- [x] v0.6: shared-edge movement history, streamlined board header, Оберег targets existing structures and blocks movement/construction without adding a level.
- [x] v0.6: nickname/code entry, per-player starter arsenals, ready countdown, separate results, session statistics, tree preview, mutual rematch returning to character selection.
- [ ] Play-test art legibility and balance; add dedicated folklore character portraits after the board style is accepted.

- [x] v0.6.1: renamed to Srub / Сруб; independent Russian and English language selection across all screens.

- [x] v0.6.2: production placement conflict fix; use metadata ETag before consistent body read and safely retry CAS conflicts.

- [x] v0.6.3: instant visual pawn placement while a move is being validated; rollback only on rejection, no gameplay changes.

- [x] v0.6.4: bilingual bestiary cards accessible through the tree before play and after results; approved Domovoy and Leshy character art with Belarusian names, regional folklore and separate game backstory. Keep pawn symbols and dynamically render the assigned power and limit.
- [ ] Future characters: use Belarusian folklore as the cultural foundation (especially Polesia and Belarusian village/woodland traditions); draw selectively on distinct neighboring Slavic, Baltic and Finnic traditions. Use cited folklore and original lore separately. Approve new portraits and powers before adding them.

- [x] v0.6.5: expandable, tree-shaped crown/root prerequisite graph with starter nodes on the trunk; data-driven layout and empty branch tips. No new characters, costs or unlock behavior.

## Progression milestone: Древо персонажей — крона и корни
**Status: implemented in v0.7.0; current details in DESIGN.md. The original concept below is retained for context.**

User's concept:
- A single visual progression graph shaped like a tree, with branches/crown above and roots below.
- Revised reward rule: winning a match earns one point in the affinity of the winning character (crown or roots). Losses do not earn progression points. Spend each resource on characters in its corresponding region, subject to prerequisites.
- Final resource names: Живая вода / Living Water and Мёртвая вода / Dead Water. Starter affinity remains separate from node region.
- Nodes are linked by prerequisites: players cannot unlock an arbitrary character immediately. The graph can branch or converge rather than being a strictly linear progression.
- The two routes should reinforce the folkloric antagonisms and relationships in the roster (e.g., keeper of the home vs keeper of the forest), without automatically implying good vs evil.
- Unlocks belong to each player, not to the room. Support persistent user profiles and validate available character choices and unlock requirements against individual progress.

Implementation and follow-up:
- [x] Domovoi and Leshy as starting nodes, assigned Living and Dead Water respectively.
- [x] Nickname-based persistent profiles in Supabase Postgres, individual water balances and unlocks.
- [x] Server-side prerequisites, branch costs, unlocked-only selection and idempotent match credit.
- [x] Graph layout, locked/unlocked states, hover details, cost and unmet prerequisites.
- [x] Unit/integration tests for persistence, concurrent writes, reward idempotency and room-to-room progression; production profile-creation and tree smoke test.
- [ ] Playtest real progression across devices and longer rematch sessions; monitor Supabase Realtime and Vercel free-tier usage.
- [ ] Add more tiers, branching/converging prerequisites, and more patrons after their mechanics and art are agreed.
- [ ] Decide whether to refine reward eligibility for very early resignations and whether to add draws.
