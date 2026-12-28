# Working on Srub

Before changing the game, read [DESIGN.md](DESIGN.md) for the current agreed rules, visual principles, implementation architecture, and decision log. Read [ROADMAP.md](ROADMAP.md) for pending work and [README.md](README.md) for implementation/deployment context.

- Preserve the current tactical interactions, visual language, bilingual UI, and family-scale deployment unless a requested change says otherwise.
- Keep creature lore/art/identity, power behavior and progression data modular. Rules, profile rewards and unlocks are authoritative on the server.
- When changing meaningful rules or product direction, update DESIGN.md and its decision log; update ROADMAP.md to reflect work actually completed or remaining. Do not create a heavyweight ticket workflow.
- Run targeted tests and the full test suite (`npm test`, `npm run build`), then verify live deployment when applicable. Report any unverified behavior.
