import { defineConfig } from "vitest/config";

// A46: só o harness de fuzz (fora do `npm test` padrão).
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["fuzz/fuzz-*.ts"],
    testTimeout: 120_000,
  },
});
