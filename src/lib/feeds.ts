const origin = "https://nexora-tech-ebon.vercel.app";
function xml(value: string) { return value.replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char]!); }
export function rssFeed(input: { title: string; description: string; path: string; items: { title: string; description: string; path: string; publishedAt: string }[] }) {
  const items = input.items.map((item) => `<item><title>${xml(item.title)}</title><link>${origin}${xml(item.path)}</link><guid isPermaLink="true">${origin}${xml(item.path)}</guid><description>${xml(item.description)}</description><pubDate>${new Date(item.publishedAt).toUTCString()}</pubDate></item>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${xml(input.title)}</title><link>${origin}${input.path}</link><description>${xml(input.description)}</description><language>en</language>${items}</channel></rss>`;
}
export const rssHeaders = { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=3600", "X-Content-Type-Options": "nosniff" };
