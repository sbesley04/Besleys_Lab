import LabFrame from "../_components/LabFrame";
import MarkovBlog from "./MarkovBlog";
import { demos } from "../registry";
import { getCorpus } from "@/lib/corpus";

const meta = demos.find((d) => d.slug === "markov-blog")!;

export const metadata = { title: meta.title, description: meta.blurb };

// Rendered per visit so it always has the latest posts. The reading itself is
// cached until a post changes (lib/corpus.ts).
export const dynamic = "force-dynamic";

export default async function Page() {
  const sources = await getCorpus();
  return (
    <LabFrame slug={meta.slug} title={meta.title} takeaway={meta.takeaway}>
      <MarkovBlog sources={sources} firstSeed={Date.now() % 1_000_000} />
    </LabFrame>
  );
}
