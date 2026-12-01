import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[96px] w-full rounded-xl border border-white/[0.14] bg-white/[0.06] backdrop-blur-md p-3.5 text-sm text-white ring-offset-[#0B0F14] placeholder:text-zinc-400/70 transition-all hover:border-white/25 focus-visible:outline-none focus-visible:border-[#0187DE]/80 focus-visible:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
