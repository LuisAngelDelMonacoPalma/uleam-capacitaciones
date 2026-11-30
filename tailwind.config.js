/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        uleam: {
          red: '#C62828',
          redHover: '#B71C1C',
          green: '#7CB342',
          greenHover: '#689F38',
          gray: '#424242',
          lightGray: '#F5F5F5',
          darkGray: '#212121',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      keyframes: {
        'slide-left': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
      },
      animation: {
        'slide-left': 'slide-left 0.2s ease-out',
      },
    },
  },
  plugins: [],
};
