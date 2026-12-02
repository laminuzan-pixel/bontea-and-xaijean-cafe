import { Card, Head, Skeleton } from "../../Skeleton";

/** Option groups while they load. */
export default function OptionsLoading() {
  return (
    <Skeleton className="ad-form-page">
      <Head tools={[180]} />
      <div className="ad-groups">
        <Card lines={4} />
        <Card lines={4} />
        <Card lines={3} />
      </div>
    </Skeleton>
  );
}
