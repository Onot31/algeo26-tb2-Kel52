import { NextResponse } from "next/server";
import { snapshot } from "@/lib/model/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

type Subject = {
  id: string;
  name: string;
  images: { id: string; url: string }[];
};

export async function GET() {
  let model;

  try {
    model = snapshot();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return errorResponse(503, "MODEL_NOT_READY", message);
  }

  const byId = new Map<string, Subject>();

  for (let i = 0; i < model.labels.length; i++) {
    const subjectId = model.labels[i];
    const imageId = model.imageIds[i];

    let subject = byId.get(subjectId);

    if (!subject) {
      subject = {
        id: subjectId,
        name: subjectId,
        images: [],
      };
      byId.set(subjectId, subject);
    }

    subject.images.push({
      id: imageId,
      url: imageUrl(imageId),
    });
  }

  const subjects = Array.from(byId.values());

  return NextResponse.json({
    total: subjects.length,
    subjects,
  });
}