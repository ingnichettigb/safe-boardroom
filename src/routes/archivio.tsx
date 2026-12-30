/* File: archivio.tsx | Percorso: src/routes/archivio.tsx | 30/12/2026 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArchivioPage } from "@/features/archivio/ArchivioPage";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/archivio")({ component: Archivio });

function Archivio() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-background" />;
  return user ? <ArchivioPage /> : <p className="p-8">Accedi dalla <Link to="/" className="underline">pagina principale</Link>.</p>;
}
