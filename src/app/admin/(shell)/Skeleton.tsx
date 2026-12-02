import { strings } from "@/lib/strings";

/**
 * Loading pages (each route's loading.tsx): the real page's layout classes with grey bones (motion.css .ad-bone) where
 * the content goes, so each page shows its own shape and nothing jumps when it arrives.
 */
export function Skeleton({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div className={className} role="status" aria-busy="true">
      <span className="ad-vh">{strings.admin.loading}</span>
      {children}
    </div>
  );
}

/** One grey shape; a number is pixels. */
export const Bone = ({ h, w = "100%", r, className }: { h?: number; w?: number | string; r?: "full" | "xl"; className?: string }) => (
  <i className={className ? `ad-bone ${className}` : "ad-bone"} aria-hidden="true" style={{ height: h, width: w, borderRadius: r && `var(--radius-${r})` }} />
);

/** Lines of text, the last one shorter. */
export const Lines = ({ n }: { n: number }) => (
  <div className="ad-skel-stack">
    {Array.from({ length: n }, (_, i) => (
      <Bone key={i} h={16} w={n > 1 && i === n - 1 ? "60%" : "100%"} />
    ))}
  </div>
);

/** A white card with a heading, then lines or children; className places it in the page's grid. */
export const Card = ({ className, lines = 3, children }: { className?: string; lines?: number; children?: React.ReactNode }) => (
  <div className={className ? `ad-card ${className}` : "ad-card"}>
    <div className="ad-skel-stack">
      <Bone h={24} w="45%" />
      {children ?? <Lines n={lines} />}
    </div>
  </div>
);

/** The page title and subtitle, and the header's buttons by width. */
export const Head = ({ tools = [] }: { tools?: number[] }) => (
  <div className="ad-head">
    <div className="ad-head-txt ad-skel-stack">
      <Bone h={36} w={260} />
      <Bone h={20} w={340} />
    </div>
    {tools.length > 0 && (
      <div className="ad-head-tools">
        {tools.map((w, i) => (
          <Bone key={i} h={48} w={w} r="full" />
        ))}
      </div>
    )}
  </div>
);

/** A row of pill chips (Orders filters, Menu categories, Settings sections). */
export const Chips = ({ className, widths }: { className: string; widths: number[] }) => (
  <div className={className}>
    {widths.map((w, i) => (
      <Bone key={i} h={48} w={w} r="full" />
    ))}
  </div>
);

/** Staff and Devices: a list of cards, and the add form beside it. */
export const PeopleSkeleton = () => (
  <Skeleton className="ad-form-page">
    <Head />
    <div className="ad-two">
      <div className="ad-people-list">
        {[0, 1, 2].map((i) => (
          <div key={i} className="ad-card">
            <div className="ad-person-top">
              <Bone h={56} w={56} r="full" />
              <div className="ad-person-txt">
                <Lines n={2} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <Card lines={4} />
    </div>
  </Skeleton>
);
