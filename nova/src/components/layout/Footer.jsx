const logoSrc = '/favicon.svg'

const FOOTER_LINKS = {
  Product: ['Features', 'Pricing', 'Changelog', 'Roadmap'],
  Company: ['About', 'Blog', 'Careers', 'Press'],
  Resources: ['Docs', 'API', 'Status', 'Community'],
  Legal: ['Privacy', 'Terms', 'Security', 'Cookies'],
}

const linkClass = 'text-xs text-fg-subtle hover:text-fg-muted transition-colors'

export default function Footer() {
  return (
    <footer className="border-t border-line bg-canvas py-8 sm:py-14 px-5 sm:px-6 transition-colors duration-300">
      <div className="max-w-7xl mx-auto">

        <div className="mb-6 md:hidden">
          <div className="flex items-center gap-2 mb-1.5">
            <img src={logoSrc} alt="Nova" className="w-6 h-6 shrink-0" />
            <span className="text-sm font-semibold text-fg">Nova</span>
          </div>
          <p className="text-xs leading-relaxed text-fg-subtle">The workspace that sees what your team misses.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-x-4 gap-y-6 md:gap-10 mb-7 md:mb-12">

          <div className="hidden md:block md:col-span-1">
            <div className="flex items-center gap-2 mb-2.5">
              <img src={logoSrc} alt="Nova" className="w-7 h-7 shrink-0" />
              <span className="text-sm font-semibold text-fg">Nova</span>
            </div>
            <p className="text-xs leading-relaxed max-w-[160px] text-fg-subtle">
              The workspace that sees what your team misses.
            </p>
          </div>

          {Object.entries(FOOTER_LINKS).map(([category, links]) => (
            <div key={category}>
              <p className="text-[10px] font-semibold mb-2 uppercase tracking-wider text-fg-muted">{category}</p>
              <ul className="space-y-1.5">
                {links.map(l => (
                  <li key={l}>
                    <a href="#" onClick={(e) => e.preventDefault()} className={linkClass}>{l}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-5 md:pt-8 border-t border-line-soft flex flex-col md:flex-row-reverse md:items-center md:justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-4">
            {['Twitter', 'GitHub', 'LinkedIn'].map(social => (
              <a key={social} href="#" onClick={(e) => e.preventDefault()} className={linkClass}>{social}</a>
            ))}
          </div>
          <p className="text-xs text-fg-subtle">© 2025 Nova, Inc. All rights reserved.</p>
        </div>

      </div>
    </footer>
  )
}
