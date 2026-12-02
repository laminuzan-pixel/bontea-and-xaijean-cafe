import { Bone, Card, Head, Skeleton } from "./Skeleton";

/** Home (Sales) while it loads; also the fallback for any Admin page without its own. */
export default function HomeLoading() {
  return (
    <Skeleton className="ad-sales">
      <Head tools={[220, 120]} />
      <Bone h={120} r="xl" />
      <section className="ad-needs">
        <Bone h={24} w={200} />
        <div className="ad-needs-row">
          {[0, 1, 2].map((i) => (
            <Bone key={i} h={88} r="xl" />
          ))}
        </div>
      </section>
      <div className="ad-kpis">
        {[0, 1, 2].map((i) => (
          <Bone key={i} h={96} r="xl" />
        ))}
      </div>
      <Card className="ad-hours">
        <Bone h={200} />
      </Card>
      <Card className="ad-top5" lines={5} />
      <Card className="ad-mix" lines={2} />
      <Card className="ad-people" lines={4} />
      <Card className="ad-shifts" lines={4} />
      <Card className="ad-money" lines={3} />
    </Skeleton>
  );
}
