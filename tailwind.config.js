/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Segoe UI', 'Arial', 'Helvetica Neue', 'sans-serif'],
        mono: ['Consolas', 'Courier New', 'monospace'],
      },
      colors: {
        cbt: {
          blue: '#1a5296',
          'blue-dark': '#123d73',
          'blue-light': '#e8f1fb',
          header: '#1f4e79',
          topbar: '#2e6da4',
          border: '#c6d1de',
          surface: '#f5f7fa',
          answered: '#4cae4c',
          'not-answered': '#d9534f',
          'marked': '#7b4397',
          'not-visited': '#e6e8eb',
        },
      },
    },
  },
  plugins: [],
};
