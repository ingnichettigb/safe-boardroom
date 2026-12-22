<!--
File:            LEGGIMI-gradimento.md
Percorso:        radice del repository safe-boardroom
Ultima modifica: 22/12/2026
Scopo:           caricamento e collaudo del test di gradimento
Base:            commit ba80616
-->
# Test di gradimento

## Caricamento
1. Estrai lo ZIP e apri la cartella `gradimento`.
2. In GitHub: Add file > Upload files, trascina **il contenuto** della cartella (`src`, `docs`, `AGENTS.md`, questo file) nella radice del repository.
3. Commit, poi attendi la sincronizzazione di Lovable e pubblica.

`gradimento.sql` è già stato eseguito (controllo 11/11 OK): non rieseguirlo.

## Collaudo
1. Regia > Gradimento > Apri gradimento (Specifico: solo seconda seduta).
2. Telefono senza banco: compare prima la Presenza.
3. Invia con un voto mancante e con un 2 senza motivo: deve dire cosa manca.
4. Invia completo: il contatore sale, "Mostra autore" mostra il nome.
5. Stampa sintesi e schede; poi Registro (menu gradimento) e Salva sessione: nessun nome nel gradimento.

## File
- AGENTS.md
- LEGGIMI-gradimento.md
- docs/sql/gradimento.sql
- docs/sql/gradimento_controllo.sql
- src/features/gradimento/RegiaGradimento.tsx
- src/features/gradimento/StudenteGradimento.tsx
- src/features/gradimento/db.ts
- src/features/gradimento/domande.ts
- src/features/gradimento/pagine.tsx
- src/features/gradimento/use-gradimento.ts
- src/features/registro/RegistroEditor.tsx
- src/features/registro/RegistroPage.tsx
- src/lib/session-json.ts
- src/routeTree.gen.ts
- src/routes/gradimento-regia/$code.tsx
- src/routes/gradimento/$code.tsx
- src/routes/index.tsx
- src/routes/regia/$code.tsx
- src/test/gradimento.test.ts
