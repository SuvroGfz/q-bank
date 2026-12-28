import React, { useState } from 'react';
import { View, TouchableOpacity, Share, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Copy, Check, Share2 } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { buildShareUrl } from '../../lib/links';

interface ShareLinkActionsProps {
  path: string;
  label: string;
  size?: number;
}

/**
 * Compact Copy + Share icon pair for Subjects, Chapters, Topics, and Questions.
 */
export const ShareLinkActions: React.FC<ShareLinkActionsProps> = ({
  path,
  label,
  size = 16,
}) => {
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);

  const shareUrl = buildShareUrl(path);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${label} on QBank: ${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <View style={styles.row}>
      <TouchableOpacity
        onPress={handleCopy}
        hitSlop={8}
        style={styles.iconBtn}
        accessibilityLabel={`Copy link to ${label}`}
      >
        {copied ? (
          <Check size={size} color="#10B981" />
        ) : (
          <Copy size={size} color={colors.mutedForeground} />
        )}
      </TouchableOpacity>
      <TouchableOpacity
        onPress={handleShare}
        hitSlop={8}
        style={styles.iconBtn}
        accessibilityLabel={`Share ${label}`}
      >
        <Share2 size={size} color={colors.mutedForeground} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    padding: 4,
  },
});
