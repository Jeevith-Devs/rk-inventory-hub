import * as React from "react";
import { format, parseISO, isValid } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, value, defaultValue, onChange, disabled, placeholder, name, ...props }, ref) => {
    const [open, setOpen] = React.useState(false);

    if (type === "date") {
      const strVal = typeof value === "string" ? value : typeof defaultValue === "string" ? defaultValue : "";
      const parsed = strVal ? parseISO(strVal) : undefined;
      const selectedDate = parsed && isValid(parsed) ? parsed : undefined;

      return (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              className={cn(
                "flex h-11 w-full items-center justify-between rounded-xl border border-white/[0.14] bg-white/[0.06] backdrop-blur-md px-3.5 py-2 text-sm text-left ring-offset-[#0B0F14] transition-all hover:border-white/25 focus-visible:outline-none focus-visible:border-[#0187DE]/80 focus-visible:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-50",
                selectedDate ? "text-white" : "text-zinc-400/70",
                className,
              )}
            >
              <span>{selectedDate ? format(selectedDate, "dd MMM yyyy") : placeholder || "Select date"}</span>
              <CalendarIcon className="h-4 w-4 text-zinc-400 shrink-0" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0 bg-transparent border-none shadow-none" align="start">
            <Calendar
              mode="single"
              selected={selectedDate}
              defaultMonth={selectedDate || new Date()}
              onSelect={(date) => {
                const formatted = date ? format(date, "yyyy-MM-dd") : "";
                if (onChange) {
                  onChange({
                    target: { value: formatted, name: name || "" },
                    currentTarget: { value: formatted, name: name || "" },
                  } as React.ChangeEvent<HTMLInputElement>);
                }
                setOpen(false);
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      );
    }

    return (
      <input
        type={type}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder}
        name={name}
        className={cn(
          "flex h-11 w-full rounded-xl border border-white/[0.14] bg-white/[0.06] backdrop-blur-md px-3.5 py-2 text-sm text-white ring-offset-[#0B0F14] file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-zinc-400/70 transition-all hover:border-white/25 focus-visible:outline-none focus-visible:border-[#0187DE]/80 focus-visible:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
