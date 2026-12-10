import { GRID_LOGS_PATH } from "@/lib/postSpace";
import PostView, { postMetadata } from "@/app/blog/_components/PostView";

// A hidden Grid log. Same renderer as the public blog; this route only serves
// posts whose space is "grid", and postMetadata marks them noindex.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return postMetadata("grid", slug);
}

export default async function GridLogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <PostView
      space="grid"
      slug={slug}
      back={{ href: GRID_LOGS_PATH, label: "Logs", crossTitle: "Back to all logs" }}
      moreLabel="More logs"
    />
  );
}
