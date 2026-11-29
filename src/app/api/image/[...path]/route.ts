import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DATA_DIR = path.resolve("data");

type ImageRouteContext = {
  params: Promise<{ path: string[] }>;
};

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status },
  );
}

function isInside(root: string, target: string): boolean {
  const relative = path.relative(root, target);

  return (
    relative !== "" &&
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

function imageContentType(file: string): string | null {
  const extension = path.extname(file).toLowerCase();

  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".png") return "image/png";

  return null;
}

export async function GET(
  _request: Request,
  context: ImageRouteContext,
) {
  const { path: segments } = await context.params;

  if (!segments.length || segments.some((part) => part === "..")) {
    return errorResponse(404, "IMAGE_NOT_FOUND", "Citra tidak ditemukan.");
  }

  const target = path.resolve(DATA_DIR, ...segments);
  if (!isInside(DATA_DIR, target)) {
    return errorResponse(404, "IMAGE_NOT_FOUND", "Citra tidak ditemukan.");
  }

  const contentType = imageContentType(target);
  if (!contentType) {
    return errorResponse(404, "IMAGE_NOT_FOUND", "Citra tidak ditemukan.");
  }

  try {
    const [realDataDir, realTarget] = await Promise.all([
      fs.realpath(DATA_DIR),
      fs.realpath(target),
    ]);

    if (!isInside(realDataDir, realTarget)) {
      return errorResponse(404, "IMAGE_NOT_FOUND", "Citra tidak ditemukan.");
    }

    const buffer = await fs.readFile(realTarget);

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return errorResponse(404, "IMAGE_NOT_FOUND", "Citra tidak ditemukan.");
  }
}