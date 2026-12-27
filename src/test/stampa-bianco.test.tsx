/* File: src/test/stampa-bianco.test.tsx | Progetto: SafeBoard | Data: 27/12/2026 | Scopo: moduli in bianco di test e gradimento */
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SchedaBiancaGradimento } from "@/features/gradimento/pagine";
import { DI_SERIE } from "@/features/gradimento/domande";
import { TEST } from "@/features/test/index";
import { SchedaBianca } from "@/features/test/stampa";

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
    "Firma partecipante",
    "Firma del formatore",
    "Griglia delle risposte",
    "di serie",
    `/ ${domande.length}`,
  ])
    expect(t).toContain(s);
  expect(t).not.toMatch(/✓|✗|☑|☒|esatta/);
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
