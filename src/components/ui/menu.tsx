"use client";
/** Row actions menu (⋮): Radix Dropdown Menu in the brand style. */
import * as React from "react";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";
import { MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";

export function ActionsMenu({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <MenuPrimitive.Root modal={false}>
      <MenuPrimitive.Trigger
        aria-label={label}
        title="More actions"
        className={cn("rounded p-1.5 text-slate hover:bg-lavender hover:text-ink data-[state=open]:bg-lavender data-[state=open]:text-ink", className)}
      >
        <MoreVertical className="size-4" />
      </MenuPrimitive.Trigger>
      <MenuPrimitive.Portal>
        <MenuPrimitive.Content
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="z-[70] min-w-48 rounded-xl border border-line bg-white p-1 shadow-[var(--shadow-float)] data-[state=open]:animate-in"
        >
          {children}
        </MenuPrimitive.Content>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  );
}

export function ActionsMenuItem({
  icon: Icon,
  children,
  onSelect,
  danger,
  disabled,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <MenuPrimitive.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        "flex cursor-pointer select-none items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
        danger ? "text-danger data-[highlighted]:bg-danger-soft" : "text-ink data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary",
      )}
    >
      {Icon && <Icon className="size-4 shrink-0" />}
      {children}
    </MenuPrimitive.Item>
  );
}

export const ActionsMenuSeparator = () => <MenuPrimitive.Separator className="my-1 h-px bg-line" />;
