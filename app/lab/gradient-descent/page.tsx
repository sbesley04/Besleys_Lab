import LabFrame from "../_components/LabFrame";
import GradientDescent from "./GradientDescent";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "gradient-descent")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <GradientDescent />
    </LabFrame>
  );
}
