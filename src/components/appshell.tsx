"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import ModelBadge from "@/components/model-badge";

const navigation = [
  { href: "/", label: "Daftar Subjek" },
  { href: "/recognize", label: "Kenali Wajah" },
  { href: "/dataset", label: "Dataset" },
] as const;

type AppShellProps = {
  children: ReactNode;
};

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="EigenTSAR, halaman utama">
          Eigen<span>TSAR</span>
        </Link>

        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {navigation.map((item) => {
            const active = isActivePath(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <span className="nav-mark" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="app-main">
        <div className="workspace">
          <div className="topline">
            <span>Kelompok 52 · Pengenalan Wajah</span>
            <ModelBadge />
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
