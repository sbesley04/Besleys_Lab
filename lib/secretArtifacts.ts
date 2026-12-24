// The terminal's hidden rewards each come with an old engraving. Keeping the
// paths here means a reward looks the same in the terminal and in the toast.
// Where each one came from is in lib/artCredits.ts.

export const SECRET_ARTIFACTS = {
  shear: { src: "/engravings/secret-shear.webp", label: "Shearing field note" },
  grub: { src: "/engravings/secret-grub.webp", label: "Glowing grub field note" },
  chemist: { src: "/engravings/secret-chemist.webp", label: "Reaction field note" },
  overfit: { src: "/engravings/secret-overfit.webp", label: "Overfit chart field note" },
  lake: { src: "/engravings/secret-lake.webp", label: "Moonlit lake field note" },
  jeb: { src: "/engravings/secret-jeb.webp", label: "Rainbow tag field note" },
} as const;

export type SecretArtifactKey = keyof typeof SECRET_ARTIFACTS;

const BY_ACHIEVEMENT: Record<string, SecretArtifactKey | undefined> = {
  "egg-shear": "shear",
  "egg-grubsong": "grub",
  "egg-chemist": "chemist",
  "egg-overfit": "overfit",
  "egg-rusty": "lake",
  "egg-jeb": "jeb",
};

export function secretArtifactForAchievement(key: string) {
  const artifact = BY_ACHIEVEMENT[key];
  return artifact ? SECRET_ARTIFACTS[artifact] : undefined;
}
