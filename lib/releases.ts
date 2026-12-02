export type Release = {
  tag_name: string;
  body?: string;
  html_url: string;
  assets: { name: string; browser_download_url: string }[];
};
const endpoint =
  "https://api.github.com/repos/Zmeypp/LifeboardMobile/releases/latest";
export function newerVersion(a: string, b: string) {
  const parts = (x: string) =>
    x
      .replace(/^v/, "")
      .split(".")
      .map((n) => Number(n));
  const x = parts(a),
    y = parts(b);
  if (
    x.some((n) => !Number.isInteger(n)) ||
    y.some((n) => !Number.isInteger(n))
  )
    return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}
export async function latestRelease(): Promise<Release | null> {
  const c = new AbortController();
  const timeout = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(endpoint, {
      signal: c.signal,
      headers: { Accept: "application/vnd.github+json" },
    });
    if (r.status === 404) return null;
    if (!r.ok) throw Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timeout);
  }
}
export function releaseApk(r: Release) {
  return r.assets.find(
    (a) =>
      a.name === "LifeBoard-Mobile.apk" &&
      a.browser_download_url.startsWith(
        "https://github.com/Zmeypp/LifeboardMobile/releases/download/",
      ),
  );
}
