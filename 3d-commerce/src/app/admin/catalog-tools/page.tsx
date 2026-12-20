"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  IconCheck, IconChevronLeft, IconChevronRight, IconCopy,
  IconDownload, IconFileSpreadsheet, IconRefresh, IconSearch, IconUpload,
} from "@tabler/icons-react";
import { AdminButton, AdminCard } from "@/components/admin/AdminKit";
import { mapCatalogProduct, type CatalogProduct } from "@/lib/catalog-api";
import { activeCatalogCsv } from "@/lib/catalog-csv";
import { CsvImport, Messages } from "./CsvImport";
import { downloadCsv, request, type ImportResult } from "./helpers";

type Product = Pick<CatalogProduct, "id" | "slug" | "name" | "category" | "status">;
type Filter = typeof initial;
const initial = { search: "", category: "", status: "ACTIVE", pricing: "", imported: false };
const pageSize = 20;
const field = "h-11 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
const actions = { ACTIVATE: "Activate", ARCHIVE: "Archive", FEATURE: "Feature", UNFEATURE: "Unfeature", TRENDING: "Mark trending", UNTRENDING: "Remove trending" };

export default function CatalogTools() {
  const [view, setView] = useState<"products" | "import">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [live, setLive] = useState<CatalogProduct[]>([]);
  const [filter, setFilter] = useState(initial);
  const [selected, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState("");
  const [page, setPage] = useState(0);
  const [importBusy, setImportBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [priceError, setPriceError] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<ImportResult>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      setPriceError("");
      const [admin, publicRows] = await Promise.allSettled([
        request("admin/catalog?includeArchived=true"), request("products"),
      ]);
      if (cancelled) return;
      const rows: Product[] = admin.status === "fulfilled" ? admin.value.products : null;
      const storefront: CatalogProduct[] = publicRows.status === "fulfilled" ? publicRows.value : null;
      if (!Array.isArray(rows)) {
        setError("Catalog unavailable. Refresh to try again.");
        setProducts([]);
        setLive([]);
      } else {
        setProducts(rows);
        const active = rows.filter(p => p.status === "ACTIVE");
        const ids = new Set(active.map(p => p.id));
        if (!Array.isArray(storefront) || storefront.length !== ids.size ||
            new Set(storefront.map(p => p.id)).size !== ids.size ||
            storefront.some(p => p.status !== "ACTIVE" || !ids.has(p.id))) {
          setPriceError("Storefront prices could not be verified. Refresh before exporting.");
          setLive([]);
        } else setLive(storefront);
      }
      setLoading(false);
    }
    void load();
    return () => { cancelled = true; };
  }, [revision]);

  const existing = useMemo(() => new Map(products.map(p => [p.slug, p.status])), [products]);
  const prices = useMemo(() => new Map(live.map(p => [p.id, mapCatalogProduct(p).price])), [live]);
  const categories = [...new Set(products.map(p => p.category?.name || ""))].filter(Boolean).sort();
  const importedIds = new Set(result?.products.map(p => p.id));
  const scoped = products.filter(p =>
    (!filter.imported || importedIds.has(p.id)) &&
    (!filter.status || (filter.status === "current" ? p.status !== "ARCHIVED" : filter.status === p.status)) &&
    (!filter.category || (filter.category === "__none" ? !p.category : filter.category === p.category?.name)) &&
    [p.name, p.slug, p.category?.name].join(" ").toLowerCase().includes(filter.search.trim().toLowerCase())
  );
  const active = scoped.filter(p => p.status === "ACTIVE");
  const priced = (p: Product) => (prices.get(p.id) ?? 0) > 0;
  const missing = active.filter(p => !priced(p)).length;
  const filtered = scoped.filter(p => !filter.pricing ||
    (prices.has(p.id) && priced(p) === (filter.pricing === "priced")));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const index = Math.min(page, pages - 1);
  const visible = filtered.slice(index * pageSize, (index + 1) * pageSize);
  const chosen = new Set(selected);
  const target = filtered.filter(p => p.status === "ACTIVE" && (!chosen.size || chosen.has(p.id)));
  const blank = target.filter(p => !priced(p)).length;
  const blocked = loading || busy || !!error;
  const canExport = !blocked && !priceError && target.length > 0;
  const allChecked = visible.length > 0 && visible.every(p => chosen.has(p.id));

  function update(changes: Partial<Filter>) {
    setFilter({ ...filter, ...changes });
    setSelected([]);
    setPage(0);
    setMessage("");
    setAction("");
  }

  function refresh() {
    setLoading(true);
    setSelected([]);
    setAction("");
    setRevision(v => v + 1);
  }

  function exportCsv(onlyMissing: boolean) {
    const items = onlyMissing ? target.filter(p => !priced(p)) : target;
    const csv = activeCatalogCsv(live, new Set(items.map(p => p.id)));
    if (!csv || !canExport) return;
    downloadCsv(csv, onlyMissing || filter.pricing === "missing" ? "missing-prices.csv" : "active-products.csv");
    setMessage("CSV prepared for " + items.length + " active products.");
  }

  async function mutate(id?: string) {
    if (blocked) return;
    if (!id && (!action || !selected.length || !window.confirm(
      actions[action as keyof typeof actions] + " " + selected.length + " selected products?"
    ))) return;
    setBusy(true);
    setMessage("");
    try {
      const data = id ? await request("admin/products/duplicate", { productId: id })
        : await request("admin/products/bulk", { ids: selected, action });
      setMessage(id ? "Draft copy created · " + data.name : data.updated + " products updated.");
      refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not update products."); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1440px] space-y-5 px-4 py-6 text-foreground sm:px-6 desk:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">Catalog operations</h1>
          <p className="mt-1 text-sm text-muted">Manage products, check prices and move data with CSV files.</p>
        </div>
        <div className="flex w-full rounded-xl border border-border bg-surface p-1 text-xs font-medium sm:w-auto sm:text-sm">
          {(["products", "import"] as const).map(tab => (
            <button disabled={busy || importBusy} key={tab} aria-pressed={view === tab} onClick={() => setView(tab)}
              className={"flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2.5 transition sm:gap-2 sm:px-3 " + (view === tab ? "bg-primary/10 text-primary" : "text-muted hover:bg-surface-elevated")}>
              {tab === "products" ? <><IconFileSpreadsheet size={18}/> Products & export</> : <><IconUpload size={18}/> Import CSV</>}
            </button>
          ))}
        </div>
      </header>

      {error && <div role="alert" className="flex flex-wrap items-center gap-4 text-sm text-error">{error}<AdminButton onClick={refresh}>Retry</AdminButton></div>}
      <div hidden={view !== "import"}>
        <CsvImport setBusy={setImportBusy} busy={importBusy} existing={existing} disabled={blocked} onSuccess={data => {
          setResult(data);
          update({ ...initial, status: "", imported: !!data.products.length });
          setView("products");
          refresh();
        }}/>
      </div>
      {view === "products" && <>
        {result && <AdminCard>
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Import results</h2>
              <AdminButton onClick={() => { setResult(undefined); update(initial); }}>Done</AdminButton>
            </div>
            <p>{result.created} created · {result.updated} updated · {result.products.filter(p => p.restored).length} restored · {result.categoriesCreated} categories created</p>
            <Messages title="Errors" items={result.errors}/>
            <Messages title="Notices" items={result.notices}/>
            {!!result.products.length && <details><summary className="cursor-pointer text-primary">Review imported rows</summary>
              <ul className="mt-2 max-h-52 overflow-auto">{result.products.map((p, i) => <li className="py-1" key={i}>{p.name} · {p.action} · {p.status}{p.restored && " · restored"}</li>)}</ul>
            </details>}
            {!!result.products.length && <AdminButton onClick={() => update(filter.imported ? initial : { ...initial, imported: true, status: "" })}>{filter.imported ? "Show full catalog" : "Show latest import"}</AdminButton>}
          </div>
        </AdminCard>}

        <section aria-label="Export active products" className="rounded-2xl border border-primary/25 bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><IconDownload size={21} className="text-primary"/>Export active products</h2>
              <p className="mt-1 text-sm text-muted">Lowest selling price in INR before GST and delivery. Missing prices stay blank.</p>
            </div>
            <AdminButton variant="primary" className="min-h-11 w-full sm:w-auto" disabled={!canExport} onClick={() => exportCsv(false)}>
              <IconDownload size={17}/>{chosen.size ? "Export selected" : "Export active CSV"} ({loading ? "…" : target.length})
            </AdminButton>
          </div>
          {priceError ? <p role="alert" className="mt-4 text-sm text-error">{priceError}</p> :
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <span>{chosen.size ? "From selection" : "Matching filters"} · <b>{loading ? "…" : target.length}</b> active</span>
                <span className="flex items-center gap-1 text-success"><IconCheck size={16}/> {loading ? "…" : target.length - blank} priced</span>
                <span className="text-warning">{loading ? "…" : blank} missing prices</span>
              </div>
              {blank > 0 && <button disabled={!canExport} className="font-medium text-primary hover:underline" onClick={() => exportCsv(true)}>Download missing prices ({blank})</button>}
            </div>}
          {chosen.size > target.length && <p className="mt-2 text-sm text-warning">{chosen.size - target.length} selected drafts or archived products excluded from CSV.</p>}
          <p className="mt-2 text-xs text-muted">Use this report for reference. To update size prices, use the template under Import CSV.</p>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{filter.imported ? "Latest import" : "Products"} <span className="text-sm font-normal text-muted">({loading ? "…" : filtered.length})</span></h2>
              <div className="flex items-center gap-3">
                <Link href="/admin/products" className="text-sm text-primary hover:underline">Edit prices</Link>
                <AdminButton disabled={busy || loading} onClick={() => { setMessage(""); setFilter({ ...filter, pricing: "" }); refresh(); }}><IconRefresh size={15}/>Refresh</AdminButton>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 desk:grid-cols-[2fr_1fr_1fr]">
              <label className="relative min-w-0 sm:col-span-2 desk:col-span-1">
                <IconSearch size={17} className="absolute left-3 top-3.5 text-muted"/>
                <input aria-label="Search products" className={field + " w-full pl-10"} placeholder="Search name, slug or category" value={filter.search} onChange={e => update({ search: e.target.value })}/>
              </label>
              <select className={field} aria-label="Category" value={filter.category} onChange={e => update({ category: e.target.value })}>
                <option value="">All categories</option><option value="__none">Uncategorized</option>
                {categories.map(c => <option key={c}>{c}</option>)}
              </select>
              <select className={field} aria-label="Status" value={filter.status} onChange={e => update({ status: e.target.value, pricing: "" })}>
                <option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option>
                <option value="current">Active and draft</option><option value="">All statuses</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {active.length > 0 && !priceError && [["", "All prices"], ["priced", "Priced (" + (active.length - missing) + ")"], ["missing", "Missing price (" + missing + ")"]].map(([value, label]) =>
                <button key={value} aria-pressed={filter.pricing === value} onClick={() => update({ pricing: value })}
                  className={"rounded-full border px-3 py-2 font-medium " + (filter.pricing === value ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted hover:border-primary")}>{label}</button>)}
              <button onClick={() => update(initial)} className="ml-auto px-2 py-2 text-muted hover:text-primary">Reset filters</button>
            </div>
            {message && <p role="status" className="text-sm font-medium">{message}</p>}
            {chosen.size > 0 && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-primary/5 p-3 text-sm">
              <b>{chosen.size} selected</b>
              <button className="text-primary" onClick={() => setSelected(filtered.map(p => p.id))}>Select all {filtered.length}</button>
              <button onClick={() => setSelected([])}>Clear selection</button>
              <select className={field + " desk:ml-auto"} aria-label="Bulk action" value={action} onChange={e => setAction(e.target.value)}>
                <option value="">Bulk action</option>{Object.entries(actions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              <AdminButton variant="primary" disabled={blocked || !action} onClick={() => mutate()}>Apply</AdminButton>
            </div>}
          </div>
          <div className="flex items-center gap-3 border-y border-border bg-surface-elevated px-4 py-3 text-xs font-medium text-muted sm:px-5">
            <input type="checkbox" aria-label="Select this page" className="size-4 accent-primary" checked={allChecked} disabled={blocked || !visible.length}
              onChange={e => { const next = new Set(selected); for (const p of visible) { if (e.target.checked) next.add(p.id); else next.delete(p.id); } setSelected([...next]); }}/>
            <span className="flex-1">Product</span><span className="hidden w-32 desk:block">Category</span>
            <span className="hidden w-24 sm:block">Status</span><span className="w-20 text-right sm:w-24">From (₹)</span><span className="w-8"/>
          </div>
          {loading || !visible.length ? <p className="p-8 text-center text-sm text-muted">{loading ? "Loading catalog…" : "No matching products. Try resetting the filters."}</p> :
            <ul className="divide-y divide-border">{visible.map(p => (
              <li key={p.id} className={"flex items-center gap-3 px-4 py-3 text-sm sm:px-5 " + (chosen.has(p.id) ? "bg-primary/5" : "hover:bg-surface-elevated")}>
                <input className="size-4 shrink-0 accent-primary" type="checkbox" aria-label={"Select " + p.name} checked={chosen.has(p.id)} onChange={e => setSelected(e.target.checked ? [...selected, p.id] : selected.filter(id => id !== p.id))}/>
                <div className="min-w-0 flex-1"><div className="break-words font-medium">{p.name}</div>
                  <div className="hidden truncate text-xs text-muted sm:block">{p.slug}</div>
                  <div className="break-words text-xs text-muted desk:hidden">{p.category?.name || "Uncategorized"} <span className="sm:hidden">· {p.status}</span></div>
                </div>
                <span className="hidden w-32 truncate text-muted desk:block">{p.category?.name || "Uncategorized"}</span>
                <span className="hidden w-24 sm:block"><span className={"rounded-full px-2 py-1 text-xs capitalize " + (p.status === "ACTIVE" ? "bg-success/10 text-success" : "bg-surface-elevated text-muted")}>{p.status.toLowerCase()}</span></span>
                <span className="w-20 text-right sm:w-24 text-xs font-medium tabular-nums sm:text-sm">{!prices.has(p.id) ? "—" : priced(p) ? money.format(prices.get(p.id)!) : <span className="text-warning">Missing</span>}</span>
                <button className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-primary/10 hover:text-primary" aria-label={"Duplicate " + p.name + " as draft"} title="Duplicate as draft" disabled={blocked} onClick={() => mutate(p.id)}><IconCopy size={17}/></button>
              </li>
            ))}</ul>}
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-4 text-sm text-muted">
            <span>Page {index + 1} of {pages}</span>
            <div className="flex gap-2">
              <AdminButton disabled={index === 0 || loading} onClick={() => setPage(index - 1)}><IconChevronLeft size={16}/>Previous</AdminButton>
              <AdminButton disabled={index + 1 >= pages || loading} onClick={() => setPage(index + 1)}>Next<IconChevronRight size={16}/></AdminButton>
            </div>
          </footer>
        </section>
      </>}
    </main>
  );
}
