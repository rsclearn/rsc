"use client";
/**
 * Select: the one brand-styled dropdown for the whole app (Radix Select under the hood).
 *
 * It takes the same props as a native <select>, so it works everywhere a <select> did:
 *   <Select value={v} onChange={(e) => setV(e.target.value)}>…<option/>…<optgroup/>…</Select>
 *   <Select {...register("subject")}>…</Select>            (react-hook-form, incl. reset())
 *   <Select defaultValue="5">…</Select>                     (uncontrolled)
 * Inside <Field>, the label, hint and error are wired to the visible button.
 *
 * A hidden native <select> keeps the real value: it receives `ref`, `name` and the change and blur
 * events, so forms and react-hook-form read and set it exactly as before.
 */
import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

/** Radix does not allow "" as an item value; "All …" options use "" so it is mapped to this. */
const EMPTY = "__empty__";
const toItem = (v: string) => (v === "" ? EMPTY : v);
const fromItem = (v: string) => (v === EMPTY ? "" : v);

interface Option {
  value: string;
  label: React.ReactNode;
  text: string;
  disabled?: boolean;
}
interface Group {
  label?: string;
  options: Option[];
}

function textOf(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** Read <option> and <optgroup> children into groups. */
function readOptions(children: React.ReactNode): Group[] {
  const groups: Group[] = [];
  let loose: Group | null = null;
  const toOption = (el: React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>>): Option => {
    const label = el.props.children as React.ReactNode;
    const value = el.props.value ?? textOf(label);
    return { value: String(value), label, text: textOf(label), disabled: el.props.disabled };
  };
  const walk = (nodes: React.ReactNode) =>
    React.Children.forEach(nodes, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === React.Fragment) return walk((child.props as { children?: React.ReactNode }).children);
      if (child.type === "optgroup") {
        const props = child.props as React.OptgroupHTMLAttributes<HTMLOptGroupElement>;
        const options: Option[] = [];
        React.Children.forEach(props.children, (o) => {
          if (React.isValidElement(o) && o.type === "option") options.push(toOption(o as React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>>));
        });
        groups.push({ label: props.label, options });
        loose = null;
      } else if (child.type === "option") {
        if (!loose) groups.push((loose = { options: [] }));
        loose.options.push(toOption(child as React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>>));
      }
    });
  walk(children);
  return groups;
}

export type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "value" | "defaultValue"> & {
  value?: string | number;
  defaultValue?: string | number;
  /** Shown when the value matches no option. */
  placeholder?: string;
};

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { value, defaultValue, onChange, onBlur, name, children, className, disabled, placeholder, required, form, autoComplete, ...rest },
  forwardedRef,
) {
  const groups = React.useMemo(() => readOptions(children), [children]);
  const options = React.useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const nativeRef = React.useRef<HTMLSelectElement | null>(null);
  const controlled = value !== undefined;
  const [inner, setInner] = React.useState(() => String(defaultValue ?? options[0]?.value ?? ""));
  const current = controlled ? String(value) : inner;

  // react-hook-form sets `select.value` directly (default values, reset()). Mirror those writes.
  const setRefs = React.useCallback(
    (el: HTMLSelectElement | null) => {
      nativeRef.current = el;
      if (el && !controlled) {
        const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!;
        Object.defineProperty(el, "value", {
          configurable: true,
          get: () => proto.get!.call(el),
          set: (v: string) => {
            proto.set!.call(el, v);
            setInner(String(v ?? ""));
          },
        });
      }
      if (typeof forwardedRef === "function") forwardedRef(el);
      else if (forwardedRef) forwardedRef.current = el;
    },
    [forwardedRef, controlled],
  );

  const pick = (itemValue: string) => {
    const next = fromItem(itemValue);
    if (!controlled) setInner(next);
    const el = nativeRef.current;
    if (!el) return;
    // Let the native select fire a real change event, so onChange (and react-hook-form) see it.
    const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!;
    proto.set!.call(el, next);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const selected = options.find((o) => o.value === current);
  const ariaInvalid = rest["aria-invalid"];

  return (
    <>
      <SelectPrimitive.Root value={selected ? toItem(selected.value) : ""} onValueChange={pick} disabled={disabled}>
        <SelectPrimitive.Trigger
          id={rest.id}
          aria-label={rest["aria-label"]}
          aria-describedby={rest["aria-describedby"]}
          aria-invalid={ariaInvalid}
          onBlur={() => onBlur?.({ target: nativeRef.current, currentTarget: nativeRef.current, type: "blur" } as unknown as React.FocusEvent<HTMLSelectElement>)}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 text-left text-[15px] text-ink",
            "hover:border-[#cfcde6] focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20",
            "disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger data-[state=open]:border-primary",
            className,
          )}
        >
          <span className={cn("min-w-0 flex-1 truncate", !selected && "text-slate")}>{selected ? selected.text : (placeholder ?? "Choose…")}</span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="size-4 shrink-0 text-slate" aria-hidden />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            collisionPadding={12}
            className="z-[70] max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-float)] data-[state=open]:animate-in"
          >
            <SelectPrimitive.ScrollUpButton className="flex h-6 items-center justify-center text-slate">
              <ChevronUp className="size-4" />
            </SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport className="p-1">
              {groups.map((g, gi) => (
                <SelectPrimitive.Group key={gi}>
                  {g.label && <SelectPrimitive.Label className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-slate">{g.label}</SelectPrimitive.Label>}
                  {g.options.map((o) => (
                    <SelectPrimitive.Item
                      key={o.value}
                      value={toItem(o.value)}
                      disabled={o.disabled}
                      textValue={o.text}
                      className={cn(
                        "relative flex cursor-pointer select-none items-center rounded-lg py-2 pl-3 pr-8 text-[15px] text-ink outline-none",
                        "data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary data-[state=checked]:font-semibold data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
                        g.label && "pl-5",
                      )}
                    >
                      <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                      <SelectPrimitive.ItemIndicator className="absolute right-2.5">
                        <Check className="size-4" aria-hidden />
                      </SelectPrimitive.ItemIndicator>
                    </SelectPrimitive.Item>
                  ))}
                  {gi < groups.length - 1 && g.label && <SelectPrimitive.Separator className="my-1 h-px bg-line" />}
                </SelectPrimitive.Group>
              ))}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton className="flex h-6 items-center justify-center text-slate">
              <ChevronDown className="size-4" />
            </SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>

      {/* The real value, for forms and react-hook-form. Not visible or focusable. */}
      <select
        ref={setRefs}
        name={name}
        form={form}
        required={required}
        autoComplete={autoComplete}
        disabled={disabled}
        aria-hidden
        tabIndex={-1}
        className="sr-only"
        {...(controlled ? { value: String(value) } : { defaultValue: inner })}
        onChange={(e) => {
          if (!controlled) setInner(e.target.value);
          onChange?.(e);
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.text}
          </option>
        ))}
        {!selected && <option value={current}>{current}</option>}
      </select>
    </>
  );
});
