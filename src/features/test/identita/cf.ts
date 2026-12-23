/** Controlli sul codice fiscale: solo avvisi, decide sempre il formatore. */
const MESI = "ABCDEHLMPRST";
const OMO = "LMNPQRSTUV";
const DISPARI = [1,0,5,7,9,13,15,17,19,21,2,4,18,20,11,3,6,8,12,14,16,10,22,25,24,23];

const lettere = (s: string) => s.normalize("NFD").toUpperCase().replace(/[^A-Z]/g, "");
function sigla(s: string, nome = false) {
  const t = lettere(s);
  let c = t.replace(/[AEIOU]/g, "");
  if (nome && c.length > 3) c = c[0]! + c[2]! + c[3]!;
  return (c + t.replace(/[^AEIOU]/g, "") + "XXX").slice(0, 3);
}
const cifra = (ch: string) => (OMO.includes(ch) ? String(OMO.indexOf(ch)) : ch);

export function controllaCf(cf: string, cognome: string, nome: string, nascita: string): string[] {
  if (!/^[A-Z0-9]{16}$/.test(cf)) return ["il codice fiscale deve avere 16 caratteri"];
  const out: string[] = [];
  let somma = 0;
  for (let i = 0; i < 15; i++) {
    const ch = cf[i]!;
    const n = /\d/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 65;
    somma += i % 2 === 0 ? DISPARI[n]! : n;
  }
  if (cf[15] !== String.fromCharCode(65 + (somma % 26))) out.push("il codice fiscale contiene un errore");
  if (cf.slice(0, 6) !== sigla(cognome) + sigla(nome, true))
    out.push(cf.slice(0, 6) === sigla(nome) + sigla(cognome, true) ? "cognome e nome sembrano invertiti" : "il codice fiscale non corrisponde a cognome e nome");
  const [a, m, g] = nascita.split("-");
  const giorno = Number(cifra(cf[9]!) + cifra(cf[10]!));
  if (a && (cifra(cf[6]!) + cifra(cf[7]!) !== a.slice(2) || cf[8] !== MESI[Number(m) - 1] || (giorno !== Number(g) && giorno !== Number(g) + 40)))
    out.push("il codice fiscale non corrisponde alla data di nascita");
  return out;
}
