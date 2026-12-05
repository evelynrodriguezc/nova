/** Section header: display title, short lede, live meta on the right. */
import type { ReactNode } from 'react'

interface SectionHeaderProps { title: ReactNode; lede?: ReactNode; meta?: ReactNode }

export default function SectionHeader({ title, lede, meta }: SectionHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-4 mb-4 sm:mb-10">
      <div>
        <h2 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.05] text-fg">{title}</h2>
        {lede && <p className="text-fg-muted mt-2 max-w-lg text-[15px] leading-relaxed">{lede}</p>}
      </div>
      {meta && <p className="text-[13px] text-fg-subtle whitespace-nowrap md:pb-1 tabular-nums">{meta}</p>}
    </div>
  )
}
