"use client";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
export function Dialog({ trigger, title, description, children, open, onOpenChange }: { trigger: React.ReactNode; title: string; description?: string; children: React.ReactNode; open?: boolean; onOpenChange?: (o: boolean) => void }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-navy/50" />
        <D.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[88vh] max-w-lg -translate-y-1/2 overflow-y-auto rounded-xl bg-white p-7 shadow-sheet" {...(description ? {} : { "aria-describedby": undefined })}>
          <div className="mb-4 flex items-start justify-between gap-4"><D.Title className="text-2xl">{title}</D.Title><D.Close className="-m-2 p-2 text-muted hover:text-ink" aria-label="Close"><X size={20} /></D.Close></div>
          {description && <D.Description className="mb-4 text-muted">{description}</D.Description>}
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
