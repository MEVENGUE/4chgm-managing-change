type Props = { size?: number; className?: string }

export default function LogoSymbol({ size = 36, className }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path fill="#244FF0" d="M1 27 16 3h10L11 27z"/>
      <path fill="#244FF0" d="M14 27 29 3h9L23 27z"/>
      <path fill="#1533AD" d="m23 27 9-14v23h-9z"/>
      <path fill="#537BFF" d="M1 27h37l-4 6H5z" transform="translate(0 -6)"/>
    </svg>
  )
}
