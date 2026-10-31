"use server";

import { cookies } from "next/headers";
import { AUTH_COOKIE, type LoginResponse, type User } from "@/lib/auth";

const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8080";

async function setAuthCookie(token: string) {
  const jar = await cookies();
  jar.set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

// ── Login ─────────────────────────────────────────────────

export async function loginSubmit(
  formData: FormData,
): Promise<{ user: User; token: string }> {
  const email = formData.get("email")?.toString() ?? "";
  const password = formData.get("password")?.toString() ?? "";

  console.log("email", email);
  console.log("password", password);

  if (!email || !password) throw new Error("Email y contraseña requeridos.");

  const res = await fetch(`${BACKEND}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      res.status === 401
        ? "Credenciales incorrectas."
        : text || `Error ${res.status}`,
    );
  }

  const data: LoginResponse = await res.json();
  const token = data.token;

  console.log('token', token);

  // Set cookie before fetching /users/me so fetchWithAuth can pick it up
  await setAuthCookie(token);

  let user: User;
  if (data.user) {
    user = data.user;
  } else {
    // Use the token directly here (cookie just set, but cookies() may not reflect yet)
    const meRes = await fetch(`${BACKEND}/users/me`, {
      headers: {
        method: "GET",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    console.log(meRes);

    if (!meRes.ok) throw new Error("No se pudo obtener el perfil.");
    user = await meRes.json();
  }

  return { user, token };
}

// ── Signup ────────────────────────────────────────────────

export async function signupSubmit(
  formData: FormData,
): Promise<{ user: User; token: string }> {
  const name = formData.get("name")?.toString() ?? "";
  const email = formData.get("email")?.toString() ?? "";
  const password = formData.get("password")?.toString() ?? "";

  if (!name || !email || !password)
    throw new Error("Nombre, email y contraseña requeridos.");

  const res = await fetch(`${BACKEND}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      res.status === 409
        ? "El email ya está registrado."
        : text || `Error ${res.status}`,
    );
  }

  // Signup returns User — now auto-login to get the JWT
  const loginFd = new FormData();
  loginFd.set("email", email);
  loginFd.set("password", password);
  return loginSubmit(loginFd);
}
