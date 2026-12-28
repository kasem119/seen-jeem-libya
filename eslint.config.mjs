import js from "@eslint/js";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import tseslint from "typescript-eslint";

const PHYSICAL_RTL_CLASS_REGEX =
  /(^|[\s:])-?(m[lr]|p[lr]|left|right|rounded-[lr]|border-[lr])-|(^|[\s:])text-(left|right)(\s|$)/;

const PHYSICAL_RTL_MESSAGE =
  "Use logical utilities (ms-/me-/ps-/pe-/start-/end-/text-start) — see rtl-design-system skill.";

const scopedNextConfigs = nextCoreWebVitals.map((config) => ({
  ...config,
  files: config.files
    ? config.files.map((pattern) =>
        pattern.startsWith("apps/web/") ? pattern : `apps/web/${pattern}`,
      )
    : ["apps/web/**/*.{js,jsx,ts,tsx,mjs,cjs}"],
  settings: {
    ...config.settings,
    next: {
      ...(typeof config.settings?.next === "object" &&
      config.settings.next !== null
        ? config.settings.next
        : {}),
      rootDir: "apps/web",
    },
  },
}));

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/.open-next/**",
      "**/.wrangler/**",
      "**/dist/**",
      "**/coverage/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "**/cloudflare-env.d.ts",
      "**/next-env.d.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict.map((config) => ({
    ...config,
    files: ["**/*.{ts,tsx,mts}"],
  })),
  ...scopedNextConfigs,
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `Literal[value=/${PHYSICAL_RTL_CLASS_REGEX.source}/]`,
          message: PHYSICAL_RTL_MESSAGE,
        },
        {
          selector: `TemplateElement[value.raw=/${PHYSICAL_RTL_CLASS_REGEX.source}/]`,
          message: PHYSICAL_RTL_MESSAGE,
        },
      ],
    },
  },
  {
    files: ["packages/game-engine/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              message: "packages/game-engine must remain pure (no React).",
            },
            {
              name: "react-dom",
              message: "packages/game-engine must remain pure (no DOM).",
            },
            {
              name: "next",
              message: "packages/game-engine must remain pure (no Next.js).",
            },
            {
              name: "@sjl/web",
              message: "packages/game-engine cannot depend on @sjl/web.",
            },
          ],
          patterns: [
            {
              group: ["next/*"],
              message: "packages/game-engine must remain pure (no Next.js).",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        {
          name: "window",
          message: "packages/game-engine must remain pure (no DOM globals).",
        },
        {
          name: "document",
          message: "packages/game-engine must remain pure (no DOM globals).",
        },
        {
          name: "setInterval",
          message: "Timers belong in the UI, not packages/game-engine.",
        },
        {
          name: "setTimeout",
          message: "Timers belong in the UI, not packages/game-engine.",
        },
      ],
    },
  },
);
