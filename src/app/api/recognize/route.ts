import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { MAX_UPLOAD_BYTES } from "@/lib/config";
import { imageToVector } from "@/lib/image/initialization";
import { modelStatus, snapshot } from "@/lib/model/store";
import { recognize } from "@/lib/model/recognize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QUERY_DIR = path.resolve("data/uploads/query");

const TIE_RULE =
  "Jika jarak sama, dipilih citra training dengan indeks terkecil.";

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status },
  );
}

function imageUrl(id: string): string {
  const encodedPath = id
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return `/api/image/${encodedPath}`;
}

export async function POST(request: Request) {
  let form: FormData;

  try {
    form = await request.formData();
  } catch {
    return errorResponse(
      400,
      "INVALID_MULTIPART",
      "Form upload tidak dapat dibaca.",
    );
  }

  const file = form.get("file");

  if (!(file instanceof File)) {
    return errorResponse(
      400,
      "MISSING_FILE",
      "Pilih satu file gambar untuk dikenali.",
    );
  }

  if (file.size === 0) {
    return errorResponse(400, "EMPTY_FILE", "File gambar kosong.");
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return errorResponse(
      413,
      "FILE_TOO_LARGE",
      "Ukuran file melebihi batas 10 MB.",
    );
  }

  if (file.type !== "image/jpeg" && file.type !== "image/png") {
    return errorResponse(
      400,
      "UNSUPPORTED_IMAGE",
      "Format yang diterima hanya PNG atau JPEG.",
    );
  }

  let buffer: Buffer;
  let extension: "jpg" | "png";
  let vector: Float64Array;

  try {
    buffer = Buffer.from(await file.arrayBuffer());

    const metadata = await sharp(buffer).metadata();

    if (metadata.format === "jpeg" && file.type === "image/jpeg") {
      extension = "jpg";
    } else if (metadata.format === "png" && file.type === "image/png") {
      extension = "png";
    } else {
      return errorResponse(
        400,
        "INVALID_IMAGE",
        "Isi file bukan gambar PNG atau JPEG yang valid.",
      );
    }

    // Fungsi ini menjalankan preprocessing yang sama seperti gambar training.
    // Decode penuh juga membantu menolak gambar yang hanya punya header palsu.
    vector = await imageToVector(buffer);
  } catch {
    return errorResponse(
      400,
      "INVALID_IMAGE",
      "Berkas gambar tidak dapat dibaca.",
    );
  }

  const state = modelStatus();

  if (state.status !== "ready") {
    const isBuilding = state.status === "building";

    return errorResponse(
      503,
      isBuilding ? "MODEL_BUILDING" : "MODEL_NOT_READY",
      isBuilding
        ? "Model sedang dibangun. Coba lagi sebentar."
        : state.error ?? "Model belum siap.",
    );
  }

  let result;
  try {
    result = recognize(vector, snapshot());
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[eigentsar] pengenalan gagal:", message);

    return errorResponse(
      500,
      "RECOGNITION_FAILED",
      "Gambar gagal dibandingkan dengan model.",
    );
  }

  const queryFile = `query-${randomUUID()}.${extension}`;
  const queryId = `uploads/query/${queryFile}`;

  try {
    await fs.mkdir(QUERY_DIR, { recursive: true });
    await fs.writeFile(
      path.join(QUERY_DIR, queryFile),
      buffer,
      { flag: "wx" },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[eigentsar] gambar kueri gagal disimpan:", message);

    return errorResponse(
      500,
      "QUERY_SAVE_FAILED",
      "Gambar kueri gagal disimpan.",
    );
  }

  return NextResponse.json({
    queryUrl: imageUrl(queryId),
    predicted: {
      subjectId: result.subjectId,
      subjectName: result.subjectId,
      imageUrl: imageUrl(result.imageId),
      distance: result.distance,
    },
    tieRule: TIE_RULE,
  });
}