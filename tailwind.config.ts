import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-geist)", "system-ui", "sans-serif"],
        display: ["var(--font-manrope)", "var(--font-geist)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        /* Official Chromatic Fusion Palette */
        obsidian: "#11131B",
        graphite: "#20232F",
        "fusion-violet": "#7265E8",
        "solar-copper": "#E99B62",
        "mineral-teal": "#268E82",
        "electric-cobalt": "#4275D9",
        "silver-lavender": "#C9C4E7",
        "soft-olive": "#D9DCC7",
        pearl: "#F4F3FA",

        /* Semantic OmniFluid Tokens */
        "omni-canvas": "var(--omni-canvas)",
        "omni-surface": "var(--omni-surface)",
        "omni-elevated": "var(--omni-surface-elevated)",
        "omni-subtle": "var(--omni-surface-subtle)",
        "omni-ink": "var(--omni-text-primary)",
        "omni-ink-secondary": "var(--omni-text-secondary)",
        "omni-ink-muted": "var(--omni-text-muted)",
        "omni-border": "var(--omni-border)",
        "omni-border-strong": "var(--omni-border-strong)",
        "omni-accent": "var(--omni-accent)",
        "omni-accent-soft": "var(--omni-accent-soft)",

        /* Legacy Aliases */
        background: "var(--omni-canvas)",
        surface: "var(--omni-surface)",
        "surface-elevated": "var(--omni-surface-elevated)",
        "surface-soft": "var(--omni-surface-subtle)",
        "text-primary": "var(--omni-text-primary)",
        "text-secondary": "var(--omni-text-secondary)",
        "text-muted": "var(--omni-text-muted)",
        border: "var(--omni-border)",
        "border-subtle": "var(--omni-border-subtle)",
        primary: {
          DEFAULT: "var(--omni-accent)",
          hover: "var(--omni-accent-hover)",
          soft: "var(--omni-accent-soft)",
        },
        success: {
          DEFAULT: "var(--omni-success)",
          soft: "var(--omni-success-soft)",
        },
        warning: {
          DEFAULT: "var(--omni-warning)",
          soft: "var(--omni-warning-soft)",
        },
        error: {
          DEFAULT: "var(--omni-error)",
          soft: "var(--omni-error-soft)",
        },
      },
      borderRadius: {
        "omni-sm": "12px",
        "omni-md": "15px",
        "omni-lg": "18px",
        "3xl": "18px",
      },
      boxShadow: {
        "omni-card": "var(--omni-shadow-card)",
        "omni-elevated": "var(--omni-shadow-elevated)",
      },
    },
  },
  plugins: [],
};

export default config;
