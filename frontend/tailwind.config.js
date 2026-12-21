/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#11122b',
        panel: '#1a1f4d',
        panel2: '#232a66',
        navbar: '#0c1240',
        primary: '#d9363e',
        secondary: '#3b5bdb',
        gold: '#ffd36b',
        rowRed: '#5e2630',
        rowBlue: '#12356b',
        muted: '#9aa3d9',
      },
      backgroundImage: {
        'grad-brand': 'linear-gradient(90deg,#d9363e,#3b5bdb)',
        'grad-card': 'linear-gradient(180deg,#d9363e 0%,#3b5bdb 100%)',
        'grad-panel': 'linear-gradient(135deg,#7a2230,#2b3f9e)',
      },
      borderRadius: { card: '14px' },
    },
  },
  plugins: [],
};
