"use client";

import { useEffect, useState } from "react";
import { isRecord, readApiError } from "@/lib/api-response";

type ModelInfo = {
  version: number;
  k: number;
  nImages: number;
};

type ModelState = "loading" | "building" | "not-ready" | ModelInfo;

function isModelInfo(body: unknown): body is ModelInfo {
  return (
    isRecord(body) &&
    typeof body.version === "number" &&
    typeof body.k === "number" &&
    typeof body.nImages === "number"
  );
}

export default function ModelBadge() {
  const [state, setState] = useState<ModelState>("loading");

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      let nextState: ModelState = "not-ready";
      try {
        const response = await fetch("/api/model", { cache: "no-store" });
        const body: unknown = await response.json();

        nextState = !response.ok
          ? readApiError(body).code === "MODEL_BUILDING"
            ? "building"
            : "not-ready"
          : isModelInfo(body)
            ? body
            : "not-ready";
      } catch {
        nextState = "not-ready";
      }

      if (active) {
        setState(nextState);
        timer = setTimeout(() => void refresh(), 5000);
      }
    }

    void refresh();

    return () => {
      active = false;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, []);

  const ready = typeof state === "object";
  const statusClass = ready ? "ready" : state;
  const label = ready
    ? `v${state.version} · k=${state.k} · ${state.nImages} foto`
    : state === "loading"
      ? "Memuat status model"
      : state === "building"
        ? "Model sedang dibangun"
        : "Model belum siap";

  return (
    <div className={`model-badge ${statusClass}`} role="status" aria-live="polite">
      <span className="model-dot" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
