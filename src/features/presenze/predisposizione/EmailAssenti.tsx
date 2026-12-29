import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { bozzaAssenti, DESTINATARIO } from "@/lib/email-assenti";
import { CalendarioRecupero } from "./recupero/CalendarioRecupero";
import type { SessioneRecupero } from "./recupero/recupero";

type Props = { sessione: SessioneRecupero & { code: string; title: string | null; class_name: string | null; owner_id: string }; assenti: { last_name: string; first_name: string; class_name: string }[]; data: Date };

/** Anteprima modificabile: non parte nulla finché il formatore non preme "Invia email". */
export function EmailAssenti({ sessione, assenti, data }: Props) {
  const [mail, setMail] = useState<{ to: string; subject: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const invia = async () => {
    if (!mail) return;
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getSession();
      const res = await fetch("/api/email-assenti", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.session?.access_token ?? ""}` },
        body: JSON.stringify({ sessionId: sessione.id, ...mail }),
      });
      const esito = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) toast.error(esito?.error ?? "Email non inviata.");
      else { toast.success(`Email inviata a ${mail.to}`); setMail(null); }
    } catch {
      toast.error("Email non inviata: controlla la connessione.");
    }
    setBusy(false);
  };
  return (
    <>
      <Button variant="outline" onClick={() => setMail({ to: DESTINATARIO, ...bozzaAssenti(sessione, assenti, data) })}><Mail className="h-4 w-4" /> Email assenti</Button>
      {mail && (
        <Dialog open onOpenChange={(o) => { if (!o && !busy) setMail(null); }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl lg:max-w-6xl">
            <DialogHeader>
              <DialogTitle>Email assenti</DialogTitle>
              <DialogDescription>Leggi e correggi: parte solo quando premi "Invia email".</DialogDescription>
            </DialogHeader>
            <div className={assenti.length ? "grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "grid"}>
            <div className="min-w-0 space-y-4">
            <div className="space-y-2"><Label htmlFor="mail-to">Destinatario</Label><Input id="mail-to" type="email" value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="mail-oggetto">Oggetto</Label><Input id="mail-oggetto" maxLength={200} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="mail-testo">Testo</Label><Textarea id="mail-testo" rows={16} value={mail.text} onChange={(e) => setMail({ ...mail, text: e.target.value })} /></div>
            </div>
            {assenti.length > 0 && <CalendarioRecupero sessione={sessione} testo={mail.text} onTesto={(text) => setMail((m) => m && { ...m, text })} />}
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setMail(null)}>Annulla</Button>
              <Button type="button" disabled={busy} onClick={invia}><Send className="h-4 w-4" /> Invia email</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
