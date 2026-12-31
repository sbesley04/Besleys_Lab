import LabFrame from "../_components/LabFrame";
import Regression from "./Regression";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "regression")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <Regression />
    </LabFrame>
  );
}
