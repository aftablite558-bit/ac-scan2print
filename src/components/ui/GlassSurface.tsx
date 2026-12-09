import type {HTMLAttributes, ReactNode} from 'react';

export type GlassVariant = 'crystal' | 'frosted' | 'smoked' | 'liquid-edge';

export interface GlassSurfaceProps extends HTMLAttributes<HTMLDivElement> {
  variant?: GlassVariant;
  as?: 'div' | 'section' | 'article' | 'aside';
  children: ReactNode;
}

const VARIANT_CLASSES: Record<GlassVariant, string> = {
  crystal: 'glass-crystal rounded-[var(--radius-card)]',
  frosted: 'glass-frosted rounded-[var(--radius-panel)]',
  smoked: 'glass-smoked rounded-[var(--radius-card)]',
  'liquid-edge': 'glass-liquid-edge rounded-[var(--radius-panel)]',
};

export function GlassSurface({
  variant = 'frosted',
  as = 'div',
  className = '',
  children,
  ...rest
}: GlassSurfaceProps) {
  const Tag = as;
  return (
    <Tag
      className={`${VARIANT_CLASSES[variant]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Tag>
  );
}
