"use client";

import Image from "next/image";
import { useEffect, useState, type ChangeEvent, type DragEvent } from "react";
import { MAX_UPLOAD_BYTES } from "@/lib/config";

type UploadFieldProps = {
  id: string;
  file: File | null;
  previewReady: boolean;
  disabled: boolean;
  readyLabel: string;
  previewAlt: string;
  onFileChange: (file: File | null) => void;
  onPreviewReady: (ready: boolean) => void;
  onError: (message: string | null) => void;
};

export default function UploadField({
  id,
  file,
  previewReady,
  disabled,
  readyLabel,
  previewAlt,
  onFileChange,
  onPreviewReady,
  onError,
}: UploadFieldProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function rejectFile(message: string) {
    onFileChange(null);
    onPreviewReady(false);
    onError(message);
    setPreviewUrl(null);
    setDragging(false);
  }

  function chooseFile(nextFile: File) {
    if (disabled) return;

    onError(null);
    onPreviewReady(false);

    if (nextFile.size === 0) {
      rejectFile("File gambar kosong.");
    } else if (nextFile.size > MAX_UPLOAD_BYTES) {
      rejectFile("Ukuran gambar maksimal 10 MB.");
    } else if (nextFile.type !== "image/png" && nextFile.type !== "image/jpeg") {
      rejectFile("Format gambar harus PNG atau JPEG.");
    } else {
      onFileChange(nextFile);
      setPreviewUrl(URL.createObjectURL(nextFile));
      setDragging(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (nextFile) chooseFile(nextFile);
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (!disabled) setDragging(true);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const nextFile = event.dataTransfer.files[0];
    if (nextFile) chooseFile(nextFile);
  }

  return (
    <>
      <input
        id={id}
        className="file-input"
        type="file"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        onChange={handleFileChange}
        disabled={disabled}
      />

      <label
        htmlFor={id}
        className={`upload-zone${dragging ? " is-dragging" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <span className="upload-icon" aria-hidden="true">
          ↑
        </span>
        <strong>Seret gambar ke area ini</strong>
        <span>atau klik untuk memilih file</span>
        <small>PNG atau JPEG · Maksimal 10 MB</small>
      </label>

      {file && (
        <div className="file-info">
          <span>File dipilih</span>
          <strong>{file.name}</strong>
          <small>{(file.size / 1024 / 1024).toFixed(2)} MB</small>
        </div>
      )}

      {previewUrl && (
        <section className="preview-card" aria-labelledby={`${id}-preview-heading`}>
          <div className="preview-header">
            <h3 id={`${id}-preview-heading`}>Preview gambar</h3>
            {previewReady && (
              <span className="count-badge">{readyLabel}</span>
            )}
          </div>

          <div className="preview-wrap">
            <Image
              className="preview-image"
              src={previewUrl}
              alt={previewAlt}
              width={640}
              height={480}
              unoptimized
              onLoad={() => onPreviewReady(true)}
              onError={() =>
                rejectFile("Preview gambar gagal dibuka. File mungkin rusak.")
              }
            />
          </div>
        </section>
      )}
    </>
  );
}
