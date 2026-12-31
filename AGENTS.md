<!-- File: AGENTS.md | Percorso: / | Ultima modifica: 2026-12-31 | Modifica: regola firma del formatore -->
<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Data reads/writes go from the browser through the Supabase client with RLS; public pages (projector, join) rely on anon policies. Why: no SSR session, realtime needs client.
- Pending posts are owner-only via RLS; the projector gets only the pending count (`session_post_count` RPC). Why: unmoderated text never reaches public clients.
- Live sync lives in `src/hooks/use-session-data.ts` (postgres_changes + light polling for deletes). Why: DELETE events can't be filtered.
- Submission limits live in `src/lib/safeboard.ts`, tested in `src/test/safeboard.test.ts`.
- Publication numbers use numberedApprovedPosts (src/lib/safeboard.ts) and PostNumber on all displays; sort by approval time then id. Why: identical numbering everywhere.
- Timer state lives on `sessions` (`timer_ends_at` running, `timer_remaining_ms` paused); clients count down locally. Why: one write per action.
- The PDF summary is a print-only section in the regia page plus `window.print()`. Why: no PDF library needed.
- Sign-up is disabled in Cloud Auth and the home page offers login only; the agent creates trainer accounts on request. Why: private single-trainer app.

- Branding uses the shared Logo component on all screens and in projector overlays. Why: keep owner attribution consistent.
- `src/lib/speech-player.ts` owns the one active reader per page (saved AI audio first, browser speech fallback), shared by SpeechButton and the carousel auto-reader; stop on unmount and content changes. Why: no overlapping readings.

- Anonymous submissions go through submit_session_post; its private session_submissions ledger counts every accepted submission. Why: atomic quota without exposing pending content.
- useParticipant stores only a per-session anonymous UUID in browser storage; permissions and counts live in Cloud. Why: anonymity plus quota across reloads.
- Projector speech visibility and multiple-submission permissions live on sessions; `discussed` lives on posts, owner-updated only. Why: sync trainer decisions without public moderation rights.
- SpeechButton calls onRead only when audio or the browser utterance actually starts. Why: never mark unread notes as discussed.
- Voice ranking lives in src/lib/speech-voices.ts (Italian Natural/Neural, then Online/Google, then local); SpeechButton retries once on voice failure. Why: better fallback voice without retry loops.

- Natural speech uses the AI Gateway SDK on the server; only session owners generate from stored post text, public projectors replay approved audio. Why: protect pending content and credits.
- Audio cache leases live in `post_speech_audio`, bytes in the private post-speech bucket; content hashes invalidate edits, unique leases prevent duplicate generation. Why: reuse audio and never rebill failed requests.
- Each speech cache key includes the configured voice ID. Why: a voice change must not replay old audio.

- Student names live in `post_signatures` (owner-only SELECT, written only by `submit_session_post`), never on `posts`; only Regia calls `useSignatures`. Why: approved posts are public, names are not.
- Zoom sync is `sessions.featured_post_id` (owner-only writes); scroll sync is `useScrollSync` (same-browser BroadcastChannel by post id), joined by the projector only while the carousel is blocked. Why: students never move the board.

- Deleting a session is a soft delete (`sessions.deleted_at`); RLS hides trashed sessions from non-owners and refuses submissions. Why: recoverable delete.
- The timer's full length lives in `sessions.timer_duration_ms`, written with each preset. Why: the student ring needs the total.
- LIM carousel state lives on `sessions` (`carousel_*`), rules are pure functions in `src/lib/safeboard.ts`; only owner pages step it (`useCarouselDriver`, compare-and-set on `carousel_step`): Regia is primary and sole auto-reader, projectors are late backups. Why: one writer per step.
- Read time: `readingSeconds` (safeboard.ts), sent by the phone into `posts.read_seconds`; Auto pace = `carousel_auto_time`, `carousel_seconds` as fallback. Why: old clients stay valid.
- Presenze lives only in `src/features/presenze/` (routes `aula`, `aula-qr`, `presenze` just mount it; tables `attendance_*`); names and notes are owner-only. Why: isolated module, names private.
- Registro (editable single A4 portrait pages plus the aula map, PDF via browser print) lives only in `src/features/registro/` (route `registro` just mounts it); it only reads Presenze code. Course texts live in `corsi.ts`; the page injects its own print page size, not `styles.css`. Why: one folder per module, other prints stay portrait.
- Class and course code live on `sessions` (`class_name`, `course_code`), required in the home form (`cleanClassCourse`, `classCourseLabel` in `src/lib/safeboard.ts`; no `#` in the course code). Other screens only read them; only the Registro choice screen may write them back. Why: one source of truth.
- Student registry lives in `students` (owner-only RLS, no anon grant, never in realtime), bulk-written only via the SECURITY INVOKER RPC `import_students`. Why: minors' personal data stays private.
- Real post authors live in `post_authors` (owner-only SELECT, never in realtime), snapshotted by `submit_session_post` from the phone's `attendance_seats` row; only Regia calls `useAuthors`, hidden until its local toggle. Why: public screens and exports stay anonymous.
- Pubblica PDF lives only in `src/features/pubblica-pdf/` (routes `pubblica-pdf`; static PDF.js assets in `public/pubblica-pdf/`, refresh them when upgrading pdfjs-dist). The file never leaves the browser; regia and audience window talk over BroadcastChannel. Why: private documents, no database.
- Presenze names are uppercased by a trigger on `attendance_seats`; `claim_attendance_seat` checks the class list (`_confirm_unlisted`), Regia recomputes "Fuori elenco" (`isUnlisted` in `aula.ts`). Why: the roster never reaches phones.
- Gradimento lives in `src/features/gradimento/` (routes `gradimento`, `gradimento-regia`; schema in `docs/sql/gradimento.sql`); names are in `satisfaction_authors`, read only while "Mostra autore" is on; prints and session JSON never carry them. Why: trainer-only identification.
- Aggiornamento preposti (FLAP06) keeps its course texts and default test questions in `src/features/aggiornamento_preposti/` (`corso.ts`, `domande.ts`), not in `corsi.ts` or `features/test/`. Why: the trainer customizes it independently from Preposti.
- Integrazione per cambio sede o mansione (FAI004, kind `integrazione`) keeps its course texts and default test questions in `src/features/integrazione/`; its third title line is `CorsoDef.accordo`. Why: customized independently from Specifico.
- Corso specifico 4 ore (FSLP04, FSLPI04, kind `specifico_4h`) lives in `src/features/specifico_4h/` (`corso.ts`, `domande.ts`, `rischio.ts`); topics and norm are assigned in `corsi.ts` to avoid an import cycle. Why: its questions are customized independently from Specifico.
- Trainer signature lives in `src/features/firma/` (schema `docs/sql/firma_formatore.sql`); one image per course, keyed on the first sitting; the phone writes only through `/api/public/firma-qr`. Why: owner-only, one-time QR.

- Attestati batch PDFs use the native client-side generator in `src/features/attestati/pdf-attestato.ts`; `salva-pdf.ts` writes to an authorized directory or downloads one local ZIP, counting completed writes only. Why: one action creates separate named PDFs without browser print dialogs or external document uploads.
