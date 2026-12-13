import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff7ed",
          100: "#ffedd5",
          200: "#fed7aa",
          300: "#fdba74",
          400: "#fb923c",
          500: "#c2410c",
          600: "#9a3412",
          700: "#7c2d12",
        },
        surface: {
          950: "#090b10",
          900: "#0f131a",
          800: "#171c26",
          700: "#222938",
        },
      },
    },
  },
  plugins: [],
};

export default config;
