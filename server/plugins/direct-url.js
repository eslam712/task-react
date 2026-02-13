export function detectSource(url) {
  return {
    source: "direct-url",
    url,
    allowed: /^https?:\/\//i.test(url),
    reason: "Only direct public HTTP(S) URLs are supported in this build.",
  };
}

export function inferTitle(url) {
  try {
    const parsed = new URL(url);
    const pathname = parsed.pathname.split("/").filter(Boolean);
    return decodeURIComponent(pathname[pathname.length - 1] || "downloaded-media");
  } catch {
    return "downloaded-media";
  }
}
