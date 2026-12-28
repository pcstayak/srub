# Srub / Сруб — project roadmap

## Current baseline (v0.7.1)
- [x] Four additional modular powers and illustrated character cards/avatars.
- [x] 2–4 player rooms, variable pawn distribution and shared charcoal pawn.
- [x] Live draft actions, stepwise undo and explicit commit, with controls beside the acting pawn.
- [x] Placement-specific two-line announcements and planter-only fly agaric control in multiplayer.
- [x] Per-pawn status, instant hover/touch hold, compact opponent plaques, center announcements.
- [x] Persistent nickname profiles; crown/root water earned by winning and prerequisite-gated unlocks.
- [x] Organic vertical trunk, expanding crown/root paths; locked node name only, unlocked bestiary hover.
- [x] Shared or possessed doll cannot win by height; singular patron names.
- [ ] Playtest balance of all six patrons, particularly possession and neutral-pawn interactions.
- [ ] Evaluate progression pace (1 win per node initially), add deeper antagonistic branches and unlock requirements.
- [ ] Achievements and lifetime statistics beyond the water economy; optional account recovery/auth if private nickname-only play expands.

## Historical milestones (v0.6.5)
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

## Future milestone: Древо персонажей — крона и корни
**Status: visual prerequisite graph and starter roster implemented in v0.6.5; persistent profiles, rewards and actual graph unlock rules remain deferred pending design approval.**

User's concept:
- A single visual progression graph shaped like a tree, with branches/crown above and roots below.
- Revised reward rule: winning a match earns one point in the affinity of the winning character (crown or roots). Losses do not earn progression points. Spend each resource on characters in its corresponding region, subject to prerequisites.
- Candidate resource names: Leaves / Seeds (Листья / Семена). Keep affinity separate from node region so both starter characters can sit on the trunk while earning different resources. Confirm starter affinities and resource names before implementing rewards.
- Nodes are linked by prerequisites: players cannot unlock an arbitrary character immediately. The graph can branch or converge rather than being a strictly linear progression.
- The two routes should reinforce the folkloric antagonisms and relationships in the roster (e.g., keeper of the home vs keeper of the forest), without automatically implying good vs evil.
- Unlocks belong to each player, not to the room. Support persistent user profiles and validate available character choices and unlock requirements against individual progress.

Future technical/design tasks:
- [ ] Design the actual graph, character nodes, prerequisites, and point costs; get user approval.
- [x] Keep Домовой and Леший as the two starting unlocked characters on the trunk.
- [ ] Confirm reward affinity for both starters, define the remaining roster and rules for branching/converging prerequisite paths.
- [ ] Decide profile identity/authentication and lightweight durable storage, keeping the initial preference for Vercel-native infrastructure in mind.
- [ ] Implement independent crown/root balances and unlocked-character sets.
- [ ] Credit each eligible completed match exactly once on the server (avoid duplicate rewards on reconnect/retry).
- [ ] Define eligibility for draws, resignations, abandoned games, local matches, and repeated rematches.
- [ ] Enforce prerequisites and ownership server-side when unlocking or selecting characters.
- [x] Build the expandable visual crown/roots graph; show locked and unlocked nodes and prerequisite connections.
- [ ] After approving progression rules, show reachable nodes, available points and exact unmet requirements.
- [ ] Test persistence, concurrent updates, and progression across devices.

New powers and balance can be iterated in the playtest roster; durable progression remains deferred.
