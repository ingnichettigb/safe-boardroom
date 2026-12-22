/** Stampa A4: riepilogo della classe e scheda firmabile di ogni alunno. */
import type { Scheda } from "./db";
import { TEST } from "./index";
import { NOME_CORSO, type Kind } from "./tipi";

type P = { kind: Kind; info: string; schede: Scheda[] };
const pagina = "bg-white p-[12mm] text-[11px] text-black";

export function Riepilogo({ kind, info, schede }: P) {
  const media = schede.reduce((a, s) => a + s.score, 0) / (schede.length || 1);
  return (
    <section className={pagina}>
      <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]}: riepilogo</h1>
      <p className="mb-3">
        {info} · consegnati {schede.length} · media {media.toFixed(1)} su {TEST[kind].length}
      </p>
      <table className="w-full border-collapse">
        <tbody>
          {schede.map((s, i) => (
            <tr key={s.id} className="border-b border-black/40">
              <td className="py-1">{i + 1}. {s.student_name}</td>
              <td className="text-right font-bold">{s.score} / {s.correct.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function SchedeAlunni({ kind, info, schede }: P) {
  return (
    <>
      {schede.map((s) => (
        <section key={s.id} className={`${pagina} break-before-page`}>
          <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]}: {s.student_name}</h1>
          <p className="mb-2">
            {info} · consegnato il {new Date(s.submitted_at).toLocaleString("it-IT")} ·{" "}
            <b>Punteggio {s.score} / {s.correct.length}</b>
          </p>
          {TEST[kind].map((d, i) => (
            <div key={i} className="mb-1 break-inside-avoid">
              <p className="font-semibold">{i + 1}. {d.testo}</p>
              <p>
                {s.correct[i] ? "✓ esatta" : "✗ errata"} — {d.opzioni[(s.answers[i] ?? 0) - 1] ?? "nessuna risposta"}
              </p>
            </div>
          ))}
          <p className="mt-8 break-inside-avoid">
            Firma dell’alunno ______________________ Firma del formatore ______________________
          </p>
        </section>
      ))}
    </>
  );
}
