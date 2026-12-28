import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "game-engine",
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
