import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { extraFile, knownSubjects, loadExtra, uploadsDir, type ManifestEntry } from "./dataset";

const NAME = /^[A-Za-z0-9_-]{1,32}$/;

export class UploadError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "UploadError";
  }
}

function kind(buffer: Buffer): "jpg" | "png" {
  if (
    buffer.length > 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpg";
  }

  if (
    buffer.length > 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }

  throw new UploadError(
    "Masukan bukan JPEG atau PNG",
    400,
    "INVALID_IMAGE",
  );
}

function errorCode(err: unknown): string | undefined {
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof err.code === "string"
  ) {
    return err.code;
  }

  return undefined;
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

async function writeExtra(entries: ManifestEntry[]): Promise<void> {
  const target = extraFile();
  const temporary = `${target}.${randomUUID()}.tmp`;

  await fs.mkdir(path.dirname(target), { recursive: true });

  try {
    await fs.writeFile(
      temporary,
      `${JSON.stringify({ entries }, null, 2)}\n`,
      { encoding: "utf8", flag: "wx" },
    );

    await fs.rename(temporary, target);
  } catch (err) {
    await fs.rm(temporary, { force: true }).catch(() => undefined);
    throw err;
  }
}

export async function saveUpload( buffer: Buffer, subjectId?: string, newSubjectName?: string): Promise<ManifestEntry> {
  if (subjectId && newSubjectName) {
    throw new UploadError(
      "Pilih salah satu: subjectId atau newSubjectName",
      400,
      "INVALID_SUBJECT",
    );
  }

  if (!subjectId && !newSubjectName) {
    throw new UploadError(
      "subjectId atau newSubjectName wajib diisi",
      400,
      "INVALID_SUBJECT",
    );
  }

  const extension = kind(buffer);
  const subjects = await knownSubjects();
  const isNew = Boolean(newSubjectName);
  const subject = newSubjectName ?? subjectId;

  if (!subject || !NAME.test(subject)) {
    throw new UploadError(
      `Nama "${subject ?? ""}" tidak valid: huruf, angka, _ atau -, panjang 1 sampai 32`,
      400,
      "INVALID_SUBJECT",
    );
  }

  if (isNew && subjects.includes(subject)) {
    throw new UploadError(
      `Subjek "${subject}" sudah ada, pakai subjectId`,
      409,
      "SUBJECT_EXISTS",
    );
  }

  if (!isNew && !subjects.includes(subject)) {
    throw new UploadError(
      `Subjek "${subject}" tidak terdaftar di data training`,
      400,
      "SUBJECT_NOT_FOUND",
    );
  }

  const entries = await loadExtra();

  const hash = createHash("sha1")
    .update(buffer)
    .digest("hex")
    .slice(0, 12);

  const file = `${subject}/${subject}_${hash}.${extension}`;
  const target = path.join(uploadsDir(), file);

  await fs.mkdir(path.dirname(target), { recursive: true });

  try {
    await fs.writeFile(target, buffer, { flag: "wx" });
  } catch (err) {
    if (errorCode(err) === "EEXIST") {
      throw new UploadError(
        "Citra yang sama sudah ditambahkan sebelumnya",
        409,
        "IMAGE_EXISTS",
      );
    }

    throw err;
  }

  const entry: ManifestEntry = { subjectId: subject, file };

  try {
    await writeExtra([...entries, entry]);
  } catch (err) {
    await fs.rm(target, { force: true }).catch((cleanupErr) => {
      console.error("[eigentsar] file upload gagal dibersihkan:", cleanupErr);
    });

    throw err;
  }

  return entry;
}

export async function removeUpload(entry: ManifestEntry): Promise<void> {
  const entries = await loadExtra();
  const remaining = entries.filter(
    (item) =>
      item.subjectId !== entry.subjectId ||
      item.file !== entry.file,
  );

  if (remaining.length !== entries.length) {
    await writeExtra(remaining);
  }

  const root = path.resolve(uploadsDir());
  const target = path.resolve(root, entry.file);

  if (!isInside(root, target)) {
    throw new Error("Path upload untuk rollback tidak valid");
  }

  await fs.rm(target, { force: true });
}