import { formatById, formatKind } from "@/lib/formats";

const KIND_LABELS = { video: "Video", static: "Static", both: "Video or Static" } as const;

// A post's formats, each coloured by what it is (direct instruction, 3 Dec
// 2026): Frank's green for video, rust for static, orange for a Story,
// which can be either. In the tables' Format column and on the calendar.
export function FormatChips({ ids, small = false }: { ids: string[]; small?: boolean }) {
  return (
    <span className={`fmtchips${small ? " sm" : ""}`}>
      {ids.map((id) => {
        const kind = formatKind(id);
        return (
          <span key={id} className={`fmtchip ${kind}`} title={KIND_LABELS[kind]}>
            {formatById(id)?.label ?? id}
          </span>
        );
      })}
    </span>
  );
}
