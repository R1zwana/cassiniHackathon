/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        base:          '#080C18',
        surface:       '#0F1624',
        elevated:      '#172035',
        card:          '#1A2540',
        'border-dim':  '#1E3050',
        'border-bright':'#2A4070',
        'text-primary': '#E2EAF4',
        'text-secondary':'#7A90AA',
        'text-muted':   '#3D5268',
        'text-data':    '#A8C4E0',
        'risk-critical':'#FF2D2D',
        'risk-high':    '#FF6B00',
        'risk-medium':  '#F5A623',
        'risk-low':     '#FFD600',
        'risk-safe':    '#00C48C',
        'accent-blue':  '#1A7FD4',
        'accent-teal':  '#00B8A0',
      },
      fontFamily: {
        mono: ['"IBM Plex Mono"', 'monospace'],
        sans: ['"DM Sans"', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '4px',
        md: '6px',
      },
      boxShadow: {
        panel: '0 4px 24px rgba(0,0,0,0.6)',
      },
    },
  },
  plugins: [],
};
