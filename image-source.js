const initialHosts = new Set(["googleusercontent.com", "storage.googleapis.com", "media.ganknow.com"]);
const redirectHosts = new Set(["gank-media.4fe7e65332b469840c48e2135068cf78.r2.cloudflarestorage.com"]);

export function isAllowedImageUrl(url, redirected = false) {
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const hostname = url.hostname.toLowerCase();
  const hosts = redirected ? redirectHosts : initialHosts;
  return [...hosts].some((host) => hostname === host || (!redirected && hostname.endsWith(`.${host}`)));
}

export async function fetchImageResponse(imageUrl, fetchImpl = fetch) {
  let url = imageUrl;
  for (let redirectCount = 0; redirectCount <= 2; redirectCount += 1) {
    const response = await fetchImpl(url, { redirect: "manual", signal: AbortSignal.timeout(20000) });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location || redirectCount === 2) throw new Error("Image source redirected too many times.");
    url = new URL(location, url);
    if (!isAllowedImageUrl(url, true)) throw new Error("Image source redirected to an unsupported host.");
  }
}
