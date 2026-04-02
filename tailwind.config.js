/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dark finance theme
        bg: {
          primary: '#0d1117',
          secondary: '#161b22',
          card: '#1c2128',
        },
        accent: {
          green: '#3fb950',
          red: '#f85149',
          blue: '#58a6ff',
          yellow: '#d29922',
        },
      },
    },
  },
  plugins: [],
}

