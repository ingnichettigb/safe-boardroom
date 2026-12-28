/* File: test-carta.test.ts | Percorso: src/test/test-carta.test.ts | Ultima modifica: 28/12/2026 */
import { describe, expect, it } from "vitest";
import { daPulire, superati, type Carico } from "@/features/test/carta";
import { controllaFoto } from "@/lib/test-carta";

const c = (id: string, status: Carico["status"], paths = ["a"]) =>
  ({
    id,
    status,
    pages_paths: paths,
    participant_token: "p",
    kind: "base",
    expires_at: "2026-12-01T00:00:00Z",
  }) as Carico;

describe("foto del test su carta", () => {
  it("accetta solo foto JPEG entro i limiti", () => {
    const f = { size: 100, type: "image/jpeg" };
    expect(controllaFoto([f, f])).toBeNull();
    expect(controllaFoto([])).not.toBeNull();
    expect(controllaFoto(Array(7).fill(f))).not.toBeNull();
    expect(controllaFoto([{ size: 100, type: "application/pdf" }])).not.toBeNull();
  });
  it("tiene le archiviate, elimina le mai confermate e le superate", () => {
    expect(daPulire(c("1", "archiviato"))).toBe(false);
    expect(daPulire(c("2", "pronto"))).toBe(true);
    expect(
      superati([c("1", "archiviato"), c("2", "pronto")], c("2", "pronto")).map((x) => x.id),
    ).toEqual(["1"]);
  });
});
