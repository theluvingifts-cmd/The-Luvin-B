/** @type {import('tailwindcss').Config} */
export default {
  // Màn hình cảm ứng: không giữ màu hover sau khi bấm
  future: { hoverOnlyWhenSupported: true },
  content: [
    './index.html',
    './*.{ts,tsx}',
    './{components,pages,services,utils,src}/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'luvin-pink': 'var(--color-primary)',
        'luvin-rose': '#b8566d',
        'luvin-cream': 'var(--color-secondary)',
        primary: 'var(--color-primary)',
        secondary: 'var(--color-secondary)',
        accent: 'var(--color-accent)',
        'site-bg': 'var(--color-bg)',
        'site-text': 'var(--color-text)',
      },
      fontFamily: {
        heading: ['var(--font-heading)'],
        body: ['var(--font-body)'],
        script: ['Dancing Script', 'cursive'], 
      },
      borderRadius: {
        'global': 'var(--radius-global)',
      },
      boxShadow: {
        'top': '0 -4px 6px -1px rgb(0 0 0 / 0.1), 0 -2px 4px -2px rgb(0 0 0 / 0.1)',
      },
      animation: {
        marquee: 'marquee 80s linear infinite',
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'bounce-small': 'bounceSmall 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        'subtle-pulse': 'subtlePulse 2s infinite ease-in-out',
        'bounce-slow': 'bounceSlow 3s infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        bounceSmall: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(0.95)' },
        },
        bounceSlow: {
          '0%, 100%': { transform: 'translateY(-10%)', animationTimingFunction: 'cubic-bezier(0.8,0,1,1)' },
          '50%': { transform: 'none', animationTimingFunction: 'cubic-bezier(0,0,0.2,1)' },
        },
        subtlePulse: {
          '0%': { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(239, 163, 181, 0.4)' },
          '50%': { transform: 'scale(1.02)', boxShadow: '0 0 10px 4px rgba(239, 163, 181, 0.2)' },
          '100%': { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(239, 163, 181, 0)' },
        }
      },
    }
  }
};
