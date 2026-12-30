import LabFrame from "../_components/LabFrame";
import QLearning from "./QLearning";
import { demoPage, demos } from "../registry";

const meta = demos.find((d) => d.slug === "q-learning")!;

export const metadata = demoPage(meta.slug);

export default function Page() {
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <QLearning />
    </LabFrame>
  );
}
