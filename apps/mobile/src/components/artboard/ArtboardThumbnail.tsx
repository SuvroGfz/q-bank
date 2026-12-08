import React, { useMemo } from 'react';
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { Maximize2 } from 'lucide-react-native';
import type { ArtboardData } from '@qbank/shared';
import { useTheme } from '../../contexts/ThemeContext';
import { buildArtboardHtml } from './ArtboardSvgHtml';

interface ArtboardThumbnailProps {
  data: ArtboardData;
  onPress: () => void;
}

export const ArtboardThumbnail: React.FC<ArtboardThumbnailProps> = ({ data, onPress }) => {
  const { isDark, colors } = useTheme();

  const html = useMemo(
    () => buildArtboardHtml(data, { isDark, interactive: false }),
    [data, isDark]
  );

  if (!data?.elements || data.elements.length === 0) return null;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[
        styles.container,
        {
          borderColor: colors.border,
          backgroundColor: isDark ? '#121212' : '#FFFFFF',
        },
      ]}
    >
      <View pointerEvents="none" style={styles.previewWrap}>
        <WebView
          source={{ html }}
          originWhitelist={['*']}
          scrollEnabled={false}
          style={styles.webview}
        />
      </View>
      <View style={[styles.badge, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Maximize2 size={12} color={colors.primary} />
        <Text style={[styles.badgeText, { color: colors.foreground }]}>Tap to zoom</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  previewWrap: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  badge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
