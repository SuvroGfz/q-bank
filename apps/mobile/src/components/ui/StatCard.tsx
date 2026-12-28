import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: number | string;
  subtext?: string;
  icon: LucideIcon;
  tone?: 'primary' | 'secondary' | 'accent';
  loading?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'primary',
  loading = false,
}) => {
  const { colors } = useTheme();
  const pulse = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (!loading) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [loading, pulse]);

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
          {loading ? (
            <>
              <Animated.View
                style={[
                  styles.valueSkeleton,
                  { backgroundColor: colors.muted, opacity: pulse },
                ]}
              />
              {subtext !== undefined ? (
                <Animated.View
                  style={[
                    styles.subSkeleton,
                    { backgroundColor: colors.muted, opacity: pulse },
                  ]}
                />
              ) : null}
            </>
          ) : (
            <>
              <Text style={[styles.value, { color: colors.foreground }]}>{value}</Text>
              {subtext ? (
                <Text style={[styles.subtext, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {subtext}
                </Text>
              ) : null}
            </>
          )}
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
  valueSkeleton: {
    height: 28,
    width: 64,
    borderRadius: 6,
    marginTop: 4,
  },
  subSkeleton: {
    height: 12,
    width: 112,
    borderRadius: 4,
    marginTop: 6,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
