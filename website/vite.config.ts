import { defineConfig } from "vite-plus";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";

import adapter from "@sveltejs/adapter-node";

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      // The CLI-owned Node server (server.mjs serve) wraps the handler this
      // adapter emits at build/handler.js; it never listens on its own.
      adapter: adapter({ out: "build", precompress: true }),
    }),
  ],
});
