/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Hind Siliguri", "sans-serif"],
        bn: ["Hind Siliguri", "Noto Sans Bengali", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#fff7ed",
          100: "#ffedd5",
          200: "#fed7aa",
          300: "#fdba74",
          400: "#fb923c",
          500: "#f97316",
          600: "#ea580c",
          700: "#c2410c",
          800: "#9a3412",
          900: "#7c2d12",
        },
      },
      boxShadow: {
        soft: "0 1px 2px 0 rgb(0 0 0 / 0.04), 0 2px 8px -2px rgb(0 0 0 / 0.08)",
        card: "0 1px 3px 0 rgb(0 0 0 / 0.06), 0 8px 24px -8px rgb(0 0 0 / 0.10)",
        "card-hover": "0 2px 6px 0 rgb(0 0 0 / 0.08), 0 16px 32px -8px rgb(0 0 0 / 0.16)",
        glow: "0 0 0 1px rgb(249 115 22 / 0.15), 0 8px 24px -4px rgb(249 115 22 / 0.35)",
      },
      backgroundImage: {
        "hero-radial":
          "radial-gradient(60% 50% at 50% 0%, rgb(254 215 170 / 0.5) 0%, rgb(255 255 255 / 0) 100%)",
      },
    },
  },
  plugins: [],
};
