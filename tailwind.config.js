/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        teal: {
          DEFAULT: '#064E50',
          50: '#e6f4f4',
          100: '#c7e8e8',
          200: '#8fd1d1',
          300: '#5dbaba',
          400: '#2e9d9d',
          500: '#067d7d',
          600: '#064E50',
          700: '#053f41',
          800: '#04302f',
          900: '#022121',
        },
        mint: {
          DEFAULT: '#8FE3CF',
          50: '#f0fcf8',
          100: '#dbf9ee',
          200: '#b8f1dd',
          300: '#8FE3CF',
          400: '#5fd0b0',
          500: '#3ebd96',
          600: '#2a9a78',
          700: '#237a61',
          800: '#1d5f4d',
          900: '#164a3b',
        },
      },
      animation: {
        'slide-in': 'slide-in 0.3s ease-out',
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-up': 'slide-up 0.3s ease-out',
        'slide-down': 'slide-down 0.2s ease-out',
      },
    },
  },
  plugins: [],
};
