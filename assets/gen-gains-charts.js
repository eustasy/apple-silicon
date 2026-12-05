/* Generational Gains – draws the charts for one series page.
   The data is src/_data/genGains.yml, embedded in the page as JSON by
   gen-gains-section.njk, which also renders it as a table for readers
   (and crawlers) without JavaScript. */

(function () {
  "use strict";

  var el = document.getElementById("gen-gains-data");
  if (!el) return;
  var series = JSON.parse(el.textContent);
  var color = genGains[series.color] || genGains.blue;

  series.charts.forEach(function (c) {
    var opts = { title: c.title, subtitle: c.subtitle, color: color };
    if (c.unit) opts.unit = c.unit;
    genGains.createChart(
      c.id,
      { labels: series.labels, values: c.values },
      opts,
    );
  });
})();
