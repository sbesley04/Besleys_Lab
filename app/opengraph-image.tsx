import { SHARE_SIZE, drawShareImage } from "@/lib/shareImage";

// The share card for any page without one of its own (lib/share.ts).
export const alt = "Besley's Lab — data science, full-stack, and fun experiments";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return drawShareImage({
    kicker: "Samuel Besley",
    title: "Besley’s Lab",
    line: "Data science & machine learning projects, interactive ML demos, and a small arcade.",
    left: "Projects · Lab · Blog · Games · Library",
    right: "Data scientist & full-stack developer",
  });
}
