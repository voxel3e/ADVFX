import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { ADMIN_COOKIE } from "@/app/api/auth/admin/login/route";
import { backendFetch, getBackendApiUrl } from "@/lib/backend-api";

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/**
 * Admin-only download of a product's published (optimized) GLB. It reads the
 * product's MODEL_PREVIEW media, never an uploaded source file.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return fail("Admin session expired. Sign in again.", 401);

  const { id } = await params;
  const mediaId = new URL(request.url).searchParams.get("mediaId");
  if (!mediaId) return fail("This product has no optimized 3D model.", 404);

  try {
    const upstream = await backendFetch(
      getBackendApiUrl(`products/${encodeURIComponent(id)}/media/${encodeURIComponent(mediaId)}/file`),
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
    );
    if (!upstream.ok || !upstream.body) {
      return fail("The model could not be read from storage.", upstream.ok ? 502 : upstream.status);
    }

    return new Response(upstream.body, {
      headers: {
        "Content-Type": "model/gltf-binary",
        "Content-Disposition": "attachment",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return fail("The file service is unavailable. Please retry.", 503);
  }
}
