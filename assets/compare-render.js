// Chip text and comparison-table rendering, shared by three callers so they
// can't drift apart:
//   - assets/compare.js, in the browser, on /compare/custom/
//   - worker/index.js, which renders the same table into the HTML of a shared
//     /compare/custom/?chips=… link, for crawlers and chat tools that don't
//     run JavaScript
//   - .eleventy.js, for the summary sentences on chip, device and
//     head-to-head pages

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatValue(v) {
  if (v === true) return "✓";
  if (v === false) return "✗";
  if (Array.isArray(v)) return v.join(", ");
  if (v === undefined || v === null) return "";
  return String(v);
}

// "M5 Pro 15c/16c" — the short label used in pills and page titles.
export function chipLabel(chip) {
  return chip.name + " " + chip.cpu + "c/" + chip.gpu + "c";
}

// /api/chips.json carries groupedSpecs only; flatten back to { key: value }.
export function specsFromGrouped(groupedSpecs) {
  const specs = {};
  (groupedSpecs || []).forEach((group) => {
    group.fields.forEach((field) => {
      if (field.value !== null && field.value !== undefined) {
        specs[field.key] = field.value;
      }
    });
  });
  return specs;
}

// Comparison table for chips shaped like /api/chips.json entries.
export function renderCompareTable(chips) {
  if (chips.length === 0) {
    return '<p class="compare-empty">Select chips above to compare them side by side.</p>';
  }

  const hasValue = (c, gi, fi) => {
    const g = c.groupedSpecs[gi];
    const f = g && g.fields[fi];
    return !!f && f.value !== null && f.value !== undefined;
  };

  let html = '<div class="compare-table-wrapper"><table class="compare-table">';
  html += "<thead><tr><th>Spec</th>";
  chips.forEach((c) => {
    html +=
      "<th>" +
      escapeHtml(c.name) +
      '<br><span class="th-variant">' +
      c.cpu +
      "c&nbsp;CPU / " +
      c.gpu +
      "c&nbsp;GPU</span></th>";
  });
  html += "</tr></thead><tbody>";

  chips[0].groupedSpecs.forEach((group, gi) => {
    const groupHasData = group.fields.some((_, fi) =>
      chips.some((c) => hasValue(c, gi, fi)),
    );
    if (!groupHasData) return;

    html +=
      '<tr class="group-header"><td colspan="' +
      (chips.length + 1) +
      '"><strong>' +
      escapeHtml(group.name) +
      "</strong></td></tr>";
    group.fields.forEach((field, fi) => {
      if (!chips.some((c) => hasValue(c, gi, fi))) return;
      html += "<tr><td>" + escapeHtml(field.label) + "</td>";
      chips.forEach((c) => {
        html +=
          "<td>" +
          (hasValue(c, gi, fi)
            ? escapeHtml(formatValue(c.groupedSpecs[gi].fields[fi].value))
            : "–") +
          "</td>";
      });
      html += "</tr>";
    });
  });

  html += "</tbody></table></div>";
  return html;
}

// ===== Summary sentences =====
//
// Answer-first prose built from the same data as the tables, so a page opens
// with a sentence that can be quoted on its own. Values may be plain numbers
// or the "min – max" range strings that merged tier specs carry.

const RANGE = /^(\d+(?:\.\d+)?) – (\d+(?:\.\d+)?)$/;

// "a 12-core", "an 18-core", "an 8-core", "a 15- to 18-core"
function article(text) {
  return /^(8|11|18)(\D|$)/.test(String(text)) ? "an" : "a";
}

function count(v, noun) {
  const m = String(v).match(RANGE);
  const text = m ? `${m[1]}- to ${m[2]}-${noun}` : `${v}-${noun}`;
  return `${article(text)} ${text}`;
}

function amount(v) {
  const m = String(v).match(RANGE);
  return m ? `${m[1]}–${m[2]}` : String(v);
}

export function joinList(items, conjunction = "and") {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function chipSummary(name, specs) {
  const s = specs || {};
  const sentences = [];

  const compute = [];
  if (s.cpu_cores) {
    const parts = [];
    if (s.super_cores) parts.push(`${amount(s.super_cores)} super`);
    if (s.performance_cores)
      parts.push(`${amount(s.performance_cores)} performance`);
    if (s.efficiency_cores)
      parts.push(`${amount(s.efficiency_cores)} efficiency`);
    compute.push(
      count(s.cpu_cores, "core CPU") +
        (parts.length > 1 ? ` (${joinList(parts)} cores)` : ""),
    );
  }
  if (s.gpu_cores) {
    compute.push(
      count(s.gpu_cores, "core GPU") +
        (s.gpu_rt === true ? " with hardware ray tracing" : ""),
    );
  }
  if (compute.length) {
    sentences.push(`The ${name} has ${joinList(compute)}.`);
  }

  const memory = [];
  if (s.npu_cores) {
    memory.push(
      count(s.npu_cores, "core Neural Engine") +
        (s.npu_tops ? ` rated at ${amount(s.npu_tops)} TOPS` : ""),
    );
  }
  if (s.memory_bandwidth_gb_s) {
    memory.push(`${amount(s.memory_bandwidth_gb_s)} GB/s of memory bandwidth`);
  }
  if (Array.isArray(s.memory_options) && s.memory_options.length) {
    // "LPDDR5X-9600" → "LPDDR5X"; a merged "A / B" keeps each distinct type.
    const types = s.memory_type
      ? [
          ...new Set(
            String(s.memory_type)
              .split(" / ")
              .map((t) => t.split("-")[0]),
          ),
        ]
      : [];
    const type = types.length ? ` of ${joinList(types, "or")}` : "";
    const sizes =
      s.memory_options.length === 1
        ? `${s.memory_options[0]} GB`
        : `${joinList(s.memory_options.map(String), "or")} GB`;
    memory.push(`${sizes}${type} unified memory`);
  }
  if (memory.length) {
    sentences.push(`It has ${joinList(memory)}.`);
  }

  // A merged tier whose variants differ here carries "a / b" — skip it.
  const process =
    s.process_nm && !String(s.process_nm).includes("/")
      ? `built on a ${amount(s.process_nm)} nm process`
      : null;
  const date = String(s.release_date || "").match(
    /^(\d{4})-(\d{2})(?:-\d{2})?$/,
  );
  const released = date
    ? `released in ${MONTHS[Number(date[2]) - 1]} ${date[1]}`
    : null;
  if (process && released) {
    sentences.push(`It is ${process} and was ${released}.`);
  } else if (process) {
    sentences.push(`It is ${process}.`);
  } else if (released) {
    sentences.push(`It was ${released}.`);
  }

  return sentences.join(" ");
}

// Rows for a "key differences" list between two chips: numeric fields where
// the values differ, with the change as a percentage when both are plain
// numbers. `fields` is [{ key, label, unit }].
export function chipDifferences(a, b, fields) {
  const rows = [];
  fields.forEach(({ key, label, unit }) => {
    const va = a.specs?.[key];
    const vb = b.specs?.[key];
    if (va === undefined || va === null || vb === undefined || vb === null) {
      return;
    }
    const show = (v) =>
      (Array.isArray(v) ? `${v[v.length - 1]}` : amount(v)) +
      (unit ? ` ${unit}` : "");
    if (JSON.stringify(va) === JSON.stringify(vb)) return;
    let change = null;
    const na = Array.isArray(va) ? va[va.length - 1] : va;
    const nb = Array.isArray(vb) ? vb[vb.length - 1] : vb;
    if (typeof na === "number" && typeof nb === "number" && na > 0) {
      const pct = Math.round(((nb - na) / na) * 100);
      if (pct !== 0) change = (pct > 0 ? "+" : "") + pct + "%";
    }
    rows.push({ label, a: show(va), b: show(vb), change });
  });
  return rows;
}
