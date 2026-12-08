import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DIFFICULTY_META, type Difficulty } from '@qbank/shared';
import { useTheme } from '../../contexts/ThemeContext';

interface DifficultyBadgeProps {
  difficulty: Difficulty;
}

export const DifficultyBadge: React.FC<DifficultyBadgeProps> = ({ difficulty }) => {
  const { isDark } = useTheme();
  const meta = DIFFICULTY_META[difficulty] || DIFFICULTY_META.medium;

  const backgroundColor = isDark ? meta.darkBg : meta.lightBg;
  const color = isDark ? meta.darkText : meta.lightText;
  const borderColor = isDark ? meta.darkBorder : meta.lightBorder;

  return (
    <View style={[styles.badge, { backgroundColor, borderColor }]}>
      <Text style={[styles.text, { color }]}>{meta.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
  },
});
