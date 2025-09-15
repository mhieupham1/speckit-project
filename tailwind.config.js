/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'piano-white': '#fefefe',
        'piano-black': '#1a1a1a',
        'piano-highlight': '#3b82f6',
        'piano-active': '#1d4ed8',
      },
      spacing: {
        'key-white': '2.5rem',
        'key-black': '1.5rem',
      },
      aspectRatio: {
        'piano-key': '1 / 6',
      },
      animation: {
        'key-press': 'keyPress 0.1s ease-in-out',
        'note-highlight': 'noteHighlight 0.5s ease-in-out',
      },
      keyframes: {
        keyPress: {
          '0%': { transform: 'scale(1)', backgroundColor: 'var(--tw-bg-opacity)' },
          '50%': { transform: 'scale(0.95)', backgroundColor: '#3b82f6' },
          '100%': { transform: 'scale(1)', backgroundColor: 'var(--tw-bg-opacity)' },
        },
        noteHighlight: {
          '0%': { boxShadow: '0 0 0 0 rgba(59, 130, 246, 0.7)' },
          '70%': { boxShadow: '0 0 0 10px rgba(59, 130, 246, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(59, 130, 246, 0)' },
        },
      },
    },
  },
  plugins: [],
};