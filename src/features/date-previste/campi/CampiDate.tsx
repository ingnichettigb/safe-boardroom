/** Un campo data facoltativo per ogni seduta del corso. */
import { Input } from "@/components/ui/input";

export function CampiDate({ sedute, date, onChange }: { sedute: number; date: readonly string[]; onChange: (d: string[]) => void }) {
  const tutte = Array.from({ length: sedute }, (_, i) => date[i] ?? "");
  return (
    <div className="flex flex-wrap gap-3">
      {tutte.map((d, i) => (
        <label key={i} className="text-sm font-medium">{sedute > 1 ? `Data ${i + 1}ª seduta` : "Data prevista"} (facoltativa)
          <Input type="date" className="mt-1" value={d} onChange={(e) => onChange(tutte.map((x, k) => (k === i ? e.target.value : x)))} />
        </label>
      ))}
    </div>
  );
}
