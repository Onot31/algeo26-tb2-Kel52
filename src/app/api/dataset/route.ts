import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { MAX_UPLOAD_BYTES } from "@/lib/config";
import { imageToVector } from "@/lib/image/initialization";
import { modelStatus, addImage } from "@/lib/model/store";
import { UploadError } from "@/lib/model/upload";

const QUERY_DIR = path.resolve("data/uploads/query");

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status },
  );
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
      "Pilih satu file gambar untuk ditambahkan.",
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

  const subjectIdValue = form.get("subjectId");
  const newSubjectNameValue = form.get("newSubjectName");

  const subjectId =
    typeof subjectIdValue === "string" && subjectIdValue.trim()
      ? subjectIdValue.trim()
      : undefined;

  const newSubjectName =
    typeof newSubjectNameValue === "string" && newSubjectNameValue.trim()
      ? newSubjectNameValue.trim()
      : undefined;

  if (Boolean(subjectId) === Boolean(newSubjectName)) {
    return errorResponse(
      400,
      "INVALID_SUBJECT",
      "Pilih tepat satu: subjek lama atau nama subjek baru.",
    );
  }

  let buffer: Buffer;
  let extension: "jpg" | "png";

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

    await imageToVector(buffer);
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
        ? "Model sedang diperbarui. Coba lagi sebentar."
        : state.error ?? "Model belum siap.",
    );
  }

  const startedAt = performance.now();

  try {
    const result = await addImage(
      buffer,
      subjectId,
      newSubjectName,
    );

    return NextResponse.json(
      {
        added: {
          subjectId: result.entry.subjectId,
          imageId: `uploads/${result.entry.file}`,
          isNewSubject: Boolean(newSubjectName),
        },
        model: {
          version: result.snapshot.version,
          nImages: result.snapshot.nImages,
          nSubjects: result.snapshot.nSubjects,
        },
        rebuildMs: Math.round(performance.now() - startedAt),
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof UploadError) {
      return errorResponse(
        err.statusCode,
        err.code,
        err.message,
      );
    }

    const message = err instanceof Error ? err.message : String(err);
    console.error("[eigentsar] dataset rebuild gagal:", message);

    return errorResponse(
      500,
      "MODEL_REBUILD_FAILED",
      "Data tidak ditambahkan karena pembaruan model gagal. Model sebelumnya tetap digunakan.",
    );
  }
}