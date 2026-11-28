import type { Config } from "tailwindcss";

export default {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cz: {
          bg: "var(--cz-bg)",
          text: "var(--cz-text)",
          secondary: "var(--cz-text-secondary)",
          muted: "var(--cz-text-muted)",
          border: "var(--cz-border)",
          ember: "var(--cz-ember)",
          agent: "var(--cz-agent-blue)",
          rose: "var(--cz-auditor-rose)",
          law: "var(--cz-law-ember)",
          ivory: "var(--cz-human-ivory)",
          verified: "var(--cz-verified)",
          simulated: "var(--cz-simulated)",
          contested: "var(--cz-contested)",
        },
      },
      borderRadius: {
        cz: "var(--cz-radius)",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;