import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, LogOut, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateSessionCode, type Session } from "@/lib/safeboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SafeBoard — Regia del formatore" },
      { name: "description", content: "Crea una sessione, raccogli contributi anonimi via QR e proiettali dopo averli moderati." },
      { property: "og:title", content: "SafeBoard — Regia del formatore" },
      { property: "og:description", content: "Contributi anonimi moderati e proiettati in tempo reale." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-background" />;
  return user ? <Sessions userId={user.id} /> : <Login />;
}

function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error("Accesso non riuscito: controlla email e password.");
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) toast.error(error.message);
      else if (!data.session) toast.success("Controlla la tua email per confermare l'account.");
    }
    setBusy(false);
  };
  return (
    <main className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm">
        <Logo className="text-2xl" />
        <h1 className="mt-8 text-3xl font-bold">Regia del formatore</h1>
        <p className="mt-2 text-muted-foreground">Raccogli idee anonime, moderale e proiettale in aula.</p>
        <form onSubmit={submit} className="mt-8 space-y-4 rounded-2xl border bg-card p-6">
          <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <Button type="submit" className="w-full" disabled={busy}>{mode === "in" ? "Accedi" : "Crea account"}</Button>
          <button type="button" className="w-full text-sm text-muted-foreground hover:text-foreground" onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "Non hai un account? Registrati" : "Hai già un account? Accedi"}
          </button>
        </form>
      </div>
    </main>
  );
}

function Sessions({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const list = useQuery({
    queryKey: ["my-sessions", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("sessions").select("*").eq("owner_id", userId).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data as Session[];
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      for (let i = 0; i < 5; i++) {
        const code = generateSessionCode();
        const { error } = await supabase.from("sessions").insert({ code, owner_id: userId, title: title.trim() || null });
        if (!error) return code;
        if (error.code !== "23505") throw error;
      }
      throw new Error("Impossibile generare un codice");
    },
    onSuccess: (code) => { qc.invalidateQueries({ queryKey: ["my-sessions", userId] }); navigate({ to: "/regia/$code", params: { code } }); },
    onError: () => toast.error("Non è stato possibile creare la sessione."),
  });
  return (
    <main className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b px-6 py-4">
        <Logo />
        <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}><LogOut className="h-4 w-4" /> Esci</Button>
      </header>
      <div className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-bold">Le tue sessioni</h1>
        <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="mt-6 flex flex-col gap-3 rounded-2xl border bg-card p-5 sm:flex-row">
          <Input placeholder="Titolo della lezione (opzionale)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
          <Button type="submit" disabled={create.isPending} className="shrink-0"><Plus className="h-4 w-4" /> Crea Nuova Sessione</Button>
        </form>
        <ul className="mt-8 space-y-3">
          {list.data?.map((s) => (
            <li key={s.id}>
              <Link to="/regia/$code" params={{ code: s.code }} className="flex items-center justify-between rounded-xl border bg-card px-5 py-4 transition-colors hover:bg-accent">
                <div className="min-w-0">
                  <p className="font-display text-xl font-bold tracking-widest">{s.code}</p>
                  <p className="truncate text-sm text-muted-foreground">{s.title ?? "Senza titolo"} · {new Date(s.created_at).toLocaleDateString("it-IT")}</p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
          {list.data?.length === 0 && <p className="text-muted-foreground">Nessuna sessione ancora. Creane una per iniziare.</p>}
        </ul>
      </div>
    </main>
  );
}
