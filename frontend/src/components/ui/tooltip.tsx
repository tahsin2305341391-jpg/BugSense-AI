import * as T from "@radix-ui/react-tooltip";
import type * as React from "react";

export const TooltipProvider = T.Provider;
export function Tip({ content, children, side = "top" }: { content: React.ReactNode; children: React.ReactNode; side?: "top" | "right" | "bottom" | "left" }) {
  return (
    <T.Root delayDuration={200}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className="z-50 max-w-xs rounded-md bg-text px-2.5 py-1.5 text-xs leading-snug text-bg shadow-md">
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
