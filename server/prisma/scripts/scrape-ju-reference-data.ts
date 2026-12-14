/**
 * ONE-TIME scraper for JU halls/departments. Run manually:
 *   npm run scrape:reference-data --workspace server            # live fetch, overwrites seed-data/*.json
 *   npm run scrape:reference-data --workspace server -- --dry-run  # no network, just validates existing files
 *
 * Never imported by the running app. Re-run only if juniv.edu's halls/departments change.
 *
 * Source of truth for hall names/slugs: the "Accommodations" menu on https://www.juniv.edu homepage.
 *
 * Gender is NOT reliably machine-parseable from the live site: only 3 of 21 hall pages state it
 * directly, and the secondary page https://www.juniv.edu/facility/134 ("Student's Accomodation")
 * covers just 13 of 21 halls under an older name set. The mapping below was hand-verified on
 * 2026-12-14 by cross-referencing the live juniv.edu hall list against the English Wikipedia
 * "Jahangirnagar University" article body (Student life > Halls/dorms section), which independently
 * lists the identical 21 hall names split 11 male / 10 female and agrees with every site-confirmed
 * gender (Nawab Faizunnesa Hall, Begum Sufia Kamal Hall, Nawab Salimullah Hall). If the live hall
 * count or name set changes, this script prints a warning instead of guessing — re-verify genders
 * by hand before trusting the output.
 */
import { writeFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as cheerio from "cheerio";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SEED_DIR = join(__dirname, "..", "seed-data");
const HALLS_PATH = join(SEED_DIR, "halls.json");
const DEPARTMENTS_PATH = join(SEED_DIR, "departments.json");

// Hand-verified 2026-12-14, see header comment.
const HALL_GENDER: Record<string, "male" | "female"> = {
  "Al Beruni Hall": "male",
  "A F M Kamaluddin Hall": "male",
  "Jahanara Imam Hall": "female",
  "Nawab Faizunnesa Hall": "female",
  "Pritilata Hall": "female",
  "Sher-e-Bangla A. K. Fazlul Haq Hall": "male",
  "Begum Khaleda Zia Hall": "female",
  "Maulana Bhashani Hall": "male",
  "Mir Mosharraf Hossain Hall": "male",
  "Shaheed Salam-Barkat Hall": "male",
  "Shaheed Rafiq-Jabbar Hall": "male",
  "July 24 Jagoroni Hall": "female",
  "Shaheed Felani Khatun Hall": "female",
  "Bishwakabi Rabindranath Tagore Hall": "male",
  "Begum Sufia Kamal Hall": "female",
  "Rokeya Hall": "female",
  "Fazilatunnesa Hall": "female",
  "Bir Protik Taramon Bibi Hall": "female",
  "Shaheed Tajuddin Ahmad Hall": "male",
  "Nawab Salimullah Hall": "male",
  "Jatiya Kabi Kazi Nazrul Islam Hall": "male",
};

const BANGLA_NAME: Record<string, string> = {
  "Begum Sufia Kamal Hall": "বেগম সুফিয়া কামাল হল",
};

async function fetchHalls() {
  const res = await fetch("https://www.juniv.edu/");
  const html = await res.text();
  const $ = cheerio.load(html);

  const names = new Set<string>();
  $("a[href*='/hall/']").each((_, el) => {
    const text = $(el).text().trim();
    if (text) names.add(text);
  });

  if (names.size !== Object.keys(HALL_GENDER).length) {
    console.warn(
      `WARNING: live site shows ${names.size} halls, but the hand-verified gender map has ${Object.keys(HALL_GENDER).length}. ` +
        `Re-verify gender assignments by hand (see header comment) before trusting the output — not auto-updating halls.json.`
    );
    return null;
  }

  const items = [...names].map((nameEn) => ({
    nameEn,
    nameBn: BANGLA_NAME[nameEn] ?? null,
    gender: HALL_GENDER[nameEn] ?? null,
  }));

  if (items.some((i) => i.gender === null)) {
    console.warn("WARNING: a hall name on the live site doesn't match the hand-verified gender map. Not auto-updating halls.json.");
    return null;
  }

  return items;
}

async function fetchDepartments() {
  const res = await fetch("https://www.juniv.edu/");
  const html = await res.text();
  const $ = cheerio.load(html);

  const names = new Set<string>();
  $("a[href*='/department/']").each((_, el) => {
    const text = $(el).text().trim();
    if (text) names.add(text);
  });
  $("a[href*='/institute/']").each((_, el) => {
    const text = $(el).text().trim();
    if (text) names.add(text);
  });
  // IBA is hosted off-domain (iba-ju.edu.bd); keep it manually if missing from the parsed set.
  if (![...names].some((n) => /Business Administration/i.test(n))) {
    names.add("Institute of Business Administration");
  }

  return [...names].map((nameEn) => ({ nameEn, nameBn: null }));
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  if (dryRun) {
    const halls = JSON.parse(readFileSync(HALLS_PATH, "utf-8"));
    const departments = JSON.parse(readFileSync(DEPARTMENTS_PATH, "utf-8"));
    console.log(`[dry-run] halls.json: ${halls.items.length} halls (source: ${halls.sourceUrl})`);
    console.log(`[dry-run] departments.json: ${departments.items.length} departments/institutes (source: ${departments.sourceUrl})`);
    return;
  }

  console.log("Fetching live hall list from juniv.edu...");
  const hallItems = await fetchHalls();
  if (hallItems) {
    writeFileSync(
      HALLS_PATH,
      JSON.stringify(
        {
          sourceUrl:
            "https://www.juniv.edu (Accommodations menu, hall pages, https://www.juniv.edu/facility/134) cross-validated against https://en.wikipedia.org/wiki/Jahangirnagar_University (Student life > Halls/dorms section)",
          fetchedAt: new Date().toISOString(),
          items: hallItems,
        },
        null,
        2
      )
    );
    console.log(`Wrote ${hallItems.length} halls to ${HALLS_PATH}`);
  }

  console.log("Fetching live department/institute list from juniv.edu...");
  const deptItems = await fetchDepartments();
  writeFileSync(
    DEPARTMENTS_PATH,
    JSON.stringify(
      {
        sourceUrl: "https://www.juniv.edu (homepage FACULTIES & DEPARTMENTS and INSTITUTES sections)",
        fetchedAt: new Date().toISOString(),
        items: deptItems,
      },
      null,
      2
    )
  );
  console.log(`Wrote ${deptItems.length} departments/institutes to ${DEPARTMENTS_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
