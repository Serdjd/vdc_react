import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * The suite runs the components in jsdom with the same `@/*` alias the app uses.
 *
 * Nothing here configures the JSX transform: Vitest hands `.tsx` to Vite, which compiles it for the
 * test even though `tsconfig.json` keeps Next's `jsx: "preserve"`. The file is `.mts` because the
 * package is CommonJS, and Vite wants ESM syntax in a config it loads natively.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    restoreMocks: true,
  },
});
