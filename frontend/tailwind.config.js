/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#090d16",
        surface: "#111827",
        "surface-raised": "#1e293b",
        "surface-border": "#334155",
        brand: "#38bdf8",
        confirmed: "#ef4444",
        likely: "#f59e0b",
        review: "#64748b",
        fixed: "#10b981",
      }
    },
  },
  plugins: [],
}
