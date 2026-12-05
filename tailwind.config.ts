import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const token = (name: string) => `oklch(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border: token("border"),
        input: token("border"),
        ring: token("ring"),
        background: token("background"),
        foreground: token("foreground"),
        ink: token("ink"),
        primary: { DEFAULT: token("primary"), foreground: token("primary-foreground") },
        muted: { DEFAULT: token("muted"), foreground: token("muted-foreground") },
        accent: { DEFAULT: token("accent"), foreground: token("accent-foreground") },
        card: { DEFAULT: token("card"), foreground: token("foreground") },
        link: token("link"),
        band: token("band"),
        warn: { DEFAULT: token("warn"), soft: token("warn-soft"), ink: token("warn-ink") },
        danger: { DEFAULT: token("danger"), soft: token("danger-soft"), ink: token("danger-ink") },
        kind: {
          site: token("kind-site"),
          wreck: token("kind-wreck"),
          club: token("kind-club"),
          shop: token("kind-shop"),
        },
        level: {
          junior: token("level-junior"),
          1: token("level-1"),
          2: token("level-2"),
          3: token("level-3"),
          tech: token("level-tech"),
        },
      },
      fontFamily: {
        sans: ["var(--font-body)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-body)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        panel: "0 1px 2px oklch(0.2 0.05 250 / 0.06), 0 4px 16px oklch(0.2 0.05 250 / 0.08)",
        float: "0 2px 6px oklch(0.2 0.05 250 / 0.10), 0 12px 32px oklch(0.2 0.05 250 / 0.16)",
      },
      typography: {
        DEFAULT: {
          css: {
            "--tw-prose-body": "oklch(var(--foreground))",
            "--tw-prose-headings": "oklch(var(--ink))",
            "--tw-prose-links": "oklch(var(--link))",
            "--tw-prose-bold": "oklch(var(--ink))",
            "--tw-prose-counters": "oklch(var(--muted-foreground))",
            "--tw-prose-bullets": "oklch(var(--muted-foreground))",
            "--tw-prose-hr": "oklch(var(--border))",
            "--tw-prose-quotes": "oklch(var(--foreground))",
            "--tw-prose-quote-borders": "oklch(var(--border))",
            "--tw-prose-captions": "oklch(var(--muted-foreground))",
            "--tw-prose-th-borders": "oklch(var(--border))",
            "--tw-prose-td-borders": "oklch(var(--border))",
            maxWidth: "68ch",
            h2: { fontFamily: "var(--font-display)", fontWeight: "700", letterSpacing: "-0.015em" },
            h3: { fontFamily: "var(--font-display)", fontWeight: "650" },
            a: { textUnderlineOffset: "0.18em", textDecorationThickness: "0.06em" },
          },
        },
      },
    },
  },
  plugins: [typography],
};

export default config;
