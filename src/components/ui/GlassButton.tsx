import type {ButtonHTMLAttributes, ReactNode} from 'react';
import {Link, type LinkProps} from 'react-router-dom';
import {Loader2} from 'lucide-react';

export type GlassButtonVariant =
  'primary' | 'secondary' | 'ghost' | 'destructive';

interface BaseProps {
  variant?: GlassButtonVariant;
  loading?: boolean;
  className?: string;
  children: ReactNode;
}

export type GlassButtonAsButton = BaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & {
    to?: undefined;
  };

export type GlassButtonAsLink = BaseProps &
  Omit<LinkProps, 'className' | 'children'> & {
    to: string;
    disabled?: boolean;
  };

export type GlassButtonProps = GlassButtonAsButton | GlassButtonAsLink;

const BASE_CLASSES =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-button)] px-5 py-2.5 text-[0.9375rem] font-semibold transition-all duration-[var(--duration-fast)] ease-[var(--ease-standard)] select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

const VARIANT_CLASSES: Record<GlassButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#19d9f2] to-[#168bce] text-[#06101d] border border-[#57f1ff]/80 shadow-[0_10px_28px_-6px_rgba(25,217,242,0.5)] hover:brightness-110 active:scale-[0.99]',
  secondary:
    'glass-crystal text-[#f7fcff] hover:border-[#57f1ff]/70 hover:bg-[#19d9f2]/12',
  ghost:
    'bg-transparent text-[#b9d0e2] border border-transparent hover:text-[#f7fcff] hover:bg-white/6 hover:border-[#dcf7ff]/20',
  destructive:
    'bg-[#ff647c]/18 text-[#ffb8c3] border border-[#ff647c]/55 hover:bg-[#ff647c]/28 hover:text-[#f7fcff]',
};

export function GlassButton(props: GlassButtonProps) {
  const {
    variant = 'primary',
    loading = false,
    className = '',
    children,
    ...rest
  } = props;

  const classes =
    `${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`.trim();

  if ('to' in props && typeof props.to === 'string') {
    const {to, disabled, ...linkRest} = rest as Omit<
      GlassButtonAsLink,
      'variant' | 'loading' | 'className' | 'children'
    >;
    if (disabled || loading) {
      return (
        <span
          aria-disabled="true"
          className={`${classes} pointer-events-none opacity-50`}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          {children}
        </span>
      );
    }
    return (
      <Link to={to} className={classes} {...linkRest}>
        {children}
      </Link>
    );
  }

  const {
    type = 'button',
    disabled,
    ...buttonRest
  } = rest as Omit<
    GlassButtonAsButton,
    'variant' | 'loading' | 'className' | 'children'
  >;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...buttonRest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
