import { Bone, Card, Skeleton } from "../../Skeleton";

/** One Order while it loads: status on the side, the slip beside it. */
export default function OrderLoading() {
  return (
    <Skeleton className="ad-order">
      <div className="ad-order-bar">
        <Bone h={48} w={140} r="full" />
        <Bone h={48} w={120} r="full" />
      </div>
      <div className="ad-order-grid">
        <div className="ad-order-side">
          <Card lines={5} />
          <Card lines={2} />
        </div>
        <Card lines={10} />
      </div>
    </Skeleton>
  );
}
