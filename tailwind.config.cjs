module.exports = {
  content: [
    './src/**/*.{js,jsx,ts,tsx,html}',
    './src/popup/**/*.{js,jsx,ts,tsx,html}',
    './src/content/**/*.{js,jsx,ts,tsx,html}',
    './src/sidepanel/**/*.{js,jsx,ts,tsx,html}',
    './src/options/**/*.{js,jsx,ts,tsx,html}'
  ],
  theme: {
    extend: {}
  },
  plugins: [require('daisyui')],
  daisyui: {
    themes: ["light", "dark"],
  },
};