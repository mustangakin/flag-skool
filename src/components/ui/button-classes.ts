/**
 * Button styling shared by <Button> and by links that should look like buttons
 * (`<Link className={buttonClasses({ variant: 'secondary' })}>`). Server-safe.
 *
 * Three visual variants plus a quiet destructive one. One primary per view.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-fg hover:bg-accent-hover',
  secondary: 'border border-border-strong bg-surface text-fg hover:bg-surface-2',
  ghost: 'bg-transparent text-fg-muted hover:bg-surface-2 hover:text-fg',
  danger: 'bg-danger/10 text-danger hover:bg-danger/15',
}

// 36 / 44 / 52px. 44 is the touch default; md tightens to 40 on desktop.
const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm',
  md: 'h-11 px-5 text-sm md:h-10',
  lg: 'h-13 px-6 text-base',
}

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-card font-semibold ' +
  'transition-[background-color,color,border-color,transform] duration-120 ease-out active:scale-[0.98] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
  'disabled:pointer-events-none disabled:opacity-50'

export function buttonClasses({
  variant = 'primary',
  size = 'md',
}: { variant?: ButtonVariant; size?: ButtonSize } = {}): string {
  return `${base} ${variantClasses[variant]} ${sizeClasses[size]}`
}
