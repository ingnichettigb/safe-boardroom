/* File: src/test/stampa-bianco.test.tsx | Progetto: SafeBoard | Data: 29/12/2026 | Modifica: rimosse le firme dal test compilato e dal test in bianco. */
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SchedaBiancaGradimento } from "@/features/gradimento/pagine";
import { DI_SERIE } from "@/features/gradimento/domande";
import { TEST } from "@/features/test/index";
import { domandePerStampa, SchedaAlunno, SchedaBianca } from "@/features/test/stampa";

it.each(Object.entries(TEST))("stampa %s: solo le prime 30, senza cambiare il test originale", (_, domande) => {
  const originali = [...domande];
  const stampate = domandePerStampa(domande);
  expect(stampate).toHaveLength(Math.min(30, domande.length));
  expect(stampate).toEqual(originali.slice(0, 30));
  expect(domande).toEqual(originali);
});

it("stampa una versione personalizzata con più di 30 domande senza includere la 31", () => {
  const domande = Array.from({ length: 40 }, (_, i) => ({ testo: `Domanda ${i + 1}`, opzioni: ["A", "B", "C"] }));
  const stampate = domandePerStampa(domande);
  expect(stampate).toHaveLength(30);
  expect(stampate.map((d) => d.testo)).toEqual(Array.from({ length: 30 }, (_, i) => `Domanda ${i + 1}`));
  expect(domande).toHaveLength(40);
});

const testo = (html: string) => {
  const d = document.createElement("div");
  d.innerHTML = html;
  return d.textContent ?? "";
};

it("test in bianco: tutte le domande in ordine, caselle vuote, nessuna soluzione", () => {
  const domande = TEST.base;
  const t = testo(
    renderToStaticMarkup(<SchedaBianca kind="base" info="ABC · 3C LI" domande={domande} />),
  );
  let da = 0;
  for (const [i, d] of domande.entries()) {
    da = t.indexOf(`${i + 1}. ${d.testo}`, da);
    expect(da).toBeGreaterThanOrEqual(0);
  }
  // Caselle accanto alle risposte e nella griglia, più le due dell'esito.
  expect(t.match(/☐/g)).toHaveLength(2 * domande.reduce((n, d) => n + d.opzioni.length, 0) + 2);
  for (const s of [
    "Cognome e Nome",
    "Classe",
    "Data",
    "Griglia delle risposte",
    "di serie",
    `/ ${domande.length}`,
  ])
    expect(t).toContain(s);
  expect(t).not.toMatch(/✓|✗|☑|☒|esatta|Firma/i);
});

it("scheda test compilato: nessuna riga di firma in fondo", () => {
  const domande = TEST.base.slice(0, 2);
  const t = testo(
    renderToStaticMarkup(
      <SchedaAlunno
        kind="base"
        info="ABC · 3C LI"
        domande={domande}
        scheda={{
          id: "1",
          session_id: "s1",
          participant_token: "p1",
          kind: "base",
          student_name: "ROSSI MARIO",
          seat_id: "A1",
          answers: [1, 2],
          correct: [true, false],
          score: 1,
          submitted_at: "2026-12-29T10:00:00.000Z",
          version_id: null,
          question_ids: null,
        }}
      />,
    ),
  );
  expect(t).toContain("ROSSI MARIO");
  expect(t).not.toMatch(/Firma/i);
});

it("gradimento in bianco: nominativo, risposte A-D e domanda finale", () => {
  const n = DI_SERIE.domande.length;
  const t = testo(
    renderToStaticMarkup(
      <SchedaBiancaGradimento
        i={{ code: "ABC", data: "27/12/2026", presenti: 0 }}
        foglio={DI_SERIE}
      />,
    ),
  );
  for (const d of DI_SERIE.domande) expect(t).toContain(d.testo);
  expect(t.match(/☐/g)).toHaveLength(n * 4 + 3);
  expect(t.match(/☐ D /g)).toHaveLength(n);
  expect(t.match(/☐ D No!/g)).toHaveLength(n);
  for (const s of ["Cognome e Nome", "Classe", "Data", DI_SERIE.finale]) expect(t).toContain(s);
  expect(t).not.toContain("anonimo");
});
