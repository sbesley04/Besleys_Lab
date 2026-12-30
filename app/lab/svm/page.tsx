import LabFrame from "../_components/LabFrame";
import SVM from "./SVM";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "svm")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <SVM />
    </LabFrame>
  );
}
