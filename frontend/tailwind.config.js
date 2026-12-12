/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      colors: {
        brand: {
          50: '#F5F2EB',
          100: '#ECE6DA',
          200: '#DDD4C3',
          500: '#7D6F5D',
          600: '#171614',
          700: '#2E2B27',
          900: '#0F0E0D',
        },
        slate: {
          50: '#F6F3EC',
          100: '#ECE7DC',
          200: '#DFD8CA',
          300: '#C9C0B0',
          400: '#8F877B',
          500: '#6E675D',
          600: '#544E46',
          700: '#3B3630',
          800: '#26231F',
          900: '#171614',
          950: '#100F0D',
        },
      },
    },
  },
  plugins: [],
};
