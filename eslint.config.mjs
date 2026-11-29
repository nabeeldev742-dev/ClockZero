import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const layerForbidden = {
  group: [
    "@/lib/engine",
    "@/lib/engine/*",
    "@/lib/infra",
    "@/lib/infra/*",
    "@/lib/tools",
    "@/lib/tools/*",
    "@/lib/agents",
    "@/lib/agents/*",
  ],
  message:
    "Presentation layer must not import engine, infra, tools, or agents. Use API routes instead.",
};

const llmEnvForbidden = {
  selector:
    "MemberExpression[object.object.name='process'][property.name=/^LITELLM_/]",
  message:
    "LITELLM_* env vars may only be read in lib/infra/llm.ts (and scripts when loading dotenv).",
};

const base = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "drizzle/**",
      "next-env.d.ts",
      "data/code/**",
    ],
  },
  ...nextVitals,
  ...nextTs,
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}"],
    ignores: ["app/api/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [layerForbidden] }],
    },
  },
  {
    files: ["lib/agents/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/lib/infra/db", "@/lib/infra/db/*"],
              message: "Agents must not import the database.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["lib/domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/lib/engine",
                "@/lib/engine/*",
                "@/lib/infra",
                "@/lib/infra/*",
                "@/lib/tools",
                "@/lib/tools/*",
                "@/lib/agents",
                "@/lib/agents/*",
              ],
              message: "Domain code may only import @/lib/shared (pure logic).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.{ts,tsx,mjs,js}"],
    ignores: ["lib/infra/llm.ts", "scripts/**"],
    rules: {
      "no-restricted-syntax": ["error", llmEnvForbidden],
    },
  },
];

export default base;