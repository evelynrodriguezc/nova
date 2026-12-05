/** Section header: oversized condensed numeral printed behind the title, display title, live meta on the right. */
export default function SectionHeader({ index, title, lede, meta }) {
  return (
    <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pt-14">
      <span aria-hidden="true" className="section-num absolute left-[-6px] top-0">{index}</span>
      <div className="relative">
        <h2 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.05] text-fg">{title}</h2>
        {lede && <p className="text-fg-muted mt-2 max-w-lg text-[15px] leading-relaxed">{lede}</p>}
      </div>
      {meta && <p className="relative font-mono text-[12px] text-fg-subtle whitespace-nowrap md:pb-1">{meta}</p>}
    </div>
  )
}
