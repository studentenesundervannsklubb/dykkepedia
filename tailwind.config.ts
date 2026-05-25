import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "oklch(var(--border) / <alpha-value>)",
        input: "oklch(var(--input) / <alpha-value>)",
        ring: "oklch(var(--ring) / <alpha-value>)",
        background: "oklch(var(--background) / <alpha-value>)",
        foreground: "oklch(var(--foreground) / <alpha-value>)",
        primary: {
          DEFAULT: "oklch(var(--primary) / <alpha-value>)",
          foreground: "oklch(var(--primary-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "oklch(var(--muted) / <alpha-value>)",
          foreground: "oklch(var(--muted-foreground) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "oklch(var(--accent) / <alpha-value>)",
          foreground: "oklch(var(--accent-foreground) / <alpha-value>)",
        },
        card: {
          DEFAULT: "oklch(var(--card) / <alpha-value>)",
          foreground: "oklch(var(--card-foreground) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        panel: "0 4px 24px oklch(0.12 0.08 265 / 0.14), 0 1px 4px oklch(0.12 0.08 265 / 0.08)",
        float: "0 8px 32px oklch(0.12 0.08 265 / 0.18), 0 2px 8px oklch(0.12 0.08 265 / 0.10)",
      },
      typography: {
        DEFAULT: {
          css: {
            "--tw-prose-body": "oklch(var(--foreground))",
            "--tw-prose-headings": "oklch(var(--foreground))",
            "--tw-prose-links": "oklch(var(--accent))",
            "--tw-prose-bold": "oklch(var(--foreground))",
            "--tw-prose-counters": "oklch(var(--muted-foreground))",
            "--tw-prose-bullets": "oklch(var(--muted-foreground))",
            "--tw-prose-hr": "oklch(var(--border))",
            "--tw-prose-quotes": "oklch(var(--foreground))",
            "--tw-prose-quote-borders": "oklch(var(--border))",
            "--tw-prose-captions": "oklch(var(--muted-foreground))",
            "--tw-prose-code": "oklch(var(--foreground))",
            "--tw-prose-pre-code": "oklch(var(--foreground))",
            "--tw-prose-pre-bg": "oklch(var(--muted))",
            "--tw-prose-th-borders": "oklch(var(--border))",
            "--tw-prose-td-borders": "oklch(var(--border))",
            maxWidth: "none",
          },
        },
      },
    },
  },
  plugins: [typography],
};

export default config;
