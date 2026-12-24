"use client";
import { DrinkPhoto } from "@/app/DrinkPhoto";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { uploadImage } from "@/app/uploadImage";
import { placeOrderAction, proofUploadAction } from "@/app/kiosk-actions";
import { errorMessage } from "@/lib/errors";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { tryPriceLine, type CartLine } from "@/modules/pricing";
import { Button, ChoiceChips, EmptyState, Notice, QuantityStepper, TextField } from "../bontea/ds";
import { backdropFor } from "../bontea/menuArt";
import { KioskHeader } from "../KioskHeader";
import { stepProblems } from "./checkoutHint";
import type { KioskData, KioskDrink } from "./KioskApp";
import { emptyCheckout, loadCheckout, rememberOrder, saveCart, saveCheckout, type SavedCheckout } from "./storage";
import "../bontea-kiosk.css";
import "./checkout.css";

const k = strings.kiosk;
const c = k.ck;
const tb = k.tablet;
const { dineIn, takeOut } = strings.staff.board; // the words Staff see on the Order board
const MAX_QUANTITY = 99; // the server's limit (modules/pricing)
const RING = 2 * Math.PI * 27;
const url = (step: number) => `?view=checkout&step=${step}`;
// How many Checkout entries sit under this one in the browser history (steps step-1, step-2, …), so Back can be history.back().
const depth = (): number => (typeof history.state?.ckDepth === "number" ? history.state.ckDepth : 0);

// 24px icon paths from the canvas.
const STEP_ICON = [
  "M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8Z M9 8V7a3 3 0 0 1 6 0v1",
  "M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11Z M9.5 10a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z",
  "M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z M4 21a8 8 0 0 1 16 0",
  "M3 6h18v12H3Z M3 10h18 M7 15h3",
];
const ICON = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  add: "M12 5v14 M5 12h14",
  pickup: "M4 9l1.5-5h13L20 9 M5 9v11h14V9 M4 9h16 M10 20v-5h4v5",
  delivery: "M2.5 17.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M15.5 17.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M5.5 17.5 9 10h6l3.5 7.5 M9 10 7.5 6H5 M15 6h2l1.5 4",
  cash: "M3 7h18v10H3Z M9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z M6 10v4 M18 10v4",
  qr: "M4 4h6v6H4Z M14 4h6v6h-6Z M4 14h6v6H4Z M14 14h2 M20 14v2 M14 18h2v2 M18 18h2v2",
  spinner: "M21 12a9 9 0 1 1-6.2-8.6",
  upload: "M12 15V4 M7 9l5-5 5 5 M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
};
const Svg = ({ d, small }: { d: string; small?: boolean }) => (
  <svg className={small ? "k-i k-i-20" : "k-i"} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

/**
 * Checkout in four steps with a Step Rail (stories 13–23): cart, Pickup or Delivery, details, payment. The step is in the
 * URL (?view=checkout&step=2, history.pushState) so the phone's back button goes back one step; the step and details are
 * also kept in sessionStorage so they survive switching to an e-wallet app and a reload.
 * On the shop's Kiosk tablet step 2 asks Take-out or Dine-in, and everyone pays at the counter.
 */
export function Checkout(props: {
  data: KioskData;
  drinks: KioskDrink[];
  cart: CartLine[];
  setCart: (fn: (c: CartLine[]) => CartLine[]) => void;
  onBack: () => void;
}) {
  const { data, cart } = props;
  const { tablet } = data;
  const steps = tablet ? tb.steps : c.steps;
  const router = useRouter();
  const params = useSearchParams();
  // null until read from storage (in the same effect flush as KioskApp loads the cart, so both arrive together)
  const [saved, setSaved] = useState<SavedCheckout | null>(null);
  const [uploading, setUploading] = useState<string | null>(null); // the file's name
  const [uploadFailed, setUploadFailed] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const placed = useRef(false);
  const head = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef<number | null>(null);
  const stepDir = useRef({ step: 0, dir: "fwd" }); // which way the shown step slid in (motion.css); fixed per step so re-renders don't restart it
  // Delivery is ignored below when there are no active Delivery Areas or QR codes (canDeliver).
  // The Menu's cart panel saves its Pickup/Delivery choice here too, so step 2 starts on it.
  useEffect(() => setSaved((prev) => prev ?? loadCheckout() ?? emptyCheckout), []);

  const s = saved ?? emptyCheckout;
  const canDeliver = data.zones.length > 0 && data.qrs.length > 0; // Delivery is always QR transfer
  const delivery = s.delivery && canDeliver;
  const zone = delivery ? (data.zones.find((z) => z.id === s.zoneId) ?? null) : null;
  const qr = data.qrs.length > 0 && (delivery || s.payQr);
  const qrCode = data.qrs.find((x) => x.id === s.qrId) ?? data.qrs[0];
  const priced = cart.map((l) => tryPriceLine(props.drinks, l));
  const subtotal = priced.reduce((sum, p) => sum + (p?.lineTotal ?? 0), 0);
  const total = subtotal + (zone?.fee ?? 0);
  const count = cart.reduce((n, l) => n + l.quantity, 0);
  const proof = s.proof;
  const stale = !!proof && proof.total !== total;
  const problems = stepProblems({
    lineCount: cart.length,
    anyUnavailable: priced.some((p) => !p),
    name: s.name,
    delivery,
    zone,
    address: s.address,
    phone: s.phone,
    subtotal,
    total,
    qr,
    proofTotal: proof?.total ?? null,
    uploading: uploading !== null,
  });

  // The step asked for (URL, else where the Customer left off), but never past one with something missing.
  const firstProblem = problems.findIndex(Boolean);
  const maxStep = Math.min(s.seen, firstProblem < 0 ? 4 : firstProblem + 1);
  const step = Math.max(1, Math.min(Math.floor(Number(params.get("step"))) || s.step, maxStep));
  const last = step === 4;
  if (stepDir.current.step !== step) stepDir.current = { step, dir: step < stepDir.current.step ? "back" : "fwd" };

  useEffect(() => {
    if (!saved) return;
    const asked = Number(params.get("step"));
    if (!asked) {
      // Arrived from the menu: lay the steps into history one by one, so Back and the phone's back button retrace them.
      history.replaceState({ ckDepth: 0 }, "", url(1));
      for (let i = 2; i <= step; i++) history.pushState({ ckDepth: i - 1 }, "", url(i));
    } else if (asked !== step) history.replaceState({ ckDepth: 0 }, "", url(step));
  }, [saved, params, step]);

  useEffect(() => {
    if (saved && !placed.current) saveCheckout({ ...saved, step });
  }, [saved, step]);

  // A new step starts at the top, with focus on its heading.
  useEffect(() => {
    if (!saved) return;
    if (shownStep.current !== null && shownStep.current !== step) {
      window.scrollTo(0, 0);
      head.current?.focus({ preventScroll: true });
    }
    shownStep.current = step;
  }, [saved, step]);

  function update(patch: Partial<SavedCheckout>) {
    if (placing) return;
    setError(null);
    setSaved((prev) => ({ ...(prev ?? emptyCheckout), ...patch }));
  }

  function go(n: number) {
    if (placing || n === step) return;
    update({ seen: Math.max(s.seen, n) }); // before the URL changes, so the new step is never clamped back
    if (n > step) for (let i = step + 1; i <= n; i++) history.pushState({ ckDepth: depth() + 1 }, "", url(i));
    else if (depth() >= step - n) history.go(n - step);
    else history.replaceState({ ckDepth: 0 }, "", url(n)); // opened straight on a later step: no earlier entries to go back to
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(file.name);
    setUploadFailed(false);
    try {
      const key = await uploadImage(file, (type) => proofUploadAction(type, file.size));
      update({ proof: { key, total, name: file.name } });
    } catch {
      setUploadFailed(true);
    } finally {
      setUploading(null);
    }
  }

  async function place() {
    setPlacing(true);
    setError(null);
    const result = await placeOrderAction({
      customerName: s.name,
      fulfillment: delivery ? "delivery" : "pickup",
      paymentMethod: qr ? "qr_transfer" : "cash",
      lines: cart,
      proofKey: qr ? proof?.key : undefined,
      delivery: zone ? { zoneId: zone.id, address: s.address, landmark: s.landmark, phone: s.phone } : undefined,
      dineIn: s.dineIn,
    }).catch(() => null);
    if (!result?.ok) {
      setError(errorMessage(result?.error) ?? k.placeFailed);
      setPlacing(false);
      if (result) router.refresh(); // the shop said no: show what changed since this page loaded, like a Drink that just sold out
      return;
    }
    if (tablet) return tablet.placed(result.value);
    rememberOrder({ token: result.value.token, orderNumber: result.value.orderNumber, placedAt: Date.now() });
    // Empty the stored cart and details now (this screen unmounts before an effect would save), but keep showing them until we leave.
    placed.current = true;
    saveCart([]);
    saveCheckout(null);
    router.push(`/order/${result.value.token}`);
  }

  const header = <KioskHeader shopName={data.shopName} status={{ text: data.shopAddress ? `${k.openNow} · ${data.shopAddress}` : k.openNow, open: true }} tablet={!!tablet} />;
  if (!saved) {
    return (
      <div className="k-root cs">
        <div className="k-cq">
          <div className="cs-page">{header}</div>
        </div>
      </div>
    );
  }

  const shorts = [c.short[0], tablet ? (s.dineIn ? dineIn : takeOut) : delivery ? k.delivery : k.pickup, c.short[2], c.short[3]];
  const subs = [c.subCart, k.howToGet, delivery ? c.subDetailsDelivery : c.subDetailsPickup, (tablet ? tb : c).subPay(formatPeso(total))];
  const answers = [
    k.cartBar(count, formatPeso(subtotal)),
    tablet ? shorts[1] : delivery ? c.answerDelivery(zone?.name ?? null) : c.answerPickup,
    s.name.trim() || c.answerNoName,
    qr ? c.answerQr(qrCode?.label ?? "") : k.cash,
  ];
  const problem = last ? (problems.find(Boolean) ?? null) : problems[step - 1];
  const failed = last && !problem && error;
  const hint = failed ? error : (problem ?? (!last ? k.hint.next(steps[step]) : qr ? k.hint.qrOk : k.hint.cashOk));
  const hintCls = failed ? "kb-hint cs-error" : problem ? "kb-hint kb-hint-warn" : "kb-hint";
  const belowMin = !!zone && zone.minimum != null && subtotal < zone.minimum;
  const minFee = Math.min(...data.zones.map((z) => z.fee));

  const lines = cart.map((line, i) => {
    const p = priced[i];
    const d = props.drinks.find((x) => x.id === line.drinkId);
    const name = p?.drinkName ?? d?.name ?? k.unavailable;
    const opts = p ? [p.sizeName, ...p.options.map((o) => o.optionName)].join(" · ") : "";
    const thumb = (
      <span className={`kb-thumb bd-${backdropFor(name)}`}>{d?.photoUrl && <DrinkPhoto src={d.photoUrl} sizes="44px" />}</span>
    );
    return { line, i, p, name, opts, thumb, offCls: p ? "" : "cs-line-off" };
  });

  const nextButton = (size: "kiosk" | "kiosk-lg", hintId: string) =>
    !last ? (
      <Button size={size} block disabled={!!problem} aria-describedby={hintId} onClick={() => go(step + 1)}>
        {c.continue}
      </Button>
    ) : (
      <Button size={size} block disabled={!!problem || placing} aria-describedby={hintId} onClick={place}>
        {placing ? k.placing : c.placeOrder}
      </Button>
    );
  const hintP = (id: string) => (
    <p id={id} className={hintCls} role={failed ? "alert" : "status"}>
      {hint}
    </p>
  );

  return (
    <div className="k-root cs">
      <div className="k-cq">
        <div className="cs-page">
          {header}

          <div className="cs-ringhead">
            <span className="cs-ring">
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="27" fill="none" stroke="#e3e8dc" strokeWidth="6" />
                <circle cx="32" cy="32" r="27" fill="none" stroke="#1c723f" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${((RING * step) / 4).toFixed(1)} ${RING.toFixed(1)}`} transform="rotate(-90 32 32)" />
              </svg>
              <span className="cs-ring-n">{c.ringN(step)}</span>
            </span>
            <span className="cs-ring-txt">
              <span className="k-over">{c.ringOver(step)}</span>
              <strong>{steps[step - 1]}</strong>
              <span className="k-muted">{last ? c.lastStep : k.hint.next(steps[step])}</span>
            </span>
          </div>

          <div className="cs-body">
            <nav className="cs-rail" aria-label={c.railLabel}>
              <p className="k-over cs-rail-h">{k.checkout}</p>
              <ol className="cs-rail-list">
                {steps.map((label, i) => {
                  const n = i + 1;
                  const now = n === step;
                  const done = n < step && !problems[i];
                  const locked = placing || (!now && (n > s.seen || problems.slice(0, i).some(Boolean)));
                  const answer = n < step ? answers[i] : "";
                  return (
                    <li key={n} className={`cs-rail-item ${now ? "is-now" : done ? "is-done" : "is-next"}`}>
                      <button type="button" className="cs-rail-btn" aria-current={now ? "step" : undefined} disabled={locked} onClick={() => go(n)} aria-label={c.stepAria(n, label, now ? "current" : done ? "done" : null, answer)}>
                        <span className="cs-dot">
                          <Svg d={done ? ICON.check : STEP_ICON[i]} small />
                        </span>
                        <span className="cs-rail-txt">
                          <span className="cs-long">{label}</span>
                          <span className="cs-short">{shorts[i]}</span>
                          <span className="cs-answer">{answer}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <main className="cs-main">
              <section className="cs-card" aria-labelledby="cs-h">
                <div className="cs-head">
                  <h1 className="cs-title" id="cs-h" tabIndex={-1} ref={head}>
                    {steps[step - 1]}
                  </h1>
                  <p className="cs-sub">{subs[step - 1]}</p>
                </div>

                <div key={step} className={`ck-form m-step-${stepDir.current.dir}${placing ? " cs-busy" : ""}`} aria-busy={placing}>
                  {step === 1 && (
                    <>
                      {cart.length > 0 ? (
                        <ul className="kb-lines cs-lines">
                          {lines.map(({ line, i, p, name, opts, thumb, offCls }) => (
                            <li key={i} className={`kb-line ${offCls}`}>
                              {thumb}
                              <div style={{ minWidth: 0 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                                  <span className="kb-line-name" style={{ fontSize: 16 }}>
                                    {name}
                                  </span>
                                  <span className="k-num" style={{ fontWeight: 600 }}>
                                    {p ? formatPeso(p.lineTotal) : ""}
                                  </span>
                                </div>
                                <div className="kb-line-opts" style={{ fontSize: 14 }}>
                                  {opts}
                                </div>
                                {!p && <span className="cs-off">{k.unavailable}</span>}
                                <div className="kb-line-foot">
                                  {p && (
                                    <QuantityStepper
                                      value={line.quantity}
                                      max={MAX_QUANTITY}
                                      size="kiosk"
                                      label={k.quantity}
                                      onChange={(q) => props.setCart((all) => all.map((x, j) => (j === i ? { ...x, quantity: q } : x)))}
                                    />
                                  )}
                                  <button type="button" className="kb-link-btn" aria-label={k.remove(name)} onClick={() => props.setCart((all) => all.filter((_, j) => j !== i))}>
                                    {k.removeShort}
                                  </button>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <EmptyState title={k.hint.empty} body={c.emptyBody} />
                      )}
                      <Button variant="secondary" size="kiosk" className="cs-more" onClick={props.onBack}>
                        <Svg d={ICON.add} small />
                        {c.addMore}
                      </Button>
                    </>
                  )}

                  {step === 2 && tablet && (
                    <div className="ck-opts" role="radiogroup" aria-label={k.howToGet}>
                      <button type="button" className="ck-opt" role="radio" aria-checked={!s.dineIn} onClick={() => update({ dineIn: false })}>
                        <Svg d={STEP_ICON[0]} />
                        <strong>{takeOut}</strong>
                        <span>{tb.takeOutSub}</span>
                      </button>
                      <button type="button" className="ck-opt" role="radio" aria-checked={s.dineIn} onClick={() => update({ dineIn: true })}>
                        <Svg d={ICON.pickup} />
                        <strong>{dineIn}</strong>
                        <span>{tb.dineInSub}</span>
                      </button>
                    </div>
                  )}
                  {step === 2 && !tablet && (
                    <>
                      <div className="ck-opts" role="radiogroup" aria-label={k.howToGet}>
                        <button type="button" className="ck-opt" role="radio" aria-checked={!delivery} onClick={() => update({ delivery: false })}>
                          <Svg d={ICON.pickup} />
                          <strong>{k.pickup}</strong>
                          <span>{c.pickupSub}</span>
                        </button>
                        <button type="button" className="ck-opt" role="radio" aria-checked={delivery} disabled={!canDeliver} onClick={() => update({ delivery: true })}>
                          <Svg d={ICON.delivery} />
                          <strong>{k.delivery}</strong>
                          <span>{canDeliver ? c.deliverySub(formatPeso(minFee)) : c.notAvailable}</span>
                        </button>
                      </div>
                      {!data.qrs.length && <Notice tone="info">{c.noDeliveryQr}</Notice>}
                      {delivery && (
                        <>
                          <fieldset className="k-field">
                            <legend className="k-legend">
                              {k.zone} <span>{c.pickOne}</span>
                            </legend>
                            <div className="ck-zones" role="radiogroup" aria-label={k.zone}>
                              {data.zones.map((z) => (
                                <button key={z.id} type="button" className="ck-zone" role="radio" aria-checked={z.id === zone?.id} onClick={() => update({ zoneId: z.id })}>
                                  <span className="ck-radio" aria-hidden="true" />
                                  <span>
                                    <span className="ck-zone-name">{z.name}</span>
                                    <span className="ck-zone-sub">{z.minimum != null ? c.areaMinimum(formatPeso(z.minimum)) : c.noMinimum}</span>
                                  </span>
                                  <span className="ck-zone-fee">{formatPeso(z.fee)}</span>
                                </button>
                              ))}
                            </div>
                          </fieldset>
                          {belowMin && (
                            <>
                              <Notice tone="warning" title={c.belowMinTitle(formatPeso(subtotal))}>
                                {k.hint.belowMinimum(formatPeso(zone?.minimum ?? 0))}
                              </Notice>
                              <Button variant="secondary" size="kiosk" className="cs-more" onClick={() => go(1)}>
                                {c.changeCart}
                              </Button>
                            </>
                          )}
                        </>
                      )}
                    </>
                  )}

                  {step === 3 && (
                    <>
                      <TextField label={k.firstName} hint={c.nameHint} value={s.name} onChange={(e) => update({ name: e.target.value })} size="kiosk" maxLength={200} autoComplete="given-name" placeholder={c.namePlaceholder} />
                      {delivery && (
                        <>
                          <TextField label={k.address} value={s.address} onChange={(e) => update({ address: e.target.value })} size="kiosk" maxLength={200} autoComplete="street-address" placeholder={c.addressPlaceholder} />
                          <div className="ck-2">
                            <TextField label={k.landmark} value={s.landmark} onChange={(e) => update({ landmark: e.target.value })} size="kiosk" maxLength={200} placeholder={c.landmarkPlaceholder} />
                            <TextField label={k.phone} value={s.phone} onChange={(e) => update({ phone: e.target.value })} size="kiosk" maxLength={200} type="tel" autoComplete="tel" inputMode="tel" placeholder={c.phonePlaceholder} />
                          </div>
                        </>
                      )}
                      <p className="ck-privacy">
                        {tablet ? (
                          tb.privacy
                        ) : (
                          <>
                            {k.privacy}{" "}
                            <a href="/privacy" target="_blank">
                              {k.privacyLink}
                            </a>
                          </>
                        )}
                      </p>
                    </>
                  )}

                  {last && (
                    <>
                      {tablet && <Notice tone="info">{tb.payBody}</Notice>}
                      {delivery && <Notice tone="info">{k.deliveryIsQr}</Notice>}
                      {!delivery && !tablet && (
                        <div className="ck-opts" role="radiogroup" aria-label={k.payment}>
                          <button type="button" className="ck-opt" role="radio" aria-checked={!qr} onClick={() => update({ payQr: false })}>
                            <Svg d={ICON.cash} />
                            <strong>{k.cash}</strong>
                            <span>{c.cashSub}</span>
                          </button>
                          <button type="button" className="ck-opt" role="radio" aria-checked={qr} disabled={!data.qrs.length} onClick={() => update({ payQr: true })}>
                            <Svg d={ICON.qr} />
                            <strong>{k.qrTransfer}</strong>
                            <span>{data.qrs.length ? c.qrSub : c.notAvailable}</span>
                          </button>
                        </div>
                      )}
                      {!data.qrs.length && !tablet && <Notice tone="info">{k.noQrs}</Notice>}
                      {qr && qrCode && (
                        <>
                          {data.qrs.length > 1 && (
                            <ChoiceChips label={k.qrChoose} options={data.qrs.map((x) => ({ value: String(x.id), label: x.label }))} value={String(qrCode.id)} onChange={(v) => update({ qrId: Number(v) })} size="kiosk" />
                          )}
                          <div className="ck-qr">
                            <div className="ck-qr-img">
                              <img src={qrCode.url} alt={k.qrAlt(qrCode.label)} />
                              <p>{c.qrCaption(data.shopName, qrCode.label)}</p>
                            </div>
                            <div>
                              <p className="k-over">{k.sendExactly}</p>
                              <div className="ck-amt">{formatPeso(total)}</div>
                              <ol className="ck-steps">
                                {c.qrSteps(qrCode.label, formatPeso(total)).map((t) => (
                                  <li key={t}>{t}</li>
                                ))}
                              </ol>
                            </div>
                          </div>
                          {uploadFailed && (
                            <Notice tone="danger" title={c.uploadFailedTitle}>
                              {c.uploadFailedBody}
                            </Notice>
                          )}
                          {uploading !== null ? (
                            <div className="ck-drop cs-uploading" role="status">
                              <span className="ck-drop-ic">
                                <Svg d={ICON.spinner} />
                              </span>
                              <span>
                                <strong style={{ display: "block", fontSize: 17, lineHeight: "22px" }}>{k.proofUploading}</strong>
                                <span className="k-muted" style={{ fontSize: 14, lineHeight: "20px" }}>
                                  {uploading}
                                </span>
                              </span>
                            </div>
                          ) : !proof ? (
                            <label className="ck-drop">
                              <ProofInput onFile={upload} />
                              <span className="ck-drop-ic">
                                <Svg d={ICON.upload} />
                              </span>
                              <span>
                                <strong style={{ display: "block", fontSize: 17, lineHeight: "22px" }}>{c.proofTitle}</strong>
                                <span className="k-muted" style={{ fontSize: 14, lineHeight: "20px" }}>
                                  {c.proofBody}
                                </span>
                              </span>
                            </label>
                          ) : (
                            <div className={stale ? "ck-proof cs-proof cs-proof-stale" : "ck-proof cs-proof"} role="status">
                              <svg className="ck-receipt" viewBox="0 0 44 56" aria-hidden="true">
                                <rect x="1" y="1" width="42" height="54" rx="6" fill="#ffffff" stroke="#7d8d78" />
                                <circle cx="22" cy="17" r="7" fill="#1c723f" />
                                <path d="M18.5 17l2.5 2.5 4.5-5" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                                <path d="M10 31h24 M10 37h18 M10 43h22" stroke="#e3e8dc" strokeWidth="3" strokeLinecap="round" />
                              </svg>
                              <span className="cs-proof-txt">
                                <strong>{stale ? c.proofStale : c.proofUploaded}</strong>
                                <span className="k-muted">{c.proofFor(proof.name, formatPeso(proof.total))}</span>
                              </span>
                              <label className="k-pill">
                                <ProofInput onFile={upload} />
                                {c.replace}
                              </label>
                            </div>
                          )}
                        </>
                      )}
                      <div className="cs-recap">
                        <h2 className="k-h2">{c.recap}</h2>
                        {steps.slice(0, 3).map((label, i) => (
                          <div key={label} className="cs-recap-row">
                            <span>
                              <span className="k-over">{tablet ? label : shorts[i]}</span>
                              <strong>{answers[i]}</strong>
                            </span>
                            <button type="button" className="kb-link-btn" disabled={placing} onClick={() => go(i + 1)} aria-label={c.changeAria(label)}>
                              {c.change}
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </section>
            </main>

            <aside className="cs-sum k-card" aria-label={c.summary}>
              <h2 className="k-h2">{c.yourOrder}</h2>
              {cart.length > 0 && (
                <ul className="kb-lines" tabIndex={0} aria-label={c.linesLabel}>
                  {lines.map(({ line, i, p, name, opts, thumb, offCls }) => (
                    <li key={i} className={`kb-line cs-sum-line ${offCls}`}>
                      {thumb}
                      <span>
                        <span className="kb-line-name">
                          {line.quantity}× {name}
                        </span>
                        <span className="kb-line-opts" style={{ display: "block" }}>
                          {p ? opts : k.unavailable}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="kb-sum">
                <div className="kb-sum-row">
                  <span>{k.subtotal}</span>
                  <span className="k-num">{formatPeso(subtotal)}</span>
                </div>
                {zone && (
                  <div className="kb-sum-row">
                    <span>{c.feeRow(zone.name)}</span>
                    <span className="k-num">{formatPeso(zone.fee)}</span>
                  </div>
                )}
                <div className="kb-sum-total">
                  <span>{k.total}</span>
                  <span className="k-num">{formatPeso(total)}</span>
                </div>
              </div>
              <div className="cs-sum-nav">
                {nextButton("kiosk-lg", "cs-hint-sum")}
                {hintP("cs-hint-sum")}
                {step === 1 ? (
                  <Button variant="ghost" size="kiosk" block onClick={props.onBack}>
                    {k.backToMenu}
                  </Button>
                ) : (
                  !placing && (
                    <Button variant="ghost" size="kiosk" block onClick={() => go(step - 1)}>
                      {c.back}
                    </Button>
                  )
                )}
              </div>
            </aside>
          </div>

          <div className="cs-bar">
            <div className={placing ? "cs-bar-in cs-bar-placing" : "cs-bar-in"}>
              <div className="cs-bar-info">
                {hintP("cs-hint-bar")}
                <strong className="cs-bar-total">{formatPeso(total)}</strong>
              </div>
              {step === 1 ? (
                <Button variant="ghost" size="kiosk" className="cs-bar-back" onClick={props.onBack}>
                  {c.menu}
                </Button>
              ) : (
                !placing && (
                  <span className="cs-bar-back">
                    <Button variant="ghost" size="kiosk" onClick={() => go(step - 1)}>
                      {c.back}
                    </Button>
                  </span>
                )
              )}
              <span className="cs-bar-next">{nextButton("kiosk", "cs-hint-bar")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProofInput({ onFile }: { onFile: (f: File | undefined) => void }) {
  return (
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="k-vh"
      onChange={(e) => {
        onFile(e.target.files?.[0]);
        e.target.value = ""; // the same file can be chosen again after a failure
      }}
    />
  );
}
