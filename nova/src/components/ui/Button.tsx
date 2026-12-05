import type { ButtonHTMLAttributes } from 'react'

const variants = {
  primary: 'bg-fg text-canvas hover:opacity-90',
  accent: 'bg-accent text-white font-semibold hover:bg-accent-hover shadow-[0_8px_24px_-8px_var(--glow)]',
  secondary: 'bg-surface text-fg ring-1 ring-line hover:bg-surface-2',
  ghost: 'text-fg-muted hover:text-fg hover:bg-surface-2',
}
const sizes = {
  sm: 'px-4 py-1.5 text-sm gap-1.5',
  md: 'px-5 py-2 text-sm gap-2',
  lg: 'px-6 py-3 text-[15px] gap-2',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

export default function Button({ children, variant = 'primary', size = 'md', className = '', ...props }: ButtonProps) {
  const base = 'press inline-flex items-center justify-center font-medium rounded-full cursor-pointer transition-colors duration-200'
  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  )
}
