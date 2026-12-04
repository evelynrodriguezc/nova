export default function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center font-medium rounded-md transition-all duration-150 cursor-pointer active:scale-[0.97]'

  const variants = {
    primary: 'bg-fg text-canvas hover:opacity-90 shadow-sm',
    accent: 'bg-accent text-white font-semibold hover:bg-accent-hover shadow-sm shadow-accent/20',
    secondary: 'bg-surface text-fg border border-line hover:bg-surface-2 shadow-sm',
    ghost: 'text-fg-muted hover:text-fg hover:bg-surface-2',
  }

  const sizes = {
    sm: 'px-3.5 py-1.5 text-sm gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
    lg: 'px-6 py-2.5 text-[15px] gap-2',
  }

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  )
}
