import LabFrame from "../_components/LabFrame";
import LrSchedules from "./LrSchedules";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "lr-schedules")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <LrSchedules />
    </LabFrame>
  );
}
