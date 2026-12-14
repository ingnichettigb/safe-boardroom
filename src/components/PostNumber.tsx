export function PostNumber({ number, large = false }: { number: number; large?: boolean }) {
  return (
    <div className="mt-auto flex justify-end pt-4">
      <span aria-label={`Contributo numero ${number}`} className={`inline-flex rounded-lg border border-current/20 bg-current/5 px-3 py-1 font-display font-bold tabular-nums ${large ? "text-4xl" : "text-xl"}`}>
        #{number}
      </span>
    </div>
  );
}