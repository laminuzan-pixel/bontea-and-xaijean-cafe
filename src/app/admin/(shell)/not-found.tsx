import { strings } from "@/lib/strings";

/** Inside the Admin frame: an unknown Admin link, or an Order or Drink that isn't there. */
export default function AdminNotFound() {
  return (
    <div className="ad-stop">
      <svg className="ad-stop-ill" viewBox="0 0 160 120" aria-hidden="true">
        <circle cx="80" cy="62" r="56" fill="#eef6da" />
        <path d="M44 56l46-20 14 32-46 20Z" fill="#ffffff" stroke="#17331f" strokeWidth="3" strokeLinejoin="round" />
        <path d="M104 68l10 24" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
        <circle cx="112" cy="98" r="4" fill="#17331f" />
        <circle cx="122" cy="96" r="4" fill="#17331f" />
        <circle cx="118" cy="104" r="4" fill="#17331f" />
      </svg>
      <h1 className="ad-title">{strings.notFound}</h1>
      <p className="ad-sub">{strings.admin.stop.missingBody}</p>
      <a className="bt-btn bt-btn-secondary" href="/admin">
        {strings.admin.stop.backToSales}
      </a>
    </div>
  );
}
