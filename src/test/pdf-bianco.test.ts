import { expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { creaPdfBianco } from "@/features/test/pdf-bianco";
import { TEST } from "@/features/test/index";
import type { Kind } from "@/features/test/tipi";

it.each(Object.keys(TEST) as Kind[])("PDF in bianco %s", async (kind) => {
  const byte = await creaPdfBianco({ kind, info: "ABC · 3C", domande: TEST[kind], versione: null });
  expect(byte.length).toBeGreaterThan(2000);
  if (process.env["PDF_OUT"]) writeFileSync(`${process.env["PDF_OUT"]}/${kind}.pdf`, byte);
});
