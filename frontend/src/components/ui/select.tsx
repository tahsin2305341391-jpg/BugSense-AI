import * as S from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Option { value: string; label: string }

export function Select({ value, onValueChange, options, placeholder, label, className }: {
  value: string; onValueChange: (v: string) => void; options: Option[]; placeholder?: string; label: string; className?: string;
}) {
  return (
    <S.Root value={value} onValueChange={onValueChange}>
      <S.Trigger aria-label={label} className={cn("inline-flex h-9 items-center justify-between gap-2 rounded-md border border-line-strong bg-surface px-3 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo/25 data-[placeholder]:text-text-3", className)}>
        <S.Value placeholder={placeholder} />
        <S.Icon><ChevronDown className="size-4 text-text-3" /></S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content position="popper" sideOffset={4} className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-line bg-surface p-1 shadow-lg shadow-black/10">
          <S.Viewport>
            {options.map((o) => (
              <S.Item key={o.value} value={o.value} className="relative flex cursor-pointer select-none items-center rounded-sm py-1.5 pl-7 pr-3 text-sm text-text outline-none data-[highlighted]:bg-surface-2">
                <S.ItemIndicator className="absolute left-2"><Check className="size-3.5 text-indigo" /></S.ItemIndicator>
                <S.ItemText>{o.label}</S.ItemText>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
