export const importTemplate = "name,slug,status,category,subcategory,smallPrice,mediumPrice,largePrice,description,material,isFeatured,isTrending\r\n";

// Match the admin importer's handling of quoted commas, embedded lines and escaped quotes.
function parseRows(csv: string, delimiter = ",") {
  const rows: string[][] = [];
  let row: string[] = [], value = "", quoted = false;
  const input = csv.replace(/^\uFEFF/, "") + "\n";
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"') {
      if (quoted && input[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && [delimiter, "\r", "\n"].includes(c)) {
      row.push(value.trim());
      value = "";
      if (c !== delimiter) {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else value += c;
  }
  if (quoted) throw new Error("Close the unfinished quoted field.");
  return rows;
}

export function decodeCatalogFile(bytes: ArrayBuffer) {
  const [a, b] = new Uint8Array(bytes);
  if (a === 255 && b === 254) return new TextDecoder("utf-16le").decode(bytes);
  if (a === 254 && b === 255) return new TextDecoder("utf-16be").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return new TextDecoder("windows-1252").decode(bytes); }
}

// The API expects comma-separated fields. Detect the format from the header
// only, so punctuation inside descriptions never determines the delimiter.
function catalogDelimiter(csv: string) {
  const header = csv.trimStart().split(/[\r\n]/, 1)[0];
  for (const delimiter of [",", "\t", ";"]) {
    const columns = parseRows(header, delimiter)[0]?.map(h => h.toLowerCase());
    if (columns?.includes("name") && columns.includes("slug")) return delimiter;
  }
  return ",";
}

export function reviewCsv(csv: string, existing: Map<string, string>, restore: boolean) {
  const errors: string[] = [];
  const warnings: string[] = [];
  let parsed: string[][] = [];
  let normalizedCsv = csv;
  try {
    const delimiter = catalogDelimiter(csv);
    parsed = parseRows(csv, delimiter);
    if (delimiter !== ",") {
      normalizedCsv = parsed.map(row =>
        row.map(value => '"' + value.replaceAll('"', '""') + '"').join(",")
      ).join("\r\n");
    }
  }
  catch { errors.push("Close the unfinished quoted field."); }
  const [first = [], ...data] = parsed;
  const headers = first.map(h => h.toLowerCase().replace(/[\s_-]+/g, ""));
  if (!headers.includes("name") || !headers.includes("slug")) errors.push("Include both name and slug in the first row.");
  if (!data.length) errors.push("Add at least one product below the header.");
  if (new Set(headers.filter(Boolean)).size !== headers.filter(Boolean).length) errors.push("Remove duplicate column names.");
  const seen = new Set<string>();
  let fallback = 0, zero = 0, publish = 0;
  const rows = data.map((values, i) => {
    const field = (key: string) => values[headers.indexOf(key)] ?? "";
    const name = field("name"), slug = field("slug").toLowerCase();
    const current = existing.get(slug);
    const status = field("status").toUpperCase() || (restore && current === "ARCHIVED" ? "DRAFT" : current || "ACTIVE");
    const issue = (reason: string) => errors.push("Row " + (i + 2) + " · " + reason);
    if (values.length > headers.length) issue("More values than headers. Quote fields containing commas.");
    if (!name) issue("Missing product name.");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) issue("Use letters, numbers and single hyphens in the slug.");
    else if (seen.has(slug)) issue("Duplicate slug " + slug);
    seen.add(slug);
    if (!["ACTIVE", "DRAFT", "ARCHIVED"].includes(status)) issue("Invalid status.");
    if (status === "ACTIVE" && current !== "ACTIVE") publish++;
    const prices = ["smallprice", "mediumprice", "largeprice"].map(field);
    if (field("price") && prices.some(p => !p)) fallback++;
    for (const raw of [field("price"), ...prices].filter(Boolean)) {
      const amount = raw.replace(/[₹,$\s]/g, "");
      if (!amount || !Number.isFinite(Number(amount)) || Number(amount) < 0 || Number(amount) > 21474836) {
        issue("Invalid price " + raw);
      } else if (Number(amount) === 0) zero++;
    }
    return { name, slug, status, current, prices, price: field("price") };
  });
  if (publish) warnings.push(publish + " products will become active. New products default to ACTIVE when status is blank.");
  if (fallback) warnings.push("In " + fallback + " rows, price fills every blank size price and can overwrite existing prices. Use the template for separate sizes.");
  if (zero) warnings.push(zero + " zero price values found. A zero can replace a saved price. Leave the field blank to skip it when no base price is given.");
  return { normalizedCsv, rows, errors, warnings, updates: rows.filter(r => r.current).length };
}
