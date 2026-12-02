import { Bone, Chips, Head, Skeleton } from "../Skeleton";

/** Menu while it loads: categories, then Drink cards. */
export default function MenuLoading() {
  return (
    <Skeleton className="ad-menu">
      <Head tools={[280, 140]} />
      <div className="ad-menu-body">
        <Chips className="ad-cats" widths={[96, 120, 104, 112]} />
        <div className="ad-cards">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="ad-dcard">
              <Bone className="ad-dcard-art" />
              <div className="ad-dcard-body ad-skel-stack" style={{ paddingBottom: 16 }}>
                <Bone h={20} w="75%" />
                <Bone h={16} w="40%" />
                <Bone h={32} r="full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Skeleton>
  );
}
