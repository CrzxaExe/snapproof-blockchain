import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Halaman-halaman ini memuat data on-chain saat mount. Pola fetch
      // standar memang menyalakan status loading secara sinkron di dalam
      // effect, jadi aturan ini tidak relevan untuk kasus tersebut.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Keluaran Hardhat (disusun otomatis, bukan kode sumber).
    "artifacts/**",
    "cache/**",
    "coverage/**",
  ]),
]);

export default eslintConfig;
