/* ==========================================================================
 * Titolo:         calendario.ts
 * Revisione:      03
 * Data revisione: 25/12/2026
 * Percorso:       src/features/agenda/calendario.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 3): file .ics, link Google Calendar e griglia del mese.
 *                 02: invito con «Accetta» (METHOD:REQUEST).
 *                 03: annullamento dell'invito (METHOD:CANCEL).
 * ========================================================================== */
import { etichettaCorso } from "@/features/registro/sedute";
import type { Incontro } from "./agenda";

const FUSO = "Europe/Rome";
const due = (n: number) => String(n).padStart(2, "0");

const oraRoma = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** Di quanto l'ora di Roma è avanti rispetto a UTC in quell'istante (cambia con l'ora legale). */
function scarto(istante: number): number {
  const p = Object.fromEntries(
    oraRoma.formatToParts(istante).map((x) => [x.type, Number(x.value)]),
  );
  return Date.UTC(p["year"]!, p["month"]! - 1, p["day"]!, p["hour"]!, p["minute"]!) - istante;
}

const compatta = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** "2027-01-12" e "08:00" di Roma → istante UTC nel formato dei calendari. */
export function utcDaRoma(data: string, ora: string): string {
  const [a = 0, m = 1, g = 1] = data.split("-").map(Number);
  const [h = 0, min = 0] = ora.split(":").map(Number);
  const locale = Date.UTC(a, m - 1, g, h, min);
  return compatta(new Date(locale - scarto(locale - scarto(locale))));
}

export function giornoDopo(data: string): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const esportabile = (i: Incontro) => !!i.data && i.stato !== "cestino";
const haOrario = (i: Incontro) => !!i.dalle && !!i.alle && i.dalle < i.alle;

export function titoloEvento(i: Incontro): string {
  const s = i.riferimento;
  const corso = etichettaCorso({ course_kind: s.course_kind ?? null, sitting: i.seduta });
  return [corso, s.class_name].filter(Boolean).join(" · ") || s.title || s.code;
}

const descrizione = (i: Incontro) =>
  [
    i.riferimento.course_code && `Codice corso: ${i.riferimento.course_code}`,
    i.sessione && `Sessione: ${i.sessione.code}`,
  ]
    .filter(Boolean)
    .join("\n");

/** Identificativo fisso: resta uguale se cambiano data o orario, o se la seduta viene creata dopo. */
export const uidIncontro = (i: Incontro) => `${i.corsoId}-seduta-${i.seduta}@safeboard`;

export const escapeIcs = (testo: string) =>
  testo
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");

/** Le righe di un .ics non superano 75 byte: il resto continua su righe che iniziano con uno spazio. */
function spezza(riga: string): string {
  const misura = new TextEncoder();
  const righe = [""];
  let byte = 0;
  for (const c of riga) {
    const n = misura.encode(c).length;
    if (byte + n > 75) {
      righe.push(" ");
      byte = 1;
    }
    righe[righe.length - 1] += c;
    byte += n;
  }
  return righe.join("\r\n");
}

/** Data e orario dell'evento; senza orario, giorno intero. */
function quandoIcs(i: Incontro): string[] {
  return haOrario(i)
    ? [`DTSTART:${utcDaRoma(i.data, i.dalle)}`, `DTEND:${utcDaRoma(i.data, i.alle)}`]
    : [
        `DTSTART;VALUE=DATE:${i.data.replace(/-/g, "")}`,
        `DTEND;VALUE=DATE:${giornoDopo(i.data).replace(/-/g, "")}`,
      ];
}

const calendario = (righe: string[], metodo?: "REQUEST" | "CANCEL") =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SafeBoard//Agenda//IT",
    "CALSCALE:GREGORIAN",
    ...(metodo ? [`METHOD:${metodo}`] : []),
    ...righe,
    "END:VCALENDAR",
  ]
    .map(spezza)
    .join("\r\n")
    .concat("\r\n");

export function creaIcs(incontri: readonly Incontro[], adesso = new Date()): string {
  const eventi = incontri
    .filter(esportabile)
    .flatMap((i) => [
      "BEGIN:VEVENT",
      `UID:${uidIncontro(i)}`,
      `DTSTAMP:${compatta(adesso)}`,
      ...quandoIcs(i),
      `SUMMARY:${escapeIcs(titoloEvento(i))}`,
      ...(i.aula ? [`LOCATION:${escapeIcs(i.aula)}`] : []),
      `DESCRIPTION:${escapeIcs(descrizione(i))}`,
      "END:VEVENT",
    ]);
  return calendario(eventi);
}

export type DatiInvito = {
  organizzatore: string;
  destinatario: { nome: string; email: string };
  /** Cresce a ogni nuovo invio dello stesso incontro: il calendario aggiorna invece di duplicare. */
  sequenza: number;
  annulla?: boolean;
};

/** Il nome tra virgolette di un parametro non può contenere virgolette o a capo. */
const nomeParametro = (n: string) => `"${n.replace(/["\r\n]/g, " ")}"`;

/**
 * Invito con «Accetta» oppure annullamento: un solo evento, nessun codice di sessione.
 * L'invito ha il promemoria un giorno prima.
 */
export function creaInvito(i: Incontro, x: DatiInvito, adesso = new Date()): string {
  const codice = i.riferimento.course_code;
  return calendario(
    [
      "BEGIN:VEVENT",
      `UID:${uidIncontro(i)}`,
      `SEQUENCE:${x.sequenza}`,
      `DTSTAMP:${compatta(adesso)}`,
      ...quandoIcs(i),
      `SUMMARY:${escapeIcs(titoloEvento(i))}`,
      ...(i.aula ? [`LOCATION:${escapeIcs(i.aula)}`] : []),
      ...(codice ? [`DESCRIPTION:${escapeIcs(`Codice corso: ${codice}`)}`] : []),
      `ORGANIZER:mailto:${x.organizzatore}`,
      `ATTENDEE;CN=${nomeParametro(x.destinatario.nome)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${x.destinatario.email}`,
      x.annulla ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
      ...(x.annulla
        ? []
        : [
            "BEGIN:VALARM",
            "ACTION:DISPLAY",
            "DESCRIPTION:Promemoria",
            "TRIGGER:-P1D",
            "END:VALARM",
          ]),
      "END:VEVENT",
    ],
    x.annulla ? "CANCEL" : "REQUEST",
  );
}

/** Solo per incontri con data e orario. */
export function linkGoogle(i: Incontro): string | null {
  if (!esportabile(i) || !haOrario(i)) return null;
  const locale = (ora: string) => `${i.data.replace(/-/g, "")}T${ora.replace(":", "")}00`;
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: titoloEvento(i),
    dates: `${locale(i.dalle)}/${locale(i.alle)}`,
    ctz: FUSO,
    details: descrizione(i),
    location: i.aula,
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export function scaricaIcs(incontri: readonly Incontro[], nome: string) {
  const url = URL.createObjectURL(
    new Blob([creaIcs(incontri)], { type: "text/calendar;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nome}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Settimane del mese "aaaa-mm", da lunedì; null nelle caselle fuori dal mese. */
export function settimaneDelMese(mese: string): (string | null)[][] {
  const [a = 0, m = 1] = mese.split("-").map(Number);
  const vuote = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7;
  const giorni = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const caselle: (string | null)[] = [
    ...Array<null>(vuote).fill(null),
    ...Array.from({ length: giorni }, (_, k) => `${mese}-${due(k + 1)}`),
  ];
  while (caselle.length % 7) caselle.push(null);
  return Array.from({ length: caselle.length / 7 }, (_, k) => caselle.slice(k * 7, k * 7 + 7));
}

export function spostaMese(mese: string, passo: number): string {
  const [a = 0, m = 1] = mese.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + passo, 1)).toISOString().slice(0, 7);
}

export const nomeMese = (mese: string) =>
  new Date(`${mese}-01T12:00:00Z`).toLocaleDateString("it-IT", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
