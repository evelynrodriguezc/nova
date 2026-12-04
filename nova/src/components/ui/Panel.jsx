/** Hairline-bordered surface. The page is one dark instrument; panels are its gauges. */
export default function Panel({ children, className = '', ...props }) {
  return (
    <div className={`bg-surface border border-line rounded-md ${className}`} {...props}>
      {children}
    </div>
  )
}

export function PanelHeader({ children, className = '' }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-line-soft ${className}`}>
      {children}
    </div>
  )
}
