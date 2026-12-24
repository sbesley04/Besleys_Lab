// Which blog a post belongs to. The site has two: the main one, and the back
// room, which only exists on the Grid (see app/backroom). Both live in the Post
// table and are written from the same admin form.

export const POST_CHANNELS = ["main", "backroom"] as const;
export type PostChannel = (typeof POST_CHANNELS)[number];

export function isPostChannel(value: unknown): value is PostChannel {
  return (POST_CHANNELS as readonly unknown[]).includes(value);
}

// Every public query of the main blog uses this. A bare { published: true }
// would leak back-room posts onto the paper site.
export const PUBLIC_POSTS = { published: true, channel: "main" } as const;
export const BACKROOM_POSTS = { published: true, channel: "backroom" } as const;
