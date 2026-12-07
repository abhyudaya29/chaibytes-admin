export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const variant = compact ? 'Icon' : 'Horizontal';
  return <span className={`brand-logo ${compact ? 'brand-logo--icon' : ''}`}>
    <img src={`/chaibytes-logo/CB Final Variation PNG/CHAI BYTES ${variant} logo.png`} alt="ChaiBytes" />
  </span>;
}
