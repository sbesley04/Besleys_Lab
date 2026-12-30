import LabFrame from "../_components/LabFrame";
import KMeans from "./KMeans";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "k-means")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <KMeans />
    </LabFrame>
  );
}
