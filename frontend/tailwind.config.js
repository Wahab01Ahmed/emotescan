export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fredoka"', "ui-rounded", "system-ui", "sans-serif"],
        sans: ['"Nunito"', "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
      colors: {
        cream: "#FFFDF9",
        sand: "#F7F3ED",
        line: "#E8E0D5",
        ink: "#262320",
        coral: {
          DEFAULT: "#FF6B4A",
          dark: "#E04E2D",
          soft: "#FFF0EC",
        },
        skybrand: {
          DEFAULT: "#2DA8FF",
          dark: "#1485D6",
          soft: "#ECF7FF",
        },
        amberbrand: {
          DEFAULT: "#FFB020",
          dark: "#D98E04",
          soft: "#FFF7E6",
        },
      },
      boxShadow: {
        soft: "0 1px 2px rgba(38, 35, 32, 0.04), 0 4px 16px rgba(38, 35, 32, 0.05)",
        card: "0 2px 0 #E8E0D5, 0 12px 32px -16px rgba(38, 35, 32, 0.12)",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideIn: {
          "0%": { opacity: "0", transform: "translateX(16px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        popIn: {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "fade-up": "fadeUp 0.28s ease-out both",
        "slide-in": "slideIn 0.24s ease-out both",
        "pop-in": "popIn 0.22s ease-out both",
      },
    },
  },
  plugins: [],
};
