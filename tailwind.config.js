/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bangers"', '"Anton"', 'Impact', 'sans-serif'],
        pixel: ['"Press Start 2P"', 'monospace'],
        mono: ['"Space Mono"', 'monospace'],
        body: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#0e0e0e',
        paper: '#fff7e8',
        cream: '#fdf1d6',
        popYellow: '#ffe600',
        popPink: '#ff3b9a',
        popCyan: '#00f0ff',
        popGreen: '#39ff14',
        popOrange: '#ff6b00',
        popPurple: '#9b5de5',
        popRed: '#ff2a2a',
        cyberDark: '#0b0e1a',
      },
      boxShadow: {
        comic: '6px 6px 0px 0px #0e0e0e',
        'comic-sm': '4px 4px 0px 0px #0e0e0e',
        'comic-lg': '10px 10px 0px 0px #0e0e0e',
        'comic-pink': '6px 6px 0px 0px #ff3b9a',
        'comic-cyan': '6px 6px 0px 0px #00f0ff',
        'comic-yellow': '6px 6px 0px 0px #ffe600',
      },
    },
  },
  plugins: [],
};
