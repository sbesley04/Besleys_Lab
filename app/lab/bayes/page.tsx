import LabFrame from "../_components/LabFrame";
import Bayes from "./Bayes";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "bayes")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <Bayes />
    </LabFrame>
  );
}
