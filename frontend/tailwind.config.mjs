export default {
  theme: {
    extend: {
      colors: {
        canvas: 'var(--background)', surface: 'var(--card)', elevated: 'var(--elevated)',
        line: 'var(--border)', ink: 'var(--foreground)', quiet: 'var(--muted-foreground)',
        accent: 'var(--accent)', positive: 'var(--positive)', caution: 'var(--caution)', negative: 'var(--destructive)',
      },
      fontFamily: { sans: ['Inter Variable', 'system-ui', 'sans-serif'] },
      borderRadius: { panel: 'var(--radius)' },
      spacing: Object.fromEntries([4, 8, 12, 16, 24, 32, 48].map(size => [`space-${size}`, `var(--space-${size})`])),
      fontSize: Object.fromEntries([12, 14, 16, 20, 24, 32, 48].map(size => [`type-${size}`, `var(--type-${size})`])),
    },
  },
}
