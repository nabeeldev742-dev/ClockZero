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
        background: "var(--background)",
        foreground: "var(--foreground)",
        panel: "var(--panel)",
        status: {
          accepted: "var(--status-accepted)",
          rejected: "var(--status-rejected)",
          needs: "var(--status-needs)",
          simulated: "var(--status-simulated)",
          engine: "var(--status-engine)",
          reportable: "var(--status-reportable)",
        },
      },
      spacing: {
        "cz-1": "var(--spacing-1)",
        "cz-2": "var(--spacing-2)",
        "cz-3": "var(--spacing-3)",
        "cz-4": "var(--spacing-4)",
        "cz-6": "var(--spacing-6)",
        "cz-8": "var(--spacing-8)",
      },
    },
  },
  plugins: [],
} satisfies Config;