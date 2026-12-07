"use client";
import { useState } from "react";
import { AdminDialog } from "@/app/admin/AdminDialog";
import { ownerProofUrlAction } from "@/app/admin/actions";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";

const b = strings.staff.board;

/** View an Order's Payment proof (view only: Staff review it on the Order board). */
export function ProofButton({ orderId, orderNo, total }: { orderId: number; orderNo: string; total: number }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null | undefined>(undefined); // undefined while loading, null when the image is gone
  const [failed, setFailed] = useState(false);

  async function show() {
    setOpen(true);
    setUrl(undefined);
    setFailed(false);
    try {
      setUrl(await ownerProofUrlAction(orderId));
    } catch {
      setOpen(false); // a storage or network failure is not "no image": say so, and let the Owner try again
      setFailed(true);
    }
  }

  return (
    <>
      <button type="button" className="bt-btn bt-btn-secondary" aria-haspopup="dialog" onClick={show}>
        {b.viewProof}
      </button>
      {failed && (
        <p className="sa-note-error" role="alert">
          {b.proofFailed}
        </p>
      )}
      {open && (
        <AdminDialog title={b.proofTitle(orderNo)} onClose={() => setOpen(false)}>
          {url === undefined ? (
            <div className="sa-proof-wait" role="status">
              <svg className="k-i sa-spin" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-6.2-8.6" />
              </svg>
              <span>{b.proofLoading}</span>
            </div>
          ) : url ? (
            <img className="sa-proof" src={url} alt={b.proofTitle(orderNo)} />
          ) : (
            <div className="sa-proof-wait" role="status">
              <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 5h16v14H4Z M3 3l18 18" />
              </svg>
              <span>{b.proofGone}</span>
            </div>
          )}
          <div className="sa-check">
            <span className="k-muted">{b.totalToMatch}</span>
            <strong>{formatPeso(total)}</strong>
          </div>
        </AdminDialog>
      )}
    </>
  );
}
