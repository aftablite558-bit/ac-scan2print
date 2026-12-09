import type {ReactNode} from 'react';
import {AlertTriangle, CheckCircle2, Clock3, Info, XCircle} from 'lucide-react';

export type StatusTone = 'success' | 'cyan' | 'warning' | 'danger' | 'neutral';

export interface StatusBadgeProps {
  tone?: StatusTone;
  label: string;
  icon?: ReactNode;
  className?: string;
}

const TONE_STYLES: Record<StatusTone, string> = {
  success: 'bg-[#36d69a]/15 text-[#7ef2c5] border-[#36d69a]/45',
  cyan: 'bg-[#19d9f2]/15 text-[#8cf5ff] border-[#57f1ff]/45',
  warning: 'bg-[#ffbe55]/15 text-[#ffd996] border-[#ffbe55]/50',
  danger: 'bg-[#ff647c]/15 text-[#ffb2be] border-[#ff647c]/50',
  neutral: 'bg-[#dcf7ff]/10 text-[#b9d0e2] border-[#dcf7ff]/25',
};

function DefaultToneIcon({tone}: {tone: StatusTone}) {
  switch (tone) {
    case 'success':
      return (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      );
    case 'cyan':
      return <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'warning':
      return (
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      );
    case 'danger':
      return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'neutral':
      return <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

export function StatusBadge({
  tone = 'neutral',
  label,
  icon,
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-3 py-1 text-xs font-semibold tracking-wide ${TONE_STYLES[tone]} ${className}`.trim()}
    >
      {icon ?? <DefaultToneIcon tone={tone} />}
      <span>{label}</span>
    </span>
  );
}
