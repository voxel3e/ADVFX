"use client";

import { useState } from "react";
import { IconDownload } from "@tabler/icons-react";

type Props = { productId: string; slug: string; mediaId?: string };

export default function DownloadModelButton({ productId, slug, mediaId }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/model-download?mediaId=${encodeURIComponent(mediaId ?? "")}`, { cache: "no-store" });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Unable to download the model.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${slug}.glb`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to download the model.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => void download()} disabled={busy || !mediaId} title={mediaId ? "Download the optimized GLB" : "No optimized model published yet"} aria-busy={busy} className="rounded-lg border border-border px-3 py-1.5 text-[10px] font-semibold disabled:cursor-not-allowed disabled:opacity-60">
        <IconDownload size={13} className="mr-1 inline" />
        {busy ? "Downloading…" : "Download 3D model"}
      </button>
      {error ? <span role="alert" className="text-[10px] text-error">{error}</span> : null}
    </div>
  );
}
