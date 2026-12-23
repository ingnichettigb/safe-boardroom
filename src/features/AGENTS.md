<!-- File: AGENTS.md | Percorso: src/features/ | Ultima modifica: 2026-12-23 -->

- Feature `db.ts` files use the generated Supabase types directly, never a hand-written `Db` cast; narrow wider columns with `.overrideTypes`. Why: one schema source, no drift.
