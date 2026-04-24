/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ['class'],
    content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
    theme: {
        extend: {
            colors: {
                brand: {
                    green: '#00FF41',
                    'green-hover': '#33FF67',
                    cyan: '#00E5FF',
                    amber: '#FF9500',
                    danger: '#FF3B30',
                    obsidian: '#0A0A0A',
                    surface: '#121212',
                    'surface-2': '#18181b',
                },
                border: 'rgba(0, 255, 65, 0.15)',
            },
            fontFamily: {
                sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
                heading: ['Chivo', 'IBM Plex Sans', 'sans-serif'],
                mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
            },
            backgroundImage: {
                scanlines:
                    'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,255,65,0.04) 2px, rgba(0,255,65,0.04) 3px)',
            },
        },
    },
    plugins: [],
};
