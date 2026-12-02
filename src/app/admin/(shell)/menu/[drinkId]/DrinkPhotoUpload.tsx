"use client";
import { DrinkPhoto } from "@/app/DrinkPhoto";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { drinkPhotoUploadAction, saveDrinkPhotoAction } from "@/app/admin/menu-actions";
import { Notice } from "@/app/bontea/ds";
import { uploadImage } from "@/app/uploadImage";
import { strings } from "@/lib/strings";

const m = strings.admin.menu;

/** The Photo card's insides (canvas Edit Drink): the photo on its backdrop, Uploading…, Upload failed, and Upload photo. */
export function DrinkPhotoUpload(props: { drinkId: number; photoUrl: string | null; name: string; backdrop: string; icon: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function upload(file: File) {
    setBusy(true);
    setFailed(false);
    try {
      const key = await uploadImage(file, (type) => drinkPhotoUploadAction(props.drinkId, type));
      await saveDrinkPhotoAction(props.drinkId, key);
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={`ad-photo-art ad-bd-${props.backdrop}`}>
        {props.photoUrl ? (
          <DrinkPhoto src={props.photoUrl} alt={m.photoAlt(props.name)} sizes="170px" />
        ) : (
          <svg className="k-i ad-art-icon" viewBox="0 0 24 24" role="img" aria-label={m.noPhoto}>
            <path d={props.icon} />
          </svg>
        )}
        {busy && (
          <span className="ad-photo-busy" role="status">
            <span className="ad-spin" aria-hidden="true" />
            {m.uploading}
          </span>
        )}
      </div>
      {failed && <Notice tone="danger">{m.photoError}</Notice>}
      <label className="bt-btn bt-btn-secondary ad-upload">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="ad-vh"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so picking the same file again (a retry) still fires
            if (file) upload(file);
          }}
        />
        <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 16V4 M7 9l5-5 5 5 M5 20h14" />
        </svg>
        {m.uploadPhotoButton}
      </label>
      <p className="ad-help">{m.photoHelp}</p>
    </>
  );
}
