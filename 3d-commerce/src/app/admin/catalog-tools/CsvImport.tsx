import { useMemo, useRef, useState } from "react";
import { IconDownload, IconFileSpreadsheet, IconUpload, IconX } from "@tabler/icons-react";
import { decodeCatalogFile, importTemplate, reviewCsv } from "@/lib/catalog-import";
import { AdminButton, AdminCard, AdminTable, AdminTableHeader } from "@/components/admin/AdminKit";
import { downloadCsv, type ImportResult } from "./helpers";

export function Messages({ items, title }: { items: string[]; title: string }) {
  if (!items.length) return null;
  return (
    <details open className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-warning">{title} ({items.length})</summary>
      <ul className="mt-2 max-h-44 list-disc space-y-1 overflow-auto pl-5">
        {items.map((item, i) => <li className="break-words" key={i}>{item}</li>)}
      </ul>
    </details>
  );
}

export function CsvImport({ existing, disabled, onSuccess, busy, setBusy }: {
  busy: boolean; setBusy: (value: boolean) => void;
  existing: Map<string, string>; disabled: boolean; onSuccess: (result: ImportResult) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [filename, setFilename] = useState("");
  const [restore, setRestore] = useState(false);
  const [reviewed, setReviewed] = useState<Map<string, string>>();
  const confirmed = reviewed === existing;

  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const preview = useMemo(() => reviewCsv(text, existing, restore), [text, existing, restore]);

  function change(value: string, name = "") {
    setText(value);
    setFilename(name);
    setReviewed(undefined);
    setError("");
  }

  async function read(file?: File) {
    if (!file || busy) return;
    change("");
    if (!/\.(csv|tsv)$/i.test(file.name)) return setError("Choose a .csv or .tsv file. In Excel, save as CSV UTF-8 first.");
    setBusy(true);
    try {
      const csv = decodeCatalogFile(await file.arrayBuffer());
      if (!csv.trim()) setError("The file is empty.");
      else change(csv, file.name);
    } catch { setError("Could not read this file. Please try again."); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (busy || disabled || !confirmed || preview.errors.length) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/products/import-csv", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: preview.normalizedCsv, restoreArchived: restore }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || "Import failed.");
      if (!Array.isArray(result.products)) throw new Error("Check the catalog before retrying. The import result was incomplete.");
      onSuccess(result);
      if (!result.errors?.length) { change(""); setRestore(false); }
      setReviewed(undefined);
    } catch (e) { setError(e instanceof Error ? e.message : "Check the catalog before retrying."); }
    finally { setBusy(false); }
  }

  return (
    <AdminCard>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-semibold">Import products</h2>
            <p className="mt-1 text-sm text-muted">Match existing products by slug. Use a new slug to create a product.</p>
          </div>
          <AdminButton onClick={() => downloadCsv(importTemplate, "product-template.csv")}><IconDownload size={16}/> Download template</AdminButton>
        </div>
        <div className="grid gap-5 desk:grid-cols-[1.6fr_1fr]">
          <div className="min-w-0 space-y-3">
            <input hidden ref={input} type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={e => { void read(e.target.files?.[0]); e.target.value = ""; }} />
            <button type="button" onClick={() => input.current?.click()}
              onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); void read(e.dataTransfer.files[0]); }}
              className={"flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 p-5 text-center hover:bg-primary/10 " + (drag ? "bg-primary/15" : "bg-primary/5")}>
              <IconFileSpreadsheet size={32} className="text-primary"/>
              <span className="max-w-full break-all font-semibold">{filename || "Drop a CSV or TSV here"}</span>
              <span className="text-sm text-primary underline underline-offset-4">{filename ? "Choose another file" : "Browse files"}</span>
            </button>
            <details>
              <summary className="cursor-pointer text-sm font-medium text-primary">Paste or edit CSV text</summary>
              <textarea className="mt-2 min-h-36 w-full rounded-xl border border-border bg-background p-3 font-mono text-xs" aria-label="CSV text" value={text} placeholder="name,slug,status,smallPrice,mediumPrice,largePrice" onChange={e => change(e.target.value)} />
            </details>
          </div>
          <div className="space-y-3 rounded-2xl bg-surface-elevated p-5 text-sm leading-6 text-muted">
            <h3 className="font-semibold text-foreground">Before you import</h3>
            <p>Include <b>name</b> and <b>slug</b>. Use <b>DRAFT</b> for new products you want to review before publishing.</p>
            <p>Enter INR before GST. For sized products, use smallPrice, mediumPrice and largePrice. A single price fills unspecified sizes.</p>
            <p>Fixed-size prices use material and weight. New category names may create categories.</p>
          </div>
        </div>
        {text.trim() && <>
          <div className="flex items-center justify-between border-t border-border pt-5">
            <div><h3 className="font-semibold">Preview · {preview.rows.length} rows</h3>
              <p className="text-sm text-muted">{preview.rows.length - preview.updates} new · {preview.updates} matching slugs</p>
            </div>
            <AdminButton onClick={() => change("")}><IconX size={15}/> Clear</AdminButton>
          </div>
          {preview.normalizedCsv !== text && <p className="text-sm text-muted">Converted spreadsheet columns to comma-separated CSV for import.</p>}
          <Messages title="Fix before importing" items={preview.errors}/>
          <Messages title="Review changes" items={preview.warnings}/>
          {!!preview.rows.length && <div className="max-h-72 overflow-auto">
            <AdminTable>
              <AdminTableHeader>{["Product", "Action", "Status", "Price", "Small", "Medium", "Large"].map(h => <th className="p-3" key={h}>{h}</th>)}</AdminTableHeader>
              <tbody>{preview.rows.map((row, i) => <tr key={i} className="border-b border-border">
                <td className="p-3 font-medium">{row.name}<div className="text-muted">{row.slug}</div></td>
                <td className="p-3">{row.current ? "Update" : "Create"}</td><td className="p-3">{row.status}</td>
                {[row.price, ...row.prices].map((value, j) => <td key={j} className="p-3">{value || "—"}</td>)}
              </tr>)}</tbody>
            </AdminTable>
          </div>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={restore} onChange={e => { setRestore(e.target.checked); setReviewed(undefined); }}/>Restore archived matches as drafts when status is blank</label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-primary" disabled={!!preview.errors.length} checked={confirmed} onChange={e => setReviewed(e.target.checked ? existing : undefined)}/>I reviewed the changes to prices and publication status.</label>
          <AdminButton variant="primary" disabled={disabled || busy || !confirmed || !!preview.errors.length} onClick={submit}>
            <IconUpload size={16}/>{busy ? "Importing…" : "Import " + preview.rows.length + " rows"}
          </AdminButton>
        </>}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
      </fieldset>
    </AdminCard>
  );
}
