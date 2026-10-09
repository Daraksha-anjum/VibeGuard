/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        surface: "var(--surface)",
        "surface-raised": "var(--surface-raised)",
        "surface-border": "var(--surface-border)",
        brand: "var(--brand)",
        "brand-hover": "var(--brand-hover)",
        text: "var(--text)",
        "text-secondary": "var(--text-secondary)",
        "text-muted": "var(--text-muted)",
        
        "sev-critical-bg": "var(--sev-critical-bg)",
        "sev-critical-border": "var(--sev-critical-border)",
        "sev-critical-text": "var(--sev-critical-text)",
        
        "sev-high-bg": "var(--sev-high-bg)",
        "sev-high-border": "var(--sev-high-border)",
        "sev-high-text": "var(--sev-high-text)",
        
        "sev-medium-bg": "var(--sev-medium-bg)",
        "sev-medium-border": "var(--sev-medium-border)",
        "sev-medium-text": "var(--sev-medium-text)",
        
        "sev-low-bg": "var(--sev-low-bg)",
        "sev-low-border": "var(--sev-low-border)",
        "sev-low-text": "var(--sev-low-text)",

        "sev-info-bg": "var(--sev-info-bg)",
        "sev-info-border": "var(--sev-info-border)",
        "sev-info-text": "var(--sev-info-text)",
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'fade-in-up': 'fadeInUp 0.6s ease-out forwards',
        'scale-up': 'scaleUp 0.7s ease-out forwards',
        'slide-up-fade': 'slideUpFade 0.6s ease-out 0.2s forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(15px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleUp: {
          '0%': { opacity: '0', transform: 'scale(0.8)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        slideUpFade: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [],
}
