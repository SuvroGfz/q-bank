import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { QBANK_LOGO_PATHS, BRAND_COLORS } from '@qbank/shared';

interface QBankLogoProps {
  size?: number;
  variant?: 'onGradient' | 'teal' | 'dark';
}

/**
 * Official QBank brand mark: solid round Q with an open book cut out and amber dot tail.
 */
export const QBankLogo: React.FC<QBankLogoProps> = ({
  size = 24,
  variant = 'onGradient',
}) => {
  const qFill =
    variant === 'onGradient'
      ? '#FFFFFF'
      : variant === 'dark'
        ? '#2DD4BF'
        : BRAND_COLORS.teal;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path fillRule="evenodd" fill={qFill} d={QBANK_LOGO_PATHS.qPath} />
      <Path fill={BRAND_COLORS.amber} d={QBANK_LOGO_PATHS.dotPath} />
    </Svg>
  );
};
