import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // A darker, flatter take on the original purple night.
        surface: "#120b1e",
        panel: "#150820",
        accent: "#b49cff",
        muted: "#8f85a3",
        line: "rgba(255,255,255,0.09)"
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"]
      }
    }
  },
  plugins: []
};

export default config;
