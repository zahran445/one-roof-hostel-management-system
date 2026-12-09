/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#17243A',
          50: '#F1F4F9',
          100: '#DCE3EE',
          700: '#1E2F4D',
          800: '#17243A',
          900: '#0F1828',
        },
        slatebg: '#F8FAFC',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
