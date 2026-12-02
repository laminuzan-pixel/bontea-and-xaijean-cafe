"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addPaymentQrAction, paymentQrUploadAction } from "@/app/admin/settings-actions";
import { Notice, TextField } from "@/app/bontea/ds";
import { uploadImage } from "@/app/uploadImage";
import { strings } from "@/lib/strings";

const s = strings.admin.settings;

export function PaymentQrForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fileName, setFileName] = useState("");

  // onSubmit rather than a form action, so a failed upload keeps what the Owner entered.
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const file = form.get("image");
    if (!(file instanceof File) || file.size === 0) return;
    setBusy(true);
    setFailed(false);
    try {
      const key = await uploadImage(file, paymentQrUploadAction);
      await addPaymentQrAction(String(form.get("label") ?? ""), key);
      formEl.reset();
      setFileName("");
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="ad-qr ad-qr-add">
      <TextField label={s.qrLabel} id="qr-label" name="label" maxLength={200} required />
      <label className="bt-btn bt-btn-secondary ad-upload">
        <input
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          className="ad-vh"
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
        />
        <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 16V4 M7 9l5-5 5 5 M5 20h14" />
        </svg>
        {fileName ? `${s.qrImage}: ${fileName}` : s.qrImage}
      </label>
      <button className="bt-btn bt-btn-primary" type="submit" disabled={busy}>
        {s.addQr}
      </button>
      {failed && <Notice tone="danger">{s.uploadFailed}</Notice>}
    </form>
  );
}
