"use client";

import { useState } from "react";
import Sidebar from "@/component/dashboard/Sidebar";

function IconMenu() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
    </svg>
  );
}

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-base text-primary">
      {/* Skip to main content */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-100 focus:px-4 focus:py-2 focus:bg-yellow focus:text-base focus:rounded-xl focus:text-sm focus:font-semibold"
      >
        Saltar al contenido
      </a>
      {/* Mobile topbar */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-30 h-14 bg-surface border-b border-border flex items-center px-4 gap-3">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="text-muted hover:text-primary transition-colors p-1"
          aria-label="Abrir menú"
        >
          <IconMenu />
        </button>
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-lg bg-yellow/10 border border-yellow/20 flex items-center justify-center">
            <img src="/icons/music_note_24dp.svg" className="size-3.5" alt="" />
          </div>
          <span className="text-primary text-sm font-semibold">VDC Banda</span>
        </div>
      </header>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main content */}
      <main
        id="main-content"
        className="md:ml-56 pt-14 md:pt-0 min-h-screen p-4 md:p-8"
      >
        {children}
      </main>
    </div>
  );
}
