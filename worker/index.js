// Everything is served from static assets except a shared custom comparison
// (/compare/custom/?chips=…). That page builds its table in the browser, so
// a crawler or chat tool that doesn't run JavaScript would see an empty
// page. Here the same table is rendered into the HTML before it's sent, with
// a title, summary and canonical URL naming the chips being compared.
//
// wrangler.jsonc routes only /compare/custom/ through this Worker
// (run_worker_first); every other path never reaches it.

import {
  chipLabel,
  chipSummary,
  escapeHtml,
  renderCompareTable,
  specsFromGrouped,
} from "../assets/compare-render.js";

// Enough for any sensible comparison; also bounds the work per request.
const MAX_CHIPS = 8;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const requested = (url.searchParams.get("chips") || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    const page = await env.ASSETS.fetch(request);
    if (!requested.length || !page.ok) return page;

    const data = await env.ASSETS.fetch(new URL("/api/chips.json", url));
    if (!data.ok) return page;
    const allChips = await data.json();

    const chips = [];
    for (const id of requested) {
      const chip = allChips.find((c) => c.id === id);
      if (chip && !chips.includes(chip)) chips.push(chip);
      if (chips.length === MAX_CHIPS) break;
    }
    if (!chips.length) return page;

    const names = chips.map(chipLabel).join(" vs ");
    const description = `${names}: full Apple Silicon specifications compared side by side.`;
    const canonical = `${url.origin}${url.pathname}?chips=${chips.map((c) => c.id).join(",")}`;
    const summary = chips
      .map((c) => {
        const text = chipSummary(c.name, specsFromGrouped(c.groupedSpecs));
        return text ? `<p>${escapeHtml(text)}</p>` : "";
      })
      .join("");

    const setContent = (value) => ({
      element(el) {
        el.setAttribute("content", value);
      },
    });

    const rewritten = new HTMLRewriter()
      .on("title", {
        element(el) {
          el.setInnerContent(`${names} · Apple Silicon Specs`);
        },
      })
      .on('meta[name="description"]', setContent(description))
      .on('meta[property="og:title"]', setContent(names))
      .on('meta[property="og:description"]', setContent(description))
      .on('meta[property="og:url"]', setContent(canonical))
      .on('meta[name="twitter:title"]', setContent(names))
      .on('meta[name="twitter:description"]', setContent(description))
      .on('link[rel="canonical"]', {
        element(el) {
          el.setAttribute("href", canonical);
        },
      })
      .on("main h1", {
        element(el) {
          el.setInnerContent(names);
        },
      })
      .on("#compare-summary", {
        element(el) {
          el.setInnerContent(summary, { html: true });
        },
      })
      .on("#compare-output", {
        element(el) {
          el.setInnerContent(renderCompareTable(chips), { html: true });
        },
      })
      .transform(page);

    // The body no longer matches the asset's validators.
    const headers = new Headers(rewritten.headers);
    headers.delete("etag");
    headers.delete("content-length");
    return new Response(rewritten.body, { status: page.status, headers });
  },
};
