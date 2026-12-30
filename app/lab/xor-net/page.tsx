import LabFrame from "../_components/LabFrame";
import XorNet from "./XorNet";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "xor-net")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <XorNet />
    </LabFrame>
  );
}
