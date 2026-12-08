import React, { useMemo } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import { WebView } from 'react-native-webview';
import { X } from 'lucide-react-native';
import type { ArtboardData } from '@qbank/shared';
import { useTheme } from '../../contexts/ThemeContext';
import { buildArtboardHtml } from './ArtboardSvgHtml';

interface ArtboardModalProps {
  visible: boolean;
  onClose: () => void;
  data: ArtboardData;
  title?: string;
}

export const ArtboardModal: React.FC<ArtboardModalProps> = ({
  visible,
  onClose,
  data,
  title = 'Diagram',
}) => {
  const { isDark, colors } = useTheme();

  const html = useMemo(
    () => buildArtboardHtml(data, { isDark, interactive: true }),
    [data, isDark]
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
            {title}
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <X size={22} color={colors.foreground} />
          </TouchableOpacity>
        </View>
        <View style={styles.viewer}>
          <WebView
            source={{ html }}
            originWhitelist={['*']}
            scalesPageToFit
            builtInZoomControls
            displayZoomControls={false}
            style={styles.webview}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    height: 54,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  closeBtn: {
    padding: 6,
  },
  viewer: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
