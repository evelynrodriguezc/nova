export default function Card({ children, className = '', ...props }) {
  return (
    <div className={`bg-surface border border-line rounded-md transition-colors duration-300 ${className}`} {...props}>
      {children}
    </div>
  )
}
