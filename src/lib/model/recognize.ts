import { getColumn } from "@/lib/math/matrix";
import { project } from "@/lib/math/pca";
import type { ModelSnapshot } from "./types";

export type RecognitionResult = {
  subjectId: string;
  imageId: string;
  trainingIndex: number;
  distance: number;
};

function distSq(a: Float64Array, b: Float64Array): number {
  if (a.length !== b.length) {
    throw new Error("Dimensi vektor untuk perbandingan jarak tidak sama");
  }

  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const difference = a[i] - b[i];
    sum += difference * difference;
  }

  return sum;
}

export function recognize(
  vector: Float64Array,
  model: ModelSnapshot,
): RecognitionResult {
  const n = model.labels.length;

  if (
    n === 0 ||
    model.imageIds.length !== n ||
    model.model.Z.size()[1] !== n
  ) {
    throw new Error("Data label, ID gambar, dan model tidak konsisten");
  }

  const queryProjection = project(vector, model.model);
  let bestIndex = -1;
  let bestDistanceSq = Infinity;

  for (let j = 0; j < n; j++) {
    const trainingProjection = getColumn(model.model.Z, j);
    const distanceSq = distSq(queryProjection, trainingProjection);

    if (Number.isFinite(distanceSq) && distanceSq < bestDistanceSq) {
      bestDistanceSq = distanceSq;
      bestIndex = j;
    }
  }

  if (bestIndex === -1) {
    throw new Error("Tidak ditemukan hasil pengenalan yang valid");
  }

  return {
    subjectId: model.labels[bestIndex],
    imageId: model.imageIds[bestIndex],
    trainingIndex: bestIndex,
    distance: Math.sqrt(bestDistanceSq),
  };
}