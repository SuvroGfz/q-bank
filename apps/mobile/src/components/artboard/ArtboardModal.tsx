import React, { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0
  );

  const html = useMemo(
    () => buildArtboardHtml(data, { isDark, interactive: true }),
    [data, isDark]
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.safe, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.headerOuter,
            {
              backgroundColor: colors.card,
              borderBottomColor: colors.border,
              paddingTop: topInset,
              paddingLeft: insets.left,
              paddingRight: insets.right,
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityLabel="Close diagram"
            >
              <X size={22} color={colors.foreground} />
            </TouchableOpacity>
          </View>
        </View>
        <View
          style={[
            styles.viewer,
            {
              paddingBottom: insets.bottom,
              paddingLeft: insets.left,
              paddingRight: insets.right,
            },
          ]}
        >
          <WebView
            source={{ html }}
            originWhitelist={['*']}
            scalesPageToFit
            builtInZoomControls
            displayZoomControls={false}
            style={styles.webview}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  headerOuter: {
    borderBottomWidth: 1,
  },
  header: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
    flex: 1,
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  viewer: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
