/* ==========================================================================
 * Titolo:         StudentePresenze.tsx
 * Revisione:      03
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/StudentePresenze.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nome in elenco e pulsante Segnala errore.
 * ========================================================================== */
import { useEffect, useState } from "react";
import { CheckCircle2, Check, TriangleAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSessionByCode } from "@/hooks/use-session-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { leggi } from "@/features/ingresso/memoria";
import { AulaMap } from "./AulaMap";
import { CompletaDati } from "./identita/CompletaDati";
import { SegnalaErrore } from "./identita/SegnalaErrore";
import { segnaNonInElenco } from "./identita/nonInElenco";
import { canPickSeat, claimErrorMessage, cleanStudentName, NAME_MAX, seatLabel } from "./aula";
import { useAttendanceToken, useRoom, useSeatInfo, useSeatStatus } from "./use-presenze";

const MISSING_NAME = "Manca cognome e nome";

export function StudentePresenze({ code }: { code: string }) {
  const session = useSessionByCode(code);
  const s = session.data;
  const room = useRoom(s?.id);
  const { token, storageError } = useAttendanceToken(s?.id);
  const status = useSeatInfo(s?.id, token);
  const [name, setName] = useState(() => `${leggi("safeboard-cognome")} ${leggi("safeboard-nome")}`.trim());
  const [picked, setPicked] = useState<string | null>(() => leggi(`safeboard-banco-${code}`) || null);
  // QR comuni: banchi occupati dall'altro corso (stessa aula) e pagina da aprire dopo il banco
  const altro = useSessionByCode(leggi(`safeboard-altro-${code}`));
  const occupatiAltro = useSeatStatus(altro.data?.id);
  const seduto = status.data?.mine?.state === "presente";
  useEffect(() => {
    const poi = leggi(`safeboard-poi-${code}`);
    if (seduto && poi) window.location.replace(`/${poi}/${code}`);
  }, [seduto, code]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** The name the class list did not recognise: the student corrects it or confirms. */
  const [unlisted, setUnlisted] = useState<string | null>(null);

  if (session.isLoading) return <Shell><p>Caricamento…</p></Shell>;
  if (!s) return <Shell><p className="text-center text-lg">Sessione <b>{code}</b> non trovata. Controlla il codice sullo schermo.</p></Shell>;
  if (storageError || room.isError || status.isError) return <Shell><p>Impossibile registrare la presenza. Consenti la memorizzazione nel browser e ricarica la pagina.</p></Shell>;
  if (!token || room.isPending || status.isPending) return <Shell><p>Preparazione dell'aula…</p></Shell>;

  const hidden = room.data.hidden_seats;
  const { seats, request } = status.data;
  const own = status.data.mine;
  // Chi è assente o in attesa rivede la mappa: scegliendo il banco torna presente.
  const mine = own?.state === "presente" ? own.seat_id : null;
  // Da chiedere alla regia: i banchi presi da un altro telefono. Quelli assegnati dalla regia si scambiano subito.
  const daChiedere = new Set(seats.filter((x) => !x.mine && x.origin === "qr").map((x) => x.seat_id));
  const taken: string[] = occupatiAltro.data?.taken ?? [];
  const heading = (
    <div>
      <p className="text-sm font-semibold tracking-widest text-primary">SESSIONE {code}</p>
      <h1 className="mt-1 text-2xl font-bold">{s.title ?? "Presenze"}</h1>
    </div>
  );

  if (mine)
    return (
      <Shell>
        {heading}
        <div className="mt-6 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
          <h2 className="mt-3 text-2xl font-bold">Presenza registrata</h2>
          <p className="mt-1 text-muted-foreground">Il tuo banco: <b className="text-foreground">{seatLabel(mine)}</b></p>
        </div>
        <SegnalaErrore sessionId={s.id} token={token} />
        <CompletaDati sessionId={s.id} token={token} />
        <AulaMap className="mt-6" renderSeat={(seat) =>
          hidden.includes(seat) ? <div className="h-11" /> :
          <div aria-label={seat === mine ? "Il tuo banco" : undefined} className={`grid h-11 place-items-center rounded-md border ${seat === mine ? "border-success bg-success text-success-foreground" : "border-border bg-muted/40"}`}>{seat === mine && <Check className="h-5 w-5" />}</div>} />
        <p className="mt-6 text-center text-sm text-muted-foreground">Se il banco è sbagliato o cambi posto, avvisa il formatore: lo sposta lui.</p>
      </Shell>
    );

  if (!room.data.published)
    return <Shell>{heading}<p className="mt-6 text-lg">Il formatore non ha ancora aperto le presenze. Resta su questa pagina: l'aula comparirà da sola.</p></Shell>;

  if (request?.request === "limite")
    return <Shell>{heading}<p role="alert" className="mt-6 text-2xl font-bold">Chiedi al docente</p><p className="mt-2">Il registro è completo: resta su questa pagina.</p></Shell>;

  if (request?.request === "attesa")
    return <Shell>{heading}<p role="status" className="mt-6 text-lg">Hai chiesto {seatLabel(request.seat_id)}, già occupato. Attendi la risposta del formatore.</p></Shell>;

  const selected = picked && canPickSeat(picked, hidden, taken) ? picked : null;
  const fullName = cleanStudentName(name);
  const send = async (confirmUnlisted: boolean) => {
    if (busy) return;
    if (!fullName) { setError(MISSING_NAME); return; }
    if (!selected) { setError("Tocca il banco in cui sei seduto."); return; }
    setBusy(true); setError("");
    const { data: esito, error: err } = await supabase.rpc("claim_attendance_seat", { _session_id: s.id, _participant_token: token, _seat_id: selected, _student_name: fullName, _confirm_unlisted: confirmUnlisted });
    if (!err && confirmUnlisted) segnaNonInElenco(s.id);
    await status.refetch();
    setBusy(false);
    if (!err) { setUnlisted(null); if (esito === "REQUEST" || esito === "LIMIT") setPicked(null); return; }
    // Not on the class list: the desk stays chosen, the student fixes the name or confirms.
    if (err.message.includes("NOT_IN_ROSTER")) { setUnlisted(fullName); return; }
    setPicked(null); setError(claimErrorMessage(err.message));
  };
  const submit = (e: React.FormEvent) => { e.preventDefault(); void send(false); };

  return (
    <Shell>
      <form onSubmit={submit} className="space-y-5">
        {heading}
        <div className="space-y-2">
          <Label htmlFor="presenze-nome">Cognome e Nome</Label>
          <Input id="presenze-nome" maxLength={NAME_MAX} autoComplete="name" autoCapitalize="characters" value={name} onChange={(e) => { setName(e.target.value.toUpperCase()); setUnlisted(null); if (error === MISSING_NAME) setError(""); }} className="h-12 text-base uppercase" />
          <p className="text-sm text-muted-foreground">Scrivi cognome e nome completi, come sul registro di classe.</p>
        </div>
        <div>
          <p className="mb-3 text-sm font-medium">Tocca il banco in cui sei seduto</p>
          <AulaMap renderSeat={(seat) => {
            if (hidden.includes(seat)) return <div className="h-11" />;
            const free = canPickSeat(seat, hidden, taken);
            const on = selected === seat;
            return (
              <button type="button" disabled={!free} aria-pressed={on} aria-label={`${seatLabel(seat)}${daChiedere.has(seat) ? " (occupato: serve l'ok del formatore)" : ""}`} onClick={() => { setPicked(seat); setError(""); }}
                className={`grid h-11 w-full place-items-center rounded-md border-2 ${on ? "border-primary bg-primary text-primary-foreground" : free ? "border-foreground/60 bg-card" : "border-border bg-muted text-muted-foreground opacity-50"}`}>
                {on ? <Check className="h-5 w-5" /> : daChiedere.has(seat) ? <span className="text-xs">✕</span> : null}
              </button>
            );
          }} />
          <p className="mt-3 text-sm text-muted-foreground">{selected ? <>Banco scelto: <b className="text-foreground">{seatLabel(selected)}</b></> : "I banchi grigi o con la ✕ sono occupati."}</p>
        </div>
        {request?.request === "rifiutata" && <p role="alert" className="text-sm font-semibold text-warning">Richiesta non accettata: chiedi al docente.</p>}
        {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
        {unlisted
          ? <div role="alert" className="space-y-3 rounded-md border-2 border-destructive bg-destructive/10 p-4">
              <p className="flex items-start gap-2 font-semibold text-destructive"><TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> Attenzione: «{unlisted}» non risulta nell'elenco della classe{s.class_name ? ` ${s.class_name}` : ""}.</p>
              <p className="text-sm">Controlla di aver scritto bene cognome e nome e correggi qui sopra. Se sei di un'altra classe o non sei in elenco, conferma: il formatore verrà avvisato.</p>
              <Button type="submit" size="lg" className="h-12 w-full font-semibold" disabled={busy} onClick={() => setUnlisted(null)}>Ho corretto, riprova</Button>
              <Button type="button" size="lg" variant="outline" className="h-12 w-full font-semibold" disabled={busy} onClick={() => void send(true)}>Confermo, non sono in elenco</Button>
            </div>
          : <Button type="submit" size="lg" className="h-14 w-full text-lg font-semibold" disabled={busy}>Invia</Button>}
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="min-h-screen bg-background px-4 py-8"><div className="mx-auto max-w-md"><div className="mb-8"><Logo /></div>{children}</div></main>;
}
