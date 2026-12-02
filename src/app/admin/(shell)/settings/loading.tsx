import { Card, Chips, Head, Skeleton } from "../Skeleton";

/** Settings while it loads: the section chips, then the section cards. */
export default function SettingsLoading() {
  return (
    <Skeleton className="ad-form-page ad-settings">
      <Head />
      <Chips className="ad-chips ad-jump" widths={[96, 88, 120, 132, 104]} />
      <div className="ad-settings-grid">
        <Card lines={4} />
        <Card lines={7} />
        <Card lines={4} />
        <Card lines={3} />
      </div>
    </Skeleton>
  );
}
