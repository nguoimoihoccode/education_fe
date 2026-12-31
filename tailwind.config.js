/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    // Custom responsive breakpoints for better control
    screens: {
      'xs': '475px',
      'sm': '640px',
      'md': '768px',
      'lg': '1024px',
      'xl': '1280px',
      '2xl': '1536px',
      '3xl': '1920px',
    },
    extend: {
      colors: {
        // Namespaced shadcn/ui-style tokens (`ui-*`) backed by the `--ui-*`
        // CSS vars in index.css. Kept apart from `primary`/`secondary`/`accent`
        // below, which carry the app's own palettes.
        ui: {
          bg: 'rgb(var(--ui-bg) / <alpha-value>)',
          fg: 'rgb(var(--ui-fg) / <alpha-value>)',
          card: 'rgb(var(--ui-card) / <alpha-value>)',
          'card-fg': 'rgb(var(--ui-card-fg) / <alpha-value>)',
          popover: 'rgb(var(--ui-popover) / <alpha-value>)',
          'popover-fg': 'rgb(var(--ui-popover-fg) / <alpha-value>)',
          muted: 'rgb(var(--ui-muted) / <alpha-value>)',
          'muted-fg': 'rgb(var(--ui-muted-fg) / <alpha-value>)',
          border: 'rgb(var(--ui-border) / <alpha-value>)',
          input: 'rgb(var(--ui-input) / <alpha-value>)',
          ring: 'rgb(var(--ui-ring) / <alpha-value>)',
          primary: 'rgb(var(--ui-primary) / <alpha-value>)',
          'primary-fg': 'rgb(var(--ui-primary-fg) / <alpha-value>)',
          secondary: 'rgb(var(--ui-secondary) / <alpha-value>)',
          'secondary-fg': 'rgb(var(--ui-secondary-fg) / <alpha-value>)',
          accent: 'rgb(var(--ui-accent) / <alpha-value>)',
          'accent-fg': 'rgb(var(--ui-accent-fg) / <alpha-value>)',
          destructive: 'rgb(var(--ui-destructive) / <alpha-value>)',
          'destructive-fg': 'rgb(var(--ui-destructive-fg) / <alpha-value>)',
        },
        // Neutral scale driven by CSS vars (same mechanism as `accent` below) so
        // the light theme can invert it. The values at `:root` in index.css are
        // byte-identical to Tailwind's defaults, so dark mode renders exactly as
        // it did when these were compiled to literals; the mirror under
        // `:root[data-theme='light']` flips them for light mode. This is what
        // lets ~1000 existing `bg-slate-*`/`text-slate-*`/`border-white/10`
        // sites become theme-aware without editing any of them.
        //
        // Deliberately NOT a `:root[data-theme='light'] :where(.bg-slate-950…)`
        // remap: tests/foundation-tokens.test.ts pins that such mass !important
        // slate overrides must not come back.
        slate: {
          50: 'rgb(var(--color-slate-50) / <alpha-value>)',
          100: 'rgb(var(--color-slate-100) / <alpha-value>)',
          200: 'rgb(var(--color-slate-200) / <alpha-value>)',
          300: 'rgb(var(--color-slate-300) / <alpha-value>)',
          400: 'rgb(var(--color-slate-400) / <alpha-value>)',
          500: 'rgb(var(--color-slate-500) / <alpha-value>)',
          600: 'rgb(var(--color-slate-600) / <alpha-value>)',
          700: 'rgb(var(--color-slate-700) / <alpha-value>)',
          800: 'rgb(var(--color-slate-800) / <alpha-value>)',
          900: 'rgb(var(--color-slate-900) / <alpha-value>)',
          950: 'rgb(var(--color-slate-950) / <alpha-value>)',
        },
        gray: {
          50: 'rgb(var(--color-gray-50) / <alpha-value>)',
          100: 'rgb(var(--color-gray-100) / <alpha-value>)',
          200: 'rgb(var(--color-gray-200) / <alpha-value>)',
          300: 'rgb(var(--color-gray-300) / <alpha-value>)',
          400: 'rgb(var(--color-gray-400) / <alpha-value>)',
          500: 'rgb(var(--color-gray-500) / <alpha-value>)',
          600: 'rgb(var(--color-gray-600) / <alpha-value>)',
          700: 'rgb(var(--color-gray-700) / <alpha-value>)',
          800: 'rgb(var(--color-gray-800) / <alpha-value>)',
          900: 'rgb(var(--color-gray-900) / <alpha-value>)',
          950: 'rgb(var(--color-gray-950) / <alpha-value>)',
        },
        // `white` is used two ways in this codebase, and they need opposite
        // treatment. Inverting it covers the alpha-overlay idiom (`bg-white/5`,
        // `border-white/10` -- 626 sites) plus solid white panels/buttons whose
        // partner text is a slate shade that inverts with them. Content sitting
        // on a saturated accent/gradient background must NOT invert, because the
        // accent stays saturated in both themes; those sites use `on-accent`.
        white: 'rgb(var(--color-white) / <alpha-value>)',
        // Quoted kebab-case on purpose: Tailwind uses colour keys verbatim in
        // utility names, so a camelCase `onAccent` key emits no class at all
        // and `text-on-accent` goes silently missing.
        'on-accent': 'rgb(var(--color-on-accent) / <alpha-value>)',
        // Content on the accents that stay *light* in both themes
        // (`--app-primary` #10b981/#059669, `--app-warning` #f59e0b/#d97706 --
        // all brighter than mid grey), so their content has to stay dark in
        // both. Fixed, like `on-accent` above. Using `on-accent` here would be
        // wrong: white on #10b981 is 2.9:1, below AA, where fixed dark is
        // 8.6:1 dark / 5.8:1 light.
        'on-light-accent': 'rgb(var(--color-on-light-accent) / <alpha-value>)',
        // Fintech Palette (New Design System)
        primary: {
          DEFAULT: '#F59E0B', // Amber 500
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
          950: '#451A03',
        },
        secondary: {
          DEFAULT: '#8B5CF6', // Violet 500 (CTA)
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
          950: '#2E1065',
        },
        accent: {
          50: 'rgb(var(--color-accent-50) / <alpha-value>)',
          100: 'rgb(var(--color-accent-100) / <alpha-value>)',
          200: 'rgb(var(--color-accent-200) / <alpha-value>)',
          300: 'rgb(var(--color-accent-300) / <alpha-value>)',
          400: 'rgb(var(--color-accent-400) / <alpha-value>)',
          500: 'rgb(var(--color-accent-500) / <alpha-value>)',
          600: 'rgb(var(--color-accent-600) / <alpha-value>)',
          700: 'rgb(var(--color-accent-700) / <alpha-value>)',
          800: 'rgb(var(--color-accent-800) / <alpha-value>)',
          900: 'rgb(var(--color-accent-900) / <alpha-value>)',
          950: 'rgb(var(--color-accent-950) / <alpha-value>)',
        },
        background: {
          DEFAULT: '#0F172A', // Slate 900
          light: '#1E293B',   // Slate 800
          lighter: '#334155', // Slate 700
        },
        surface: {
          DEFAULT: '#1E293B',
          hover: '#334155',
        },
        // Legacy Cyberpunk Colors (kept for compatibility)
        neon: {
          pink: '#FF10F0',
          cyan: '#00F5FF',
          purple: '#B026FF',
          blue: '#0080FF',
          green: '#00FF9F',
          yellow: '#FFD700',
          red: '#FF0055',
          orange: '#FF6B35',
        },
        // Cyber Background Colors
        cyber: {
          900: '#0A0E27',
          800: '#131832',
          700: '#1a1f3a',
          600: '#1f2544',
          500: '#2A3B5F',
          400: '#374A75',
          300: '#495C8C',
          200: '#6B7FA3',
          100: '#8FA5C7',
        },
        // Trading Colors
        trade: {
          up: '#10B981',    // Emerald 500
          down: '#EF4444',  // Red 500
          neutral: '#F59E0B', // Amber 500
        },
        // Keep existing colors
        success: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        danger: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        },
        dark: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"IBM Plex Sans"', 'Lexend', 'Inter', 'sans-serif'],
        headline: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'JetBrains Mono', 'Fira Code', 'monospace'],
        cyber: ['Orbitron', 'Rajdhani', 'sans-serif'],
        heading: ["'Instrument Serif'", 'serif'],
        body: ["'Barlow'", 'sans-serif'],
      },
      fontSize: {
        // Responsive font sizes
        'xs': ['0.75rem', { lineHeight: '1rem' }],
        'sm': ['0.875rem', { lineHeight: '1.25rem' }],
        'base': ['1rem', { lineHeight: '1.5rem' }],
        'lg': ['1.125rem', { lineHeight: '1.75rem' }],
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
        '5xl': ['3rem', { lineHeight: '1' }],
      },
      boxShadow: {
        'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.07), 0 10px 20px -2px rgba(0, 0, 0, 0.04)',
        'medium': '0 4px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 30px -5px rgba(0, 0, 0, 0.04)',
        'hard': '0 10px 40px -10px rgba(0, 0, 0, 0.2)',
        'glow': '0 0 20px rgba(59, 130, 246, 0.3)',
        'glow-sm': '0 0 10px rgba(59, 130, 246, 0.2)',
        // Neon glow shadows
        'neon-pink': '0 0 10px rgba(255, 16, 240, 0.5), 0 0 20px rgba(255, 16, 240, 0.3), 0 0 30px rgba(255, 16, 240, 0.2)',
        'neon-pink-sm': '0 0 5px rgba(255, 16, 240, 0.5), 0 0 10px rgba(255, 16, 240, 0.3)',
        'neon-pink-lg': '0 0 20px rgba(255, 16, 240, 0.6), 0 0 40px rgba(255, 16, 240, 0.4), 0 0 60px rgba(255, 16, 240, 0.2)',
        'neon-cyan': '0 0 10px rgba(0, 245, 255, 0.5), 0 0 20px rgba(0, 245, 255, 0.3), 0 0 30px rgba(0, 245, 255, 0.2)',
        'neon-cyan-sm': '0 0 5px rgba(0, 245, 255, 0.5), 0 0 10px rgba(0, 245, 255, 0.3)',
        'neon-cyan-lg': '0 0 20px rgba(0, 245, 255, 0.6), 0 0 40px rgba(0, 245, 255, 0.4), 0 0 60px rgba(0, 245, 255, 0.2)',
        'neon-purple': '0 0 10px rgba(176, 38, 255, 0.5), 0 0 20px rgba(176, 38, 255, 0.3), 0 0 30px rgba(176, 38, 255, 0.2)',
        'neon-purple-sm': '0 0 5px rgba(176, 38, 255, 0.5), 0 0 10px rgba(176, 38, 255, 0.3)',
        'neon-purple-lg': '0 0 20px rgba(176, 38, 255, 0.6), 0 0 40px rgba(176, 38, 255, 0.4), 0 0 60px rgba(176, 38, 255, 0.2)',
        'neon-green': '0 0 10px rgba(0, 255, 159, 0.5), 0 0 20px rgba(0, 255, 159, 0.3), 0 0 30px rgba(0, 255, 159, 0.2)',
        'neon-red': '0 0 10px rgba(255, 0, 85, 0.5), 0 0 20px rgba(255, 0, 85, 0.3), 0 0 30px rgba(255, 0, 85, 0.2)',
      },
      backdropBlur: {
        xs: '2px',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        'cyber-grid': 'linear-gradient(rgba(0, 245, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 245, 255, 0.1) 1px, transparent 1px)',
        'neon-gradient': 'linear-gradient(135deg, #FF10F0 0%, #B026FF 50%, #00F5FF 100%)',
      },
      backgroundSize: {
        'grid': '50px 50px',
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '100': '25rem',
        '112': '28rem',
        '128': '32rem',
      },
      maxWidth: {
        '8xl': '88rem',
        '9xl': '96rem',
      },
      zIndex: {
        '60': '60',
        '70': '70',
        '80': '80',
        '90': '90',
        '100': '100',
      },
    },
  },
  plugins: [],
}
