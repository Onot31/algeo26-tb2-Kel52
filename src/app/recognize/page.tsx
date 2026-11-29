"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import UploadField from "@/components/upload-field";
import { isRecord, readApiError } from "@/lib/api-response";

type RecognitionResult = {
  queryUrl: string;
  predicted: {
    subjectId: string;
    subjectName: string;
    imageUrl: string;
    distance: number;
  };
  tieRule: string;
};

function isRecognitionResult(body: unknown): body is RecognitionResult {
  if (!isRecord(body) || !isRecord(body.predicted)) return false;
  const predicted = body.predicted;

  return (
    typeof body.queryUrl === "string" &&
    typeof body.tieRule === "string" &&
    typeof predicted.subjectId === "string" &&
    typeof predicted.subjectName === "string" &&
    typeof predicted.imageUrl === "string" &&
    typeof predicted.distance === "number" &&
    Number.isFinite(predicted.distance)
  );
}

function getApiErrorMessage(status: number, body: unknown): string {
  const error = readApiError(body);

  switch (error.code) {
    case "FILE_TOO_LARGE":
      return "Ukuran gambar melebihi batas 10 MB.";
    case "UNSUPPORTED_IMAGE":
      return "Format gambar harus PNG atau JPEG.";
    case "INVALID_IMAGE":
      return "Gambar rusak atau tidak dapat dibaca. Pilih gambar lain.";
    case "EMPTY_FILE":
    case "MISSING_FILE":
      return "Pilih satu gambar yang tidak kosong.";
    case "MODEL_BUILDING":
      return "Model sedang dibangun. Tunggu sebentar lalu coba lagi.";
    case "MODEL_NOT_READY":
      return "Model belum siap. Pastikan model berhasil dibangun terlebih dahulu.";
    default:
      return (
        error.message ?? `Pengenalan gagal. Server memberi status ${status}.`
      );
  }
}

export default function RecognizePage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecognitionResult | null>(null);

  function handleFileChange(file: File | null) {
    setSelectedFile(file);
    setResult(null);
  }

  async function handleRecognize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile || !previewReady || recognizing) {
      return;
    }

    setRecognizing(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/recognize", {
        method: "POST",
        body: formData,
      });

      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getApiErrorMessage(response.status, body));
      }

      if (!isRecognitionResult(body)) {
        throw new Error("Format hasil pengenalan dari server tidak sesuai.");
      }

      setResult(body);
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Tidak dapat terhubung ke server. Pastikan aplikasi masih berjalan."
          : err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengenali gambar.",
      );
    } finally {
      setRecognizing(false);
    }
  }

  return (
    <main className="page-content">
      <header className="page-title">
        <div>
          <span className="eyebrow">PENGENALAN CITRA</span>
          <h1>Kenali Wajah</h1>
          <p>
            Unggah satu gambar PNG atau JPEG. Periksa preview sebelum
            menjalankan pengenalan.
          </p>
        </div>
      </header>

      <form
        className="recognition-panel"
        onSubmit={handleRecognize}
        aria-busy={recognizing}
      >
        <div className="recognition-heading">
          <div>
            <h2>Unggah citra kueri</h2>
            <p>Ukuran maksimal 10 MB. Format yang diterima PNG atau JPEG.</p>
          </div>
        </div>

        <UploadField
          id="query-image"
          file={selectedFile}
          previewReady={previewReady}
          disabled={recognizing}
          readyLabel="Siap dikenali"
          previewAlt="Preview gambar yang akan dikenali"
          onFileChange={handleFileChange}
          onPreviewReady={setPreviewReady}
          onError={setError}
        />

        <div className="recognition-actions">
          <button
            type="submit"
            className="button primary"
            disabled={!selectedFile || !previewReady || recognizing}
          >
            {recognizing ? "Mengenali wajah..." : "Kenali Wajah"}
          </button>

          <p className="upload-note">
            Gambar kueri digunakan untuk proses pengenalan dan tidak otomatis
            ditambahkan ke dataset training.
          </p>
        </div>
      </form>

      {error && (
        <div className="notice error-notice recognition-error" role="alert">
          <div>
            <strong>Pengenalan belum berhasil</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {recognizing && (
        <p className="recognition-status" role="status" aria-live="polite">
          Gambar sedang dibandingkan dengan data pada model. Tunggu sebentar.
        </p>
      )}

      {result && (
        <section
          className="recognition-panel result-panel"
          aria-labelledby="result-heading"
          aria-live="polite"
        >
          <div className="recognition-heading">
            <div>
              <span className="eyebrow">HASIL</span>
              <h2 id="result-heading">Subjek paling dekat</h2>
              <p>Model membandingkan citra kueri dengan citra training.</p>
            </div>
          </div>

          <div className="result-images">
            <figure className="result-image-card">
              <div className="result-image-wrap">
                <Image
                  className="result-image"
                  src={result.queryUrl}
                  alt="Citra kueri yang dikirim untuk dikenali"
                  width={640}
                  height={480}
                  unoptimized
                />
              </div>
              <figcaption className="image-caption">
                <span>Citra kueri</span>
                <a href={result.queryUrl} target="_blank" rel="noreferrer">
                  Lihat ukuran penuh
                </a>
              </figcaption>
            </figure>

            <figure className="result-image-card">
              <div className="result-image-wrap">
                <Image
                  className="result-image"
                  src={result.predicted.imageUrl}
                  alt={`Citra pembanding untuk subjek ${result.predicted.subjectName}`}
                  width={640}
                  height={480}
                  unoptimized
                />
              </div>
              <figcaption className="image-caption">
                <span>Citra pembanding dari training</span>
                <a
                  href={result.predicted.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Lihat ukuran penuh
                </a>
              </figcaption>
            </figure>
          </div>

          <div className="result-details">
            <div className="result-detail">
              <span>Nama subjek</span>
              <strong>{result.predicted.subjectName}</strong>
            </div>

            <div className="result-detail">
              <span>Nilai jarak</span>
              <strong>{result.predicted.distance.toFixed(6)}</strong>
            </div>
          </div>

          <p className="result-note">
            Nilai jarak bukan probabilitas. Nilai ini menunjukkan jarak antara
            citra kueri dan citra pembanding pada model.
          </p>

          <small className="tie-rule">{result.tieRule}</small>
        </section>
      )}
    </main>
  );
}
