import { NextResponse } from "next/server";
import { FEATURE_DIM } from "@/lib/config";
import { modelStatus, rebuild, snapshot } from "@/lib/model/store";
import type { ModelSnapshot } from "@/lib/model/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status },
  );
}

function modelSummary(model: ModelSnapshot) {
  return {
    status: "ready",
    version: model.version,
    k: model.k,
    r: model.r,
    nImages: model.nImages,
    nSubjects: model.nSubjects,
    vr: Array.from(model.vr),
  };
}

export async function GET() {
  const state = modelStatus();

  if (state.status !== "ready") {
    const isBuilding = state.status === "building";

    return errorResponse(
      503,
      isBuilding ? "MODEL_BUILDING" : "MODEL_NOT_READY",
      isBuilding
        ? "Model sedang dibangun."
        : state.error ?? "Model belum siap.",
    );
  }

  try {
    return NextResponse.json(modelSummary(snapshot()));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return errorResponse(503, "MODEL_NOT_READY", message);
  }
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Body request harus berupa JSON yang valid.");
  }

  if (typeof body !== "object" || body === null || !("k" in body)) {
    return errorResponse(400, "INVALID_K", "Isi body dengan nilai k berupa bilangan bulat.");
  }

  const k = (body as { k?: unknown }).k;
  if (typeof k !== "number" || !Number.isInteger(k)) {
    return errorResponse(400, "INVALID_K", "Nilai k harus berupa bilangan bulat.");
  }

  let current: ModelSnapshot;
  try {
    current = snapshot();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return errorResponse(503, "MODEL_NOT_READY", message);
  }

  const maxK = Math.min(FEATURE_DIM, current.nImages - 1);
  if (k < 1 || k > maxK) {
    return errorResponse(
      400,
      "INVALID_K",
      `Nilai k harus berada di antara 1 dan ${maxK}.`,
    );
  }

  try {
    const next = await rebuild(k);
    return NextResponse.json(modelSummary(next));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[eigentsar] model rebuild gagal:", message);
    return errorResponse(
      500,
      "MODEL_REBUILD_FAILED",
      "Model baru gagal dibangun. Model sebelumnya tetap digunakan.",
    );
  }
}