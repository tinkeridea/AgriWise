import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          950: "#0B1E13",
          900: "#143120",
          800: "#1D442D",
          700: "#285B3E",
          100: "#DCE8DF",
        },
        sage: {
          50: "#EDF2EC",
          100: "#DDE7DC",
          200: "#C5D6C3",
          300: "#A5BEA3",
          700: "#35533F",
        },
        limeaccent: {
          500: "#84CC16",
          400: "#A3E635",
          100: "#ECFCCB",
        },
        warm: {
          50: "#F6F3EA",
          100: "#ECE6D6",
          200: "#DDD4BF",
          300: "#CBC0A6",
        },
      },
    },
  },
  plugins: [],
};

export default config;
