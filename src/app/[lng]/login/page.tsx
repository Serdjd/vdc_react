"use client";

import Login from "@/component/login/Login";
import Registry from "@/component/login/Registry";
import Tabs from "@/component/login/Tabs";
import { useState } from "react";

export default function Home() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="flex h-screen w-screen justify-center items-center bg-base relative overflow-hidden">
      {/* ambient glow */}
      <div
        className="absolute pointer-events-none rounded-full opacity-20 blur-3xl"
        style={{
          width: 520,
          height: 520,
          background: "radial-gradient(circle, #D4A84E 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 w-full max-w-sm mx-4">
        {/* Brand header */}
        <div className="flex flex-col items-center mb-8 gap-3">
          <div className="size-14 rounded-2xl bg-yellow/10 border border-yellow/20 flex items-center justify-center">
            <img src="/icons/music_note_24dp.svg" className="size-7" alt="" />
          </div>
          <div className="text-center">
            <h1 className="text-primary text-xl font-semibold">VDC Banda</h1>
            <p className="text-muted text-sm">Panel de gestión de inventario</p>
          </div>
        </div>

        {/* Card */}
        <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-2xl">
          <div className="px-6 pt-6 pb-2">
            <Tabs
              tabs={[{ label: "Iniciar Sesión" }, { label: "Registrarse" }]}
              activeIndex={activeTab}
              setActiveIndex={setActiveTab}
            />
          </div>
          {activeTab === 0 ? <Login /> : <Registry />}
        </div>
      </div>
    </div>
  );
}
