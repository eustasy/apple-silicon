// Dates for "last updated" notes, the sitemap and JSON-LD.
//
// dataUpdated is the date of the last commit touching src/_data — the chip
// and device data every reference page is built from. A shallow clone may not
// reach that commit, so fall back to the HEAD commit's date, and to nothing
// rather than claiming the build date as an update.
import { execSync } from "child_process";

function gitDate(args) {
  try {
    return execSync(`git log -1 --format=%cs ${args}`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

export default function () {
  return {
    dataUpdated: gitDate("-- src/_data") || gitDate("") || null,
  };
}
