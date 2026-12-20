import { NOTE_COLORS, noteColor, classCourseLabel, numberedApprovedPosts, sessionFileName, type Post, type Session } from "@/lib/safeboard";

const HEX: Record<string, string> = { yellow: "#f5d547", blue: "#7cc4f0", mint: "#7fdcb5", pink: "#f5a3c0" };

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Standalone page with the approved post-its of one session; names are for the trainer only. */
export function sessionReportHtml(session: Pick<Session, "code" | "title" | "created_at"> & Partial<Pick<Session, "class_name" | "course_code">>, posts: readonly Post[], names: Record<string, string | undefined>): string {
  const approved = numberedApprovedPosts(posts);
  const date = new Date(session.created_at).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const title = session.title ?? "Lezione senza titolo";
  const signed = approved.some((p) => names[p.id]);
  const items = approved.map((p) => {
    const color = HEX[noteColor(p.color).id] ?? HEX[NOTE_COLORS[0]!.id]!;
    const name = names[p.id];
    return `<li style="border-left-color:${color}"><h2>${esc(p.title)}</h2><p class="sub">${esc(p.subtitle)}</p><p>${esc(p.description)}</p>${name ? `<p class="sign">Firma: ${esc(name)}</p>` : ""}<p class="num">#${p.publication_number}</p></li>`;
  }).join("\n");
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(`SafeBoard ${session.code} — ${title}`)}</title>
<style>
body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#1c2333;margin:0;padding:32px;background:#fff}
header{border-bottom:2px solid #1c2333;padding-bottom:16px;margin-bottom:24px}
.brand{font-size:12px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;margin:0}
h1{font-size:30px;margin:6px 0}
ol{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}
li{border:1px solid #c9ced8;border-left-width:8px;border-radius:8px;padding:16px;break-inside:avoid;display:flex;flex-direction:column}
h2{font-size:18px;margin:0}
p{margin:8px 0 0;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.sub{font-weight:600;opacity:.75;margin-top:2px}
.sign{font-weight:600}
.num{margin-top:auto;padding-top:8px;text-align:right;font-weight:700}
footer{margin-top:32px;font-size:12px;opacity:.6}
</style></head><body>
<header><p class="brand">SafeBoard By Ing. Nichetti Gian Battista · Riepilogo della sessione ${esc(session.code)}</p>
<h1>${esc(title)}</h1>${classCourseLabel(session) ? `<p><strong>${esc(classCourseLabel(session))}</strong></p>` : ""}<p>${esc(date)} · ${approved.length} contributi approvati</p></header>
${approved.length ? `<ol>\n${items}\n</ol>` : "<p>Nessun post-it pubblicato in questa sessione.</p>"}
<footer>${signed ? "Contributi raccolti con SafeBoard. Le firme sono riservate al formatore e non sono state proiettate." : "Contributi raccolti in forma anonima con SafeBoard."}</footer>
</body></html>`;
}

export function downloadSessionReport(session: Pick<Session, "code" | "title" | "created_at"> & Partial<Pick<Session, "class_name" | "course_code">>, posts: readonly Post[], names: Record<string, string | undefined>) {
  const url = URL.createObjectURL(new Blob([sessionReportHtml(session, posts, names)], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sessionFileName(session.code, session.title, new Date(session.created_at))}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
