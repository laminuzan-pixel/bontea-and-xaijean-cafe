import { Bone, Card, Head, Skeleton } from "../Skeleton";

/** Kiosk QR & links while it loads: the links card, then the poster. */
export default function QrLoading() {
  return (
    <Skeleton className="ad-form-page">
      <Head tools={[140]} />
      <Card className="ad-wide-note" lines={3} />
      <div style={{ display: "flex", justifyContent: "center" }}>
        <Bone h={560} w={420} r="xl" />
      </div>
    </Skeleton>
  );
}
