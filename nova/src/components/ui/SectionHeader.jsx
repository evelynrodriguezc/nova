/** Numbered section header: mono index on the left, display title, optional live meta on the right. */
export default function SectionHeader({ index, label, title, lede, meta }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
      <div>
        <p className="font-mono text-[12px] text-fg-subtle mb-3 tracking-wide">
          {index} <span className="mx-1.5 text-line">/</span> {label}
        </p>
        <h2 className="font-display text-[28px] sm:text-[34px] font-semibold tracking-[-0.02em] leading-[1.05] text-fg">{title}</h2>
        {lede && <p className="text-fg-muted mt-2 max-w-lg text-[15px] leading-relaxed">{lede}</p>}
      </div>
      {meta && <p className="font-mono text-[12px] text-fg-subtle whitespace-nowrap md:pb-1">{meta}</p>}
    </div>
  )
}
