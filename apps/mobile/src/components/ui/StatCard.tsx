import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: number | string;
  subtext?: string;
  icon: LucideIcon;
  tone?: 'primary' | 'secondary' | 'accent';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'primary',
}) => {
  const { colors } = useTheme();

  const iconColor =
    tone === 'secondary'
      ? colors.secondary
      : tone === 'accent'
        ? colors.primary
        : colors.primary;

  const iconBg =
    tone === 'secondary'
      ? 'rgba(245, 158, 11, 0.14)'
      : 'rgba(13, 148, 136, 0.14)';

  return (
    <Card style={styles.container}>
      <View style={styles.row}>
        <View style={styles.textWrap}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
          <Text style={[styles.value, { color: colors.foreground }]}>{value}</Text>
          {subtext ? (
            <Text style={[styles.subtext, { color: colors.mutedForeground }]} numberOfLines={1}>
              {subtext}
            </Text>
          ) : null}
        </View>
        <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
          <Icon size={22} color={iconColor} />
        </View>
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  value: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 2,
  },
  subtext: {
    fontSize: 12,
    marginTop: 2,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
