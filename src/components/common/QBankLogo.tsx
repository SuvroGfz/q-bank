import React from 'react';
import { QBANK_LOGO_PATHS } from '@qbank/shared';

interface QBankLogoProps {
  size?: number;
  variant?: 'onGradient' | 'teal' | 'dark';
  className?: string;
}

/**
 * Official QBank brand mark: solid round Q with an open book cut out and amber dot tail.
 */
export const QBankLogo: React.FC<QBankLogoProps> = ({
  size = 24,
  variant = 'onGradient',
  className,
}) => {
  const qFill =
    variant === 'onGradient'
      ? '#FFFFFF'
      : variant === 'dark'
        ? '#2DD4BF'
        : '#0D9488';

  return (
    <svg
      role="img"
      aria-label="QBank logo"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
    >
      <path fillRule="evenodd" fill={qFill} d={QBANK_LOGO_PATHS.qPath} />
      <path fill="#F59E0B" d={QBANK_LOGO_PATHS.dotPath} />
    </svg>
  );
};
