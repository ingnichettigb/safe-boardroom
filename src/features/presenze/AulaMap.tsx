import type { ReactNode } from "react";
import { BLOCKS, COLS, ROWS, seatId } from "./aula";

/**
 * The room seen from the students' side: teacher's desk on top, then 5 rows of 3 blocks of 3 desks.
 * `paper`: the map sits on a white printed sheet (Registro), so the desk must be white with black text
 * instead of the app's dark card colour, which would print as a dark block with unreadable text.
 */
export function AulaMap({ renderSeat, className = "", paper = false }: { renderSeat: (seat: string) => ReactNode; className?: string; paper?: boolean }) {
  const cattedra = paper
    ? "border-cornice bg-white text-black"
    : "border-foreground/70 bg-card";
  return (
    <div className={className}>
      <div
        className={`mx-auto mb-6 grid h-14 w-2/5 place-items-center rounded-lg border-2 text-sm font-semibold tracking-wide ${cattedra}`}
        style={paper ? { printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" } : undefined}
      >
        Cattedra
      </div>
      <div className="grid gap-3">
        {ROWS.map((row) => (
          <div key={row} className="grid grid-cols-3 gap-x-[5%]">
            {BLOCKS.map((block) => (
              <div key={block.id} className="grid grid-cols-3 gap-1">
                {COLS.map((col) => {
                  const seat = seatId(block.id, row, col);
                  return <div key={seat} data-seat={seat} className="min-w-0">{renderSeat(seat)}</div>;
                })}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
