import { terminalHref } from "@/app/terminal/engine";
import PostView, { postMetadata } from "../_components/PostView";

// A public blog post. The rendering lives in PostView, shared with the hidden
// Grid logs; this route only serves posts whose space is "paper".
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return postMetadata("paper", slug);
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <PostView
      space="paper"
      slug={slug}
      back={{ href: terminalHref("blog"), label: "Blog", crossTitle: "Back to all posts" }}
      moreLabel="Explore more posts"
    />
  );
}
