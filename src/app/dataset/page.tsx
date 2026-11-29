"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import UploadField from "@/components/upload-field";
import { isRecord, readApiError } from "@/lib/api-response";

type Subject = {
  id: string;
  name: string;
};

type SubjectsResponse = {
  subjects: Subject[];
};

type DatasetResponse = {
  added: {
    subjectId: string;
  };
  model: {
    version: number;
    nImages: number;
    nSubjects: number;
  };
};

type SubjectMode = "existing" | "new";

type Submission =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "building" }
  | { kind: "success"; result: DatasetResponse };

function getErrorMessage(status: number, body: unknown): string {
  const error = readApiError(body);

  switch (error.code) {
    case "FILE_TOO_LARGE":
      return "Ukuran gambar melebihi batas 10 MB.";
    case "UNSUPPORTED_IMAGE":
      return "Format gambar harus PNG atau JPEG.";
    case "INVALID_IMAGE":
      return "Gambar rusak atau tidak dapat dibaca. Pilih gambar lain.";
    case "INVALID_SUBJECT":
      return "Nama subjek hanya boleh berisi huruf, angka, garis bawah, atau tanda hubung. Panjangnya 1–32 karakter.";
    case "SUBJECT_EXISTS":
      return "Nama subjek sudah digunakan. Pilih subjek tersebut dari daftar.";
    case "SUBJECT_NOT_FOUND":
      return "Subjek yang dipilih tidak ditemukan pada dataset.";
    case "IMAGE_EXISTS":
      return "Gambar yang sama sudah pernah ditambahkan.";
    case "MODEL_NOT_READY":
      return "Model belum siap. Pastikan model sudah berhasil dibangun.";
    case "MODEL_BUILDING":
      return "Model sedang diperbarui. Tunggu sampai prosesnya selesai.";
    case "MODEL_REBUILD_FAILED":
      return "Model gagal diperbarui. Model sebelumnya tetap digunakan.";
    default:
      return error.message ?? `Penambahan gambar gagal (status ${status}).`;
  }
}

function isDatasetResponse(body: unknown): body is DatasetResponse {
  if (!isRecord(body) || !isRecord(body.added) || !isRecord(body.model)) {
    return false;
  }

  return (
    typeof body.added.subjectId === "string" &&
    typeof body.model.version === "number" &&
    typeof body.model.nImages === "number" &&
    typeof body.model.nSubjects === "number"
  );
}

export default function DatasetPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [subjectsError, setSubjectsError] = useState<string | null>(null);

  const [subjectMode, setSubjectMode] = useState<SubjectMode>("existing");
  const [subjectId, setSubjectId] = useState("");
  const [newSubjectName, setNewSubjectName] = useState("");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewReady, setPreviewReady] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<Submission>({
    kind: "idle",
  });
  const [formError, setFormError] = useState<string | null>(null);

  const loadSubjects = useCallback(async () => {
    setSubjectsLoading(true);
    setSubjectsError(null);

    try {
      const response = await fetch("/api/subjects", {
        cache: "no-store",
      });
      const body: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          readApiError(body).message ?? "Daftar subjek gagal dimuat.",
        );
      }

      const result = body as SubjectsResponse;

      if (!Array.isArray(result.subjects)) {
        throw new Error("Format daftar subjek dari server tidak sesuai.");
      }

      setSubjects(result.subjects);
    } catch (err) {
      setSubjectsError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat daftar subjek.",
      );
    } finally {
      setSubjectsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  function handleImageChange(file: File | null) {
    setSelectedFile(file);
    setSubmission({ kind: "idle" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSubmission({ kind: "idle" });

    if (!selectedFile || !previewReady) {
      setFormError("Pilih gambar dan tunggu sampai preview selesai dimuat.");
      return;
    }

    if (subjectMode === "existing" && !subjectId) {
      setFormError("Pilih subjek dari daftar.");
      return;
    }

    const trimmedName = newSubjectName.trim();

    if (
      subjectMode === "new" &&
      !/^[A-Za-z0-9_-]{1,32}$/.test(trimmedName)
    ) {
      setFormError(
        "Nama subjek baru harus 1–32 karakter, hanya memakai huruf, angka, _ atau -.",
      );
      return;
    }

    if (
      subjectMode === "new" &&
      subjects.some((subject) => subject.id === trimmedName)
    ) {
      setFormError(
        "Nama subjek tersebut sudah ada. Pilih subjek itu dari daftar.",
      );
      return;
    }

    setSubmitting(true);
    setSubmission({ kind: "saving" });

    let polling = true;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;

    async function checkModelStatus() {
      try {
        const response = await fetch("/api/model", {
          cache: "no-store",
        });
        const body: unknown = await response.json().catch(() => null);

        if (
          polling &&
          !response.ok &&
          readApiError(body).code === "MODEL_BUILDING"
        ) {
          setSubmission((current) =>
            current.kind === "saving"
              ? { kind: "building" }
              : current,
          );
        }
      } catch {
        // Hasil akhir dari /api/dataset yang akan menentukan sukses atau gagal.
      }

      if (polling) {
        pollTimer = setTimeout(() => {
          void checkModelStatus();
        }, 2000);
      }
    }

    void checkModelStatus();

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      if (subjectMode === "existing") {
        formData.append("subjectId", subjectId);
      } else {
        formData.append("newSubjectName", trimmedName);
      }

      const response = await fetch("/api/dataset", {
        method: "POST",
        body: formData,
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getErrorMessage(response.status, body));
      }

      if (!isDatasetResponse(body)) {
        throw new Error(
          "Format hasil penambahan dataset dari server tidak sesuai.",
        );
      }

      setSubmission({ kind: "success", result: body });
      polling = false;

      if (pollTimer) {
        clearTimeout(pollTimer);
      }

      await loadSubjects();
    } catch (err) {
      setSubmission({ kind: "idle" });
      setFormError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menambahkan gambar.",
      );
    } finally {
      polling = false;

      if (pollTimer) {
        clearTimeout(pollTimer);
      }

      setSubmitting(false);
    }
  }

  function changeSubjectMode(mode: SubjectMode) {
    setSubjectMode(mode);
    setFormError(null);
    setSubmission({ kind: "idle" });
  }

  return (
    <main className="page-content">
      <header className="page-title">
        <div>
          <span className="eyebrow">PENGELOLAAN DATASET</span>
          <h1>Tambah Citra</h1>
          <p>
            Tambahkan satu gambar ke subjek yang sudah ada atau buat subjek
            baru.
          </p>
        </div>
      </header>

      <section className="dataset-panel" aria-labelledby="dataset-heading">
        <div className="dataset-heading">
          <div>
            <h2 id="dataset-heading">Data yang akan ditambahkan</h2>
            <p>Pilih tujuan gambar, lalu unggah dan periksa preview-nya.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} aria-busy={submitting}>
          <div className="dataset-columns">
            <section className="dataset-section">
              <h3>1. Pilih subjek</h3>

              <div
                className="subject-mode-options"
                role="radiogroup"
                aria-label="Pilih subjek lama atau subjek baru"
              >
                {(["existing", "new"] as const).map((mode) => {
                  const selected = subjectMode === mode;

                  return (
                    <label
                      key={mode}
                      className={`subject-mode-option${selected ? " selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="subjectMode"
                        value={mode}
                        checked={selected}
                        onChange={() => changeSubjectMode(mode)}
                        disabled={submitting}
                      />
                      <span>
                        {mode === "existing" ? "Subjek lama" : "Subjek baru"}
                      </span>
                    </label>
                  );
                })}
              </div>

              {subjectMode === "existing" ? (
                <div className="dataset-field">
                  <label htmlFor="subject-id">Pilih subjek</label>
                  <select
                    id="subject-id"
                    value={subjectId}
                    onChange={(event) => {
                      setSubjectId(event.currentTarget.value);
                      setFormError(null);
                      setSubmission({ kind: "idle" });
                    }}
                    disabled={subjectsLoading || submitting}
                    required
                  >
                    <option value="">
                      {subjectsLoading
                        ? "Memuat daftar subjek..."
                        : "Pilih subjek"}
                    </option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>

                  {subjectsError ? (
                    <div className="subject-load-error" role="alert">
                      <span>{subjectsError}</span>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => void loadSubjects()}
                        disabled={subjectsLoading}
                      >
                        Muat ulang daftar
                      </button>
                    </div>
                  ) : (
                    <small className="field-help">
                      Gambar akan ditambahkan ke subjek yang dipilih.
                    </small>
                  )}
                </div>
              ) : (
                <div className="dataset-field">
                  <label htmlFor="new-subject-name">Nama subjek baru</label>
                  <input
                    id="new-subject-name"
                    type="text"
                    value={newSubjectName}
                    onChange={(event) => {
                      setNewSubjectName(event.currentTarget.value);
                      setFormError(null);
                      setSubmission({ kind: "idle" });
                    }}
                    maxLength={32}
                    pattern="[A-Za-z0-9_-]{1,32}"
                    placeholder="Contoh: subjek_51"
                    autoComplete="off"
                    disabled={submitting}
                    required
                  />
                  <small className="field-help">
                    1–32 karakter: huruf, angka, _ atau -. Tanpa spasi.
                  </small>
                </div>
              )}
            </section>

            <section className="dataset-section">
              <h3>2. Unggah satu gambar</h3>
              <p className="section-help">
                Gunakan gambar PNG atau JPEG dengan ukuran maksimal 10 MB.
              </p>

              <UploadField
                id="dataset-image"
                file={selectedFile}
                previewReady={previewReady}
                disabled={submitting}
                readyLabel="Siap disimpan"
                previewAlt="Preview gambar yang akan ditambahkan ke dataset"
                onFileChange={handleImageChange}
                onPreviewReady={setPreviewReady}
                onError={setFormError}
              />
            </section>
          </div>

          {formError && (
            <div className="notice error-notice dataset-error" role="alert">
              <div>
                <strong>Data belum dapat ditambahkan</strong>
                <p>{formError}</p>
              </div>
            </div>
          )}

          <div className="dataset-actions">
            <button
              type="submit"
              className="button primary"
              disabled={
                submitting ||
                !selectedFile ||
                !previewReady ||
                (subjectMode === "existing" && !subjectId) ||
                (subjectMode === "new" && !newSubjectName.trim())
              }
            >
              {submitting ? "Memproses..." : "Tambahkan ke dataset"}
            </button>
          </div>
        </form>
      </section>

      {submission.kind === "saving" && (
        <div className="dataset-status saving" role="status" aria-live="polite">
          <span className="status-dot" aria-hidden="true" />
          Menyimpan citra...
        </div>
      )}

      {submission.kind === "building" && (
        <div
          className="dataset-status building"
          role="status"
          aria-live="polite"
        >
          <span className="status-dot" aria-hidden="true" />
          Citra tersimpan. Membangun ulang model...
        </div>
      )}

      {submission.kind === "success" && (
        <section className="dataset-success" role="status" aria-live="polite">
          <div>
            <span className="eyebrow">SELESAI</span>
            <h2>Model berhasil diperbarui</h2>
            <p>
              Citra untuk subjek{" "}
              <strong>{submission.result.added.subjectId}</strong> sudah
              ditambahkan.
            </p>
            <p className="dataset-success-summary">
              Model versi v{submission.result.model.version} ·{" "}
              {submission.result.model.nImages} citra ·{" "}
              {submission.result.model.nSubjects} subjek
            </p>
          </div>

          <Link href="/recognize" className="button primary">
            Kenali wajah sekarang
          </Link>
        </section>
      )}
    </main>
  );
}
