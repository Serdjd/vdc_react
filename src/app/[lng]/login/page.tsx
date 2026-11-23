"use client";

import { useState } from "react";
import Login from "@/component/login/Login";
import Registry from "@/component/login/Registry";
import Tabs from "@/component/login/Tabs";

export default function Home() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="flex flex-col h-screen w-screen justify-center items-center bg-[#2a4240] ">
      <div className="bg-[#1a2c2b] border-white/50 rounded-lg shadow-lg">
        <div className="flex flex-col items-center m-4">
          <h1 className="text-3xl/loose font-bold">¡Hola de nuevo!</h1>
          <p className="text-sm font-thin">Accede a tu panel de gestión.</p>
        </div>
        <Tabs
          tabs={[{ label: "Iniciar Sesión" }, { label: "Registrarse" }]}
          activeIndex={activeTab}
          setActiveIndex={setActiveTab}
        />
        {activeTab === 0 ? <Login /> : <Registry />}
      </div>
    </div>
  );
}
