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
    },
  },
}
