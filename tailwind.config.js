/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0B111E',
          800: '#101827',
          700: '#1D2939',
          600: '#253348',
          500: '#344054',
          450: '#3E4C63',
          400: '#47586E',
        },
        teal: {
          DEFAULT: '#70D6C3',
          soft: '#9BE3D6',
          deep: '#3FA995',
          muted: '#5FA89A',
        },
        amber: {
          DEFAULT: '#E8B86D',
          soft: '#F0CFA0',
          deep: '#B98A4A',
        },
        coral: {
          DEFAULT: '#E47777',
          soft: '#EFA3A3',
          deep: '#B85656',
        },
        ink: {
          DEFAULT: '#F4F6FA',
          dim: '#A8B5C9',
          faint: '#7C8DA6',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
