const MAX_URL_LENGTH = 2_048;
const LOCAL_ORIGIN = "https://besleys-lab.invalid";

/** Uploads are written to public/uploads, which only the dev server reads while
 *  it runs. A production build serves the files it was built with, and Vercel's
 *  disk is read-only, so there the forms ask for a path or an address. */
export const CAN_UPLOAD = process.env.NODE_ENV !== "production";

export function isExternalImage(value: unknown): value is string {
  return typeof value === "string" && /^https?:\/\//i.test(value);
}

export function isSafeImageSource(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const source = value.trim();
  if (!source || source.length > MAX_URL_LENGTH || /[\u0000-\u001f\u007f\\]/.test(source)) return false;

  try {
    const url = new URL(source, LOCAL_ORIGIN);
    if (source.startsWith("/")) return url.origin === LOCAL_ORIGIN && !source.startsWith("//");
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const source = value.trim();
  if (!source || source.length > MAX_URL_LENGTH || /[\u0000-\u001f\u007f]/.test(source)) return false;
  try {
    const url = new URL(source);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
