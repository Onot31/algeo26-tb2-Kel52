"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { readApiError } from "@/lib/api-response";
import KSelector from "@/components/k-selector";

type Subject = {
  id: string;
  name: string;
  images: {
    url: string;
  }[];
};

type SubjectsResponse = {
  total: number;
  subjects: Subject[];
};

const PAGE_SIZE = 12;

export default function HomePage() {
  const [data, setData] = useState<SubjectsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/subjects", { cache: "no-store" });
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

      setData(result);
      setPage(1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  const subjectCount = data?.subjects.length ?? 0;
  const pageCount = Math.max(1, Math.ceil(subjectCount / PAGE_SIZE));
  const startIndex = (page - 1) * PAGE_SIZE;
  const visibleSubjects =
    data?.subjects.slice(startIndex, startIndex + PAGE_SIZE) ?? [];

  return (
    <main className="page-content">
      <header className="page-title">
        <div>
          <span className="eyebrow">GALERI DATASET</span>
          <h1>Daftar Subjek</h1>
          <p>
            Lihat subjek yang tersedia di dalam dataset untuk pengenalan wajah.
          </p>
        </div>

        <button
          type="button"
          className="button refresh-button"
          onClick={() => void loadSubjects()}
          disabled={loading}
        >
          {loading ? "Memuat..." : "Muat ulang"}
        </button>
      </header>

      <KSelector />

      <section className="gallery-panel" aria-labelledby="gallery-heading">
        <div className="gallery-toolbar">
          <div>
            <h2 id="gallery-heading">Subjek dalam dataset</h2>
            <p>
              {data
                ? `${data.total} subjek tersedia`
                : "Daftar subjek dari model"}
            </p>
          </div>

          {data && (
            <span className="count-badge">{data.total} subjek</span>
          )}
        </div>

        {loading && (
          <div
            className="subject-grid"
            aria-label="Memuat daftar subjek"
            aria-busy="true"
          >
            {Array.from({ length: 8 }, (_, index) => (
              <div className="skeleton-card" key={index} aria-hidden="true">
                <div className="skeleton-image" />
                <div className="skeleton-text" />
                <div className="skeleton-short-text" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="notice error-notice" role="alert">
            <div>
              <strong>Daftar subjek belum bisa ditampilkan.</strong>
              <p>{error}</p>
            </div>

            <button
              type="button"
              className="button primary"
              onClick={() => void loadSubjects()}
            >
              Coba lagi
            </button>
          </div>
        )}

        {!loading && !error && data?.subjects.length === 0 && (
          <div className="empty-state">
            <div className="empty-mark" aria-hidden="true">
              —
            </div>
            <h2>Belum ada subjek</h2>
            <p>
              Belum ada data subjek yang tersedia untuk ditampilkan.
            </p>
            <button
              type="button"
              className="button"
              onClick={() => void loadSubjects()}
            >
              Periksa lagi
            </button>
          </div>
        )}

        {!loading && !error && visibleSubjects.length > 0 && (
          <>
            <div className="subject-grid">
              {visibleSubjects.map((subject) => {
                const thumbnail = subject.images[0];

                return (
                  <article className="subject-card" key={subject.id}>
                    <div className="subject-image-wrap">
                      {thumbnail ? (
                        <Image
                          className="subject-photo"
                          src={thumbnail.url}
                          alt={`Foto contoh untuk subjek ${subject.name}`}
                          width={480}
                          height={360}
                          sizes="(max-width: 480px) 100vw, (max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw"
                          unoptimized
                        />
                      ) : (
                        <div className="no-photo">Foto tidak tersedia</div>
                      )}
                    </div>

                    <div className="subject-info">
                      <div className="subject-name-group">
                        <span className="subject-label">SUBJEK</span>
                        <h3 className="subject-name">{subject.name}</h3>
                      </div>

                      <span className="count-badge">
                        {subject.images.length} foto
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            {pageCount > 1 && (
              <nav className="pagination" aria-label="Halaman galeri subjek">
                <button
                  type="button"
                  className="button"
                  onClick={() => setPage((current) => current - 1)}
                  disabled={page === 1}
                >
                  Sebelumnya
                </button>

                <span className="page-indicator">
                  Halaman <strong>{page}</strong> dari {pageCount}
                </span>

                <button
                  type="button"
                  className="button"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={page === pageCount}
                >
                  Berikutnya
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </main>
  );
}
