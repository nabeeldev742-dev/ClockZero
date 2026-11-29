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
          surface: "var(--cz-surface)",
          "surface-raised": "var(--cz-surface-raised)",
          text: "var(--cz-text)",
          secondary: "var(--cz-text-secondary)",
          muted: "var(--cz-text-muted)",
          border: "var(--cz-border)",
          ember: "var(--cz-accent)",
          accent: "var(--cz-accent)",
          success: "var(--cz-success)",
          warning: "var(--cz-warning)",
          danger: "var(--cz-danger)",
          info: "var(--cz-info)",
          agent: "var(--cz-info)",
          rose: "var(--cz-danger)",
          law: "var(--cz-law-ember)",
          ivory: "var(--cz-human-ivory)",
          verified: "var(--cz-success)",
          simulated: "var(--cz-simulated)",
          contested: "var(--cz-warning)",
          link: "var(--cz-link)",
          "link-hover": "var(--cz-link-hover)",
        },
      },
      borderRadius: {
        card: "12px",
        control: "10px",
        pill: "999px",
      },
      maxWidth: {
        cz: "1280px",
      },
      spacing: {
        18: "4.5rem",
        30: "7.5rem",
        32: "8rem",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        "cz-h1": [
          "2.5rem",
          { lineHeight: "2.75rem", letterSpacing: "-0.02em", fontWeight: "600" },
        ],
        "cz-h1-lg": [
          "3.5rem",
          { lineHeight: "3.75rem", letterSpacing: "-0.02em", fontWeight: "600" },
        ],
        "cz-h2": [
          "1.875rem",
          { lineHeight: "2.125rem", letterSpacing: "-0.02em", fontWeight: "600" },
        ],
        "cz-h2-lg": [
          "2.5rem",
          { lineHeight: "2.75rem", letterSpacing: "-0.02em", fontWeight: "600" },
        ],
        "cz-h3": ["1.375rem", { lineHeight: "1.75rem", fontWeight: "600" }],
        "cz-body-lg": ["1.125rem", { lineHeight: "1.75rem" }],
        "cz-body": ["1rem", { lineHeight: "1.5rem" }],
        "cz-small": ["0.875rem", { lineHeight: "1.25rem" }],
        "cz-caption": [
          "0.75rem",
          { lineHeight: "1rem", letterSpacing: "0.08em" },
        ],
      },
      boxShadow: {
        cz: "0 24px 48px -24px rgba(0, 0, 0, 0.55)",
      },
      transitionDuration: {
        cz: "200ms",
      },
      transitionTimingFunction: {
        cz: "cubic-bezier(0.25, 0.1, 0.25, 1)",
      },
    },
  },
  plugins: [],
} satisfies Config;