import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// One script and one stylesheet, named as the renderer expects; fonts are inlined into the CSS.
export default defineConfig({
  root: "src/viewer",
  plugins: [react()],
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    outDir: "../../dist/viewer",
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    lib: {
      entry: "main.tsx",
      formats: ["iife"],
      name: "HawatViewer",
      fileName: () => "viewer.js",
      cssFileName: "viewer",
    },
  },
});
