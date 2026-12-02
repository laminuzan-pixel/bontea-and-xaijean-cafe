import { Bone, Card, Head, Skeleton } from "../../Skeleton";

/** One Drink while it loads: photo and switches on the side, the fields beside them. */
export default function DrinkLoading() {
  return (
    <Skeleton className="ad-form-page">
      <Bone h={24} w={120} />
      <Head />
      <div className="ad-drink-grid">
        <div className="ad-drink-side">
          <Card>
            <Bone h={220} r="xl" />
          </Card>
          <Card lines={3} />
        </div>
        <div className="ad-drink-main">
          <Card lines={6} />
          <Card lines={4} />
        </div>
      </div>
    </Skeleton>
  );
}
