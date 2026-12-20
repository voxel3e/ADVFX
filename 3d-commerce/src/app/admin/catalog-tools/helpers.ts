export type ImportResult = {
  products: { id: string; name: string; slug: string; status: string; action: string; restored: boolean }[];
  created: number; updated: number; categoriesCreated: number;
  errors: string[]; notices: string[];
};

export function downloadCsv(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function request(path: string, body?: object) {
  const response = await fetch("/api/" + path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { cache: "no-store" });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || data?.error || "Request failed. Please refresh and retry.");
  return data;
}
