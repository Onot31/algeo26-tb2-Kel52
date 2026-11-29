"use client";

import { useEffect, useState, type FormEvent } from "react";
import { FEATURE_DIM } from "@/lib/config";
import { isRecord, readApiError } from "@/lib/api-response";

type ModelInfo = {
  version: number;
  k: number;
  nImages: number;
};

const K_PRESETS = [10, 30, 40, 60];

function isModelInfo(body: unknown): body is ModelInfo {
  return (
    isRecord(body) &&
    typeof body.version === "number" &&
    typeof body.k === "number" &&
    typeof body.nImages === "number"
  );
}

export default function KSelector() {
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [selectedK, setSelectedK] = useState("");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const maxK = model ? Math.min(FEATURE_DIM, model.nImages - 1) : 0;

  useEffect(() => {
    let active = true;

    async function loadModel() {
      try {
        const response = await fetch("/api/model", { cache: "no-store" });
        const body: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            readApiError(body).message ?? "Status model gagal dimuat.",
          );
        }

        if (!isModelInfo(body)) {
          throw new Error("Format status model dari server tidak sesuai.");
        }

        if (active) {
          setModel(body);
          setSelectedK(String(body.k));
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Status model gagal dimuat.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadModel();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!model || updating) return;

    const nextK = Number(selectedK);

    if (!Number.isInteger(nextK) || nextK < 1 || nextK > maxK) {
      setError(`Nilai k harus bilangan bulat antara 1 dan ${maxK}.`);
      setMessage(null);
      return;
    }

    if (nextK === model.k) {
      setError(null);
      setMessage(`Model sudah menggunakan k=${model.k}.`);
      return;
    }

    setUpdating(true);
    setError(null);
    setMessage("Model sedang diperbarui. Tunggu sebentar.");

    try {
      const response = await fetch("/api/model", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ k: nextK }),
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          readApiError(body).message ?? "Model gagal diperbarui.",
        );
      }

      if (!isModelInfo(body)) {
        throw new Error("Format hasil pembaruan model tidak sesuai.");
      }

      setModel(body);
      setSelectedK(String(body.k));
      setMessage(
        `Model diperbarui ke k=${body.k}, versi v${body.version}.`,
      );
    } catch (err) {
      setMessage(null);
      setError(
        err instanceof Error ? err.message : "Model gagal diperbarui.",
      );
    } finally {
      setUpdating(false);
    }
  }

  return (
    <section className="dataset-panel" aria-labelledby="k-selector-heading">
      <div className="dataset-heading">
        <h2 id="k-selector-heading">Pengaturan model</h2>
        <p>Pilih jumlah eigenface yang digunakan untuk pengenalan.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate aria-busy={updating}>
        <div className="dataset-field">
          <label htmlFor="model-k">Jumlah eigenface (k)</label>
          <input
            id="model-k"
            type="number"
            min={1}
            max={maxK}
            step={1}
            list="model-k-presets"
            value={selectedK}
            onChange={(event) => {
              setSelectedK(event.currentTarget.value);
              setError(null);
              setMessage(null);
            }}
            disabled={loading || updating || !model}
            aria-describedby="model-k-help"
            required
          />
          <datalist id="model-k-presets">
            {K_PRESETS.filter((value) => value <= maxK).map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
          <small id="model-k-help" className="field-help">
            Contoh: 10, 30, 40, atau 60. Batas saat ini: 1–{maxK}.
          </small>
        </div>

        {error && (
          <div className="notice error-notice" role="alert">
            <div>
              <strong>Model belum diperbarui</strong>
              <p>{error}</p>
            </div>
          </div>
        )}

        {message && (
          <p className="field-help" role="status" aria-live="polite">
            {message}
          </p>
        )}

        <div className="dataset-actions">
          <button
            type="submit"
            className="button primary"
            disabled={
              loading ||
              updating ||
              !model ||
              !selectedK ||
              Number(selectedK) === model.k
            }
          >
            {loading
              ? "Memuat model..."
              : updating
                ? "Memperbarui model..."
                : "Terapkan k"}
          </button>
        </div>
      </form>
    </section>
  );
}