import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";

import { cn } from "@/lib/utils";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({ className, classNames, showOutsideDays = true, weekStartsOn = 1, ...props }: CalendarProps) {
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-white/15 bg-[#0B0F14] p-5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
      {/* Top-center glowing light bar + downward spotlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-32"
        style={{
          background:
            "radial-gradient(ellipse 68% 60% at 50% 0%, rgba(1, 135, 222, 0.36) 0%, rgba(11, 26, 92, 0.18) 48%, transparent 78%)",
        }}
      />
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[3px] w-20 rounded-b-full bg-[#0187DE] shadow-[0_0_16px_2px_rgba(1,135,222,0.9)]" />

      <DayPicker
        showOutsideDays={showOutsideDays}
        weekStartsOn={weekStartsOn}
        className={cn("relative z-10 p-0", className)}
        classNames={{
          months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
          month: "space-y-4",
          caption: "flex justify-center pt-1 pb-2 relative items-center",
          caption_label: "text-sm font-semibold tracking-wide text-white",
          nav: "space-x-1 flex items-center",
          nav_button:
            "h-9 w-9 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.12] hover:border-white/30 text-zinc-200 hover:text-white p-0 flex items-center justify-center transition-all",
          nav_button_previous: "absolute left-0",
          nav_button_next: "absolute right-0",
          table: "w-full border-collapse space-y-1",
          head_row: "flex justify-between",
          head_cell: "text-zinc-500 w-9 font-medium text-[11px] uppercase tracking-wider text-center",
          row: "flex w-full mt-1.5 justify-between",
          cell: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
          day: "h-9 w-9 p-0 font-medium rounded-full text-zinc-100 hover:bg-white/10 hover:text-white transition-all flex items-center justify-center aria-selected:opacity-100",
          day_range_end: "day-range-end",
          day_selected:
            "bg-[#0187DE] text-white font-bold shadow-[0_0_20px_rgba(1,135,222,0.8)] hover:bg-[#0187DE] hover:text-white focus:bg-[#0187DE] focus:text-white",
          day_today: "ring-1 ring-[#D4F53C]/75 text-[#D4F53C] font-bold",
          day_outside: "day-outside text-zinc-600 opacity-60 hover:text-zinc-400",
          day_disabled: "text-zinc-700 opacity-40 cursor-not-allowed",
          day_range_middle: "aria-selected:bg-[#0187DE]/25 aria-selected:text-white",
          day_hidden: "invisible",
          ...classNames,
        }}
        components={{
          IconLeft: () => <ChevronLeft className="h-4 w-4" />,
          IconRight: () => <ChevronRight className="h-4 w-4" />,
        }}
        {...props}
      />
    </div>
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
