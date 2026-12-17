import LogoSymbol from './LogoSymbol'

export default function LogoFull({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <span className={'brand-lockup ' + className}>
      <LogoSymbol size={compact ? 30 : 35} />
      <span className={compact ? 'sr-only' : undefined}>4CHGM</span>
    </span>
  )
}
