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
- Pending posts are owner-only via RLS; the projector shows the pending count through the `session_post_count` RPC. Why: students' unmoderated text must never reach public clients.
- Live sync lives in `src/hooks/use-session-data.ts` (postgres_changes + light polling for deletes). Why: DELETE events can't be filtered.
- Submission limits live in `src/lib/safeboard.ts`, tested in `src/test/safeboard.test.ts`.
- Publication numbers use numberedApprovedPosts in src/lib/safeboard.ts and PostNumber on all displays; sort by approval time then id. Why: identical numbering across Regia, projector, zoom and print without changing submission data.
- Classroom timer state lives on `sessions` (`timer_ends_at` while running, `timer_remaining_ms` while paused); clients compute the countdown locally. Why: one write per action, no per-second traffic.
- The PDF summary is a print-only section in the regia page plus `window.print()`. Why: no PDF library, the browser's "Save as PDF" gives clean output.
- Sign-up is disabled in Cloud Auth and the home page offers login only; new trainer accounts are created by the agent on request. Why: the owner wants a private, single-trainer app.

- Branding uses the shared Logo component on all screens and in projector overlays. Why: keep owner attribution consistent.
- `src/lib/speech-player.ts` owns the one active reader per page (saved AI audio first, browser speech fallback), shared by SpeechButton and the carousel auto-reader; stop on unmount and content changes. Why: prevent overlapping or stale readings.

- Anonymous submissions go through submit_session_post; its private session_submissions ledger counts every accepted submission, even discarded posts. Why: enforce quota atomically without exposing pending content or trusting browser counters.
- useParticipant stores only a per-session anonymous UUID in browser storage; persistent permissions and counts live in Cloud. Why: preserve anonymity and enforce quota across reloads.
- Projector speech visibility and multiple-submission permissions live on sessions; discussed lives on posts and only owners update it. Why: synchronize trainer decisions without granting public moderation rights.
- SpeechButton calls onRead only on active audio playing or browser utterance start, never during preparation or stop. Why: avoid marking unread notes as discussed.
- Voice ranking lives in src/lib/speech-voices.ts: prefer Italian Natural/Neural then Online/Google, falling back to local Italian or browser default; SpeechButton retries once on voice failure. Why: improve fallback voice quality without retry loops.

- Natural speech uses the official AI Gateway SDK on the server; only session owners generate from stored post text, public projectors may replay approved visible audio. Why: protect pending content and workspace credits.
- Audio cache leases live in post_speech_audio and bytes in the private post-speech bucket; content hashes invalidate edits and unique leases prevent duplicate generation. Why: reuse riascolti across views and never automatically rebill failed/ambiguous requests.
- Include the configured voice ID in each speech cache key. Why: a voice change must not replay audio from the previous voice.

- Student names live in `post_signatures` (owner-only SELECT, written only by `submit_session_post`), never on `posts`; only Regia calls `useSignatures`. Why: approved posts are publicly readable, the name must never reach projector or student clients.
- Zoom sync is the shared `sessions.featured_post_id` (owner-only writes, also from the projector); scroll sync is `useScrollSync` over a same-browser BroadcastChannel keyed by post id; the projector joins it only while the carousel is blocked. Why: students must never be able to move the board, and scrolling needs no network traffic.

- Deleting a session is a soft delete (`sessions.deleted_at`); RLS hides trashed sessions from everyone but the owner and submissions are refused. Why: an accidental delete must be recoverable while students lose access immediately.
- The timer's full length lives in `sessions.timer_duration_ms`, written with each preset. Why: the student ring needs the total to draw its remaining fraction.
- LIM carousel state lives on `sessions` (`carousel_*`), its rules are pure functions in `src/lib/safeboard.ts`; only owner pages step it (`useCarouselDriver`, compare-and-set on `carousel_step`): Regia is primary and the only auto-reader, projector windows are late backups. Why: one writer per step, students and public projectors only read.
- Read time: `readingSeconds` (safeboard.ts), sent by the phone into `posts.read_seconds`; Auto pace = `carousel_auto_time`, `carousel_seconds` as fallback. Why: old clients keep a valid step.
- Presenze lives only in `src/features/presenze/` (routes `aula`, `aula-qr`, `presenze` just mount it; tables `attendance_*`); names and notes are owner-only. Why: isolated from post-it code, names private.
- Registro (scelta corso Base/Specifico, pagine A4 verticali singole e modificabili — copertina, elenco alunni, ore di lezione, argomenti — più in fondo la mappa aula con cattedra e alunni, PDF dalla stampa del browser; la mappa aula con note riservate resta anche a parte) lives only in `src/features/registro/` (route `registro` just mounts it; opened from the Regia button "Registro"); it only reads Presenze code, never changes it. Course texts and topics live in `corsi.ts`; the print page size (A4 portrait for the registro, landscape for the aula-only print) is injected by the page itself, not by `styles.css`. Why: one folder per module, other prints stay portrait.
- Class and course code live on `sessions` (`class_name`, `course_code`), both required at creation in the home form (`cleanClassCourse`, `classCourseLabel` in `src/lib/safeboard.ts`; `#` is not allowed in the course code because it separates the two codes in the registro). Regia, Presenze, Registro, aula map and reports only read them; the Registro choice screen may change them and writes back to the session before building the PDF. Old sessions have both null and are filled once in the Registro screen. Why: one source of truth, a change reflects everywhere.
