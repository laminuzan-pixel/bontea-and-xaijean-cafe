import { Bone, Chips, Head, Skeleton } from "../Skeleton";

/** Orders while it loads: filters, then the list. */
export default function OrdersLoading() {
  return (
    <Skeleton className="ad-orders">
      <Head tools={[220, 120]} />
      <div className="ad-filters">
        <Chips className="ad-chips" widths={[88, 120, 104, 96, 112]} />
        <div className="ad-selects">
          <Bone h={48} />
          <Bone h={48} />
        </div>
      </div>
      <div className="ad-card ad-olist">
        <div className="ad-skel-stack">
          {Array.from({ length: 8 }, (_, i) => (
            <Bone key={i} h={52} />
          ))}
        </div>
      </div>
    </Skeleton>
  );
}
