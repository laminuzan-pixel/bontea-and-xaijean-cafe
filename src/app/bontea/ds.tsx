// The BonTea design system's components (canvas ds/bontea bundle.js), as React. Styles: bontea.css (bt-*).
import { DrinkPhoto } from "@/app/DrinkPhoto";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// 24px grid, 2px rounded strokes.
const PATHS = {
  plus: ["M12 5v14", "M5 12h14"],
  minus: ["M5 12h14"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  leaf: ["M4.5 19.5C4.5 11 10 5 19.5 4.5 20 14 14 19.5 4.5 19.5Z", "M4.5 19.5 13 11"],
  info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 11v5", "M12 8h.01"],
  alert: ["M12 3 2.5 20h19L12 3Z", "M12 10v4", "M12 17h.01"],
  x: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M9 9l6 6", "M15 9l-6 6"],
  eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"],
  eyeOff: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M4 4l16 16"],
};
export function Icon({ name, className }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg className={cx("bt-icon", className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "kiosk" | "kiosk-lg";
  block?: boolean;
  icon?: keyof typeof PATHS;
  trailing?: ReactNode;
};
export function Button({ variant = "primary", size = "md", block, icon, trailing, className, children, ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} className={cx("bt-btn", `bt-btn-${variant}`, size !== "md" && `bt-btn-${size}`, block && "bt-btn-block", className)}>
      {icon && <Icon name={icon} />}
      {children}
      {trailing && <span className="bt-btn-trail">{trailing}</span>}
    </button>
  );
}

export type Tone = "neutral" | "forest" | "lime" | "honey" | "sky" | "danger" | "solid";
export function Badge({ tone, dot, className, children }: { tone?: Tone; dot?: boolean; className?: string; children: ReactNode }) {
  return <span className={cx("bt-badge", tone && tone !== "neutral" && `bt-badge-${tone}`, dot && "bt-badge-dot", className)}>{children}</span>;
}

const STATUS: Record<string, [Tone, string]> = {
  new: ["honey", "New"],
  brewing: ["forest", "Preparing"],
  ready: ["lime", "Ready"],
  out_for_delivery: ["sky", "Out for delivery"],
  completed: ["neutral", "Completed"],
  cancelled: ["danger", "Cancelled"],
};
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const [tone, word] = STATUS[status] ?? STATUS.new;
  return (
    <Badge tone={tone} dot>
      {label ?? word}
    </Badge>
  );
}

type DrinkCardProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  name: string;
  description?: string;
  price: string;
  fromPrice?: boolean;
  image?: string | null;
  backdrop?: string;
  soldOut?: boolean;
  tag?: string;
  size?: "kiosk";
};
export function DrinkCard({ name, description, price, fromPrice, image, backdrop, soldOut, tag, size, className, disabled, ...rest }: DrinkCardProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cx("bt-drink", size === "kiosk" && "bt-drink-kiosk", className)}
      disabled={soldOut || disabled}
      style={{ "--bt-backdrop": `var(--backdrop-${backdrop || "milktea"})` } as React.CSSProperties}
    >
      {soldOut ? (
        <span className="bt-drink-tag">
          <Badge>Sold out</Badge>
        </span>
      ) : tag ? (
        <span className="bt-drink-tag">
          <Badge tone="lime">
            <Icon name="leaf" className="bt-icon-sm" />
            {tag}
          </Badge>
        </span>
      ) : null}
      <span className="bt-drink-art">{image && <DrinkPhoto src={image} sizes="160px" />}</span>
      <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span className="bt-drink-name">{name}</span>
        {description && <span className="bt-drink-desc">{description}</span>}
      </span>
      <span className="bt-drink-foot">
        <span className="bt-drink-price">
          {fromPrice && <small>from</small>}
          {price}
        </span>
        {!soldOut && (
          <span className="bt-drink-add" aria-hidden="true">
            <Icon name="plus" />
          </span>
        )}
      </span>
    </button>
  );
}

export type Choice = { value: string; label: string; extra?: string; disabled?: boolean };
export function ChoiceChips({ label, hint, options, value, onChange, size, className }: { label: string; hint?: string; options: Choice[]; value?: string | null; onChange?: (v: string) => void; size?: "kiosk"; className?: string }) {
  const buttons: (HTMLButtonElement | null)[] = [];
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    let n = (i + dir + options.length) % options.length;
    while (options[n].disabled && n !== i) n = (n + dir + options.length) % options.length;
    onChange?.(options[n].value);
    buttons[n]?.focus();
  };
  return (
    <fieldset className={cx("bt-choices", size === "kiosk" && "bt-choices-kiosk", className)}>
      <legend className="bt-choices-legend">
        {label}
        {hint && <span>{hint}</span>}
      </legend>
      <div className="bt-choices-list" role="radiogroup" aria-label={label}>
        {options.map((o, i) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on || (value == null && i === 0) ? 0 : -1}
              className="bt-chip"
              disabled={o.disabled}
              ref={(el) => {
                buttons[i] = el;
              }}
              onClick={() => onChange?.(o.value)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {on && <Icon name="check" />}
              {o.label}
              {o.extra && <span className="bt-chip-extra">{o.extra}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function QuantityStepper({ value, min = 1, max = 20, onChange, label = "Quantity", size }: { value: number; min?: number; max?: number; onChange?: (n: number) => void; label?: string; size?: "kiosk" }) {
  const set = (n: number, e: React.MouseEvent<HTMLButtonElement>) => {
    onChange?.(Math.min(max, Math.max(min, n)));
    // The number ticks; no hook, since server pages import this module too.
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      e.currentTarget.parentElement?.querySelector("output")?.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 250, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
  };
  return (
    <div className={cx("bt-stepper", size === "kiosk" && "bt-stepper-kiosk")} role="group" aria-label={label}>
      <button type="button" aria-label="Remove one" disabled={value <= min} onClick={(e) => set(value - 1, e)}>
        <Icon name="minus" />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="Add one" disabled={value >= max} onClick={(e) => set(value + 1, e)}>
        <Icon name="plus" />
      </button>
    </div>
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { label: string; hint?: string; error?: string; size?: "kiosk" };
export function TextField({ label, hint, error, size, className, id, ...rest }: TextFieldProps) {
  const fieldId = id ?? `bt-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className={cx("bt-field", error && "bt-field-invalid", size === "kiosk" && "bt-field-kiosk", className)}>
      <label htmlFor={fieldId}>{label}</label>
      <input id={fieldId} aria-invalid={error ? true : undefined} aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined} {...rest} />
      {error ? (
        <span id={`${fieldId}-error`} className="bt-field-error">
          {error}
        </span>
      ) : hint ? (
        <span id={`${fieldId}-hint`} className="bt-field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

type OrderCardProps = {
  number: string;
  customer: string;
  channel?: string;
  fulfillment?: string;
  time?: string;
  late?: boolean;
  status: string;
  payment?: string;
  paid?: boolean;
  items: { qty: number; name: string; options?: string }[];
  total: string;
  action?: string;
  actionVariant?: ButtonProps["variant"];
  actionDisabled?: boolean;
  onAction?: () => void;
  className?: string;
};
export function OrderCard(p: OrderCardProps) {
  return (
    <article className={cx("bt-order", p.late && "bt-order-late", p.className)} aria-label={`Order ${p.number}`}>
      <div className="bt-order-head">
        <div>
          <p className="bt-order-no">{p.number}</p>
          <div className="bt-order-who">{p.customer}</div>
          <div className="bt-order-meta">
            {[p.channel, p.fulfillment].filter(Boolean).join(" · ")}
            {p.time && " · "}
            {p.time && <span className="bt-order-meta-time">{p.time}</span>}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
          <StatusBadge status={p.status} />
          {p.payment && <Badge tone={p.paid ? "forest" : "honey"}>{`${p.payment} · ${p.paid ? "Paid" : "Unpaid"}`}</Badge>}
        </div>
      </div>
      <ul className="bt-order-items">
        {p.items.map((it, i) => (
          <li key={i} className="bt-order-item">
            <span className="bt-order-qty">{it.qty}×</span>
            <span>
              {it.name}
              {it.options && <span className="bt-order-opts">{it.options}</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="bt-order-foot">
        <span className="bt-order-total">{p.total}</span>
        {p.action && (
          <Button variant={p.actionVariant ?? "primary"} disabled={p.actionDisabled} onClick={p.onAction}>
            {p.action}
          </Button>
        )}
      </div>
    </article>
  );
}

export function OrderProgress({ steps, current, label = "Order progress" }: { steps: string[]; current: number; label?: string }) {
  return (
    <ol className="bt-progress" aria-label={label}>
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={s} className={cx("bt-step", `bt-step-${state}`)} aria-current={state === "current" ? "step" : undefined}>
            <span className="bt-step-dot">{state === "done" ? <Icon name="check" /> : state === "current" ? <Icon name="leaf" /> : null}</span>
            {s}
          </li>
        );
      })}
    </ol>
  );
}

const NOTICE_ICON = { info: "info", success: "check", warning: "alert", danger: "x" } as const;
export function Notice({ tone = "info", title, className, children }: { tone?: keyof typeof NOTICE_ICON; title?: string; className?: string; children?: ReactNode }) {
  return (
    <div className={cx("bt-notice", tone !== "info" && `bt-notice-${tone}`, className)} role={tone === "danger" ? "alert" : "status"}>
      <Icon name={NOTICE_ICON[tone]} />
      <div>
        {title && <strong className="bt-notice-title">{title}</strong>}
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action, className }: { title: string; body?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("bt-empty", className)}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M8 56C8 30 24 10 58 8c2 30-16 48-50 48Z" fill="var(--lime)" />
        <path d="M12 52C24 40 34 30 46 20" fill="none" stroke="var(--surface-raised)" strokeWidth={3} strokeLinecap="round" />
        <path d="M4 44c0-7 5-12 12-12 0 7-5 12-12 12Z" fill="var(--forest)" />
      </svg>
      <p className="bt-empty-title">{title}</p>
      {body && <p className="bt-empty-body">{body}</p>}
      {action}
    </div>
  );
}
