/** Public URL of a stored image (served by app/media/[...key]/route.ts from R2, or the local folder in development). */
export function mediaUrl(key: string | null | undefined) {
  return key ? `/media/${key.split("/").map(encodeURIComponent).join("/")}` : null;
}
export const logoUrl = mediaUrl;
