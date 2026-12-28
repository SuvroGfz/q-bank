import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import {
  Eye,
  EyeOff,
  Lightbulb,
  Copy,
  Check,
  ExternalLink,
  Share2,
} from 'lucide-react-native';
import type { QuestionRow } from '@qbank/shared';
import { useTheme } from '../../contexts/ThemeContext';
import { Card } from '../ui/Card';
import { DifficultyBadge } from '../common/DifficultyBadge';
import { MathText } from '../common/MathText';
import { ArtboardThumbnail } from '../artboard/ArtboardThumbnail';
import { ArtboardModal } from '../artboard/ArtboardModal';
import { buildShareUrl } from '../../lib/links';

interface QuestionItemProps {
  question: QuestionRow;
  subjectSlug: string;
  chapterSlug: string;
  subchapterSlug: string;
  isFocused?: boolean;
}

export const QuestionItem: React.FC<QuestionItemProps> = ({
  question,
  subjectSlug,
  chapterSlug,
  subchapterSlug,
  isFocused = false,
}) => {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const [showAnswer, setShowAnswer] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [copied, setCopied] = useState(false);
  const [artboardOpen, setArtboardOpen] = useState(false);
  const [solutionArtboardOpen, setSolutionArtboardOpen] = useState(false);

  const hasSolution = Boolean(question.solution_text || question.solution_artboard_data);
  const questionPath = `/subjects/${subjectSlug}/${chapterSlug}/${subchapterSlug}/q/${question.order}`;
  const shareUrl = buildShareUrl(questionPath);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out Q${question.order} on QBank: ${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <Card
      style={
        isFocused
          ? { borderColor: colors.primary, borderWidth: 1.5 }
          : undefined
      }
    >
      {/* Top row: Q number + Difficulty + Actions */}
      <View style={styles.topRow}>
        <View style={styles.leftBadges}>
          <View style={[styles.qBadge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.qBadgeText, { color: colors.primaryForeground }]}>
              Q{question.order}
            </Text>
          </View>
          <DifficultyBadge difficulty={question.difficulty} />
        </View>

        <View style={styles.actionsRow}>
          {!isFocused && (
            <TouchableOpacity
              onPress={() => router.push(questionPath as never)}
              style={styles.iconBtn}
              hitSlop={8}
            >
              <ExternalLink size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleCopy} style={styles.iconBtn} hitSlop={8}>
            {copied ? (
              <Check size={16} color="#10B981" />
            ) : (
              <Copy size={16} color={colors.mutedForeground} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.iconBtn} hitSlop={8}>
            <Share2 size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Question text */}
      <View style={styles.body}>
        <MathText>{question.question_text}</MathText>
      </View>

      {/* Artboard diagram */}
      {question.artboard_data ? (
        <View style={styles.artboardWrap}>
          <ArtboardThumbnail
            data={question.artboard_data}
            onPress={() => setArtboardOpen(true)}
          />
          <ArtboardModal
            visible={artboardOpen}
            onClose={() => setArtboardOpen(false)}
            data={question.artboard_data}
            title={`Q${question.order} — Diagram`}
          />
        </View>
      ) : null}

      {/* Tags */}
      {question.tags && question.tags.length > 0 ? (
        <View style={styles.tagsRow}>
          {question.tags.map((tag) => (
            <View
              key={tag}
              style={[
                styles.tagChip,
                { backgroundColor: colors.muted, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.tagText, { color: colors.mutedForeground }]}>{tag}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Answer / Solution toggles */}
      {(question.answer_text || hasSolution) ? (
        <View style={[styles.toggleBar, { borderTopColor: colors.border }]}>
          {question.answer_text ? (
            <TouchableOpacity
              onPress={() => setShowAnswer((v) => !v)}
              activeOpacity={0.8}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor: showAnswer ? colors.success : 'transparent',
                  borderColor: showAnswer ? colors.success : colors.border,
                },
              ]}
            >
              {showAnswer ? (
                <EyeOff size={15} color="#FFFFFF" />
              ) : (
                <Eye size={15} color={colors.successText} />
              )}
              <Text
                style={[
                  styles.toggleText,
                  { color: showAnswer ? '#FFFFFF' : colors.successText },
                ]}
              >
                {showAnswer ? 'Hide Answer' : 'Show Answer'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {hasSolution ? (
            <TouchableOpacity
              onPress={() => setShowSolution((v) => !v)}
              activeOpacity={0.8}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor: showSolution ? colors.warning : 'transparent',
                  borderColor: showSolution ? colors.warning : colors.border,
                },
              ]}
            >
              <Lightbulb
                size={15}
                color={showSolution ? '#0F172A' : colors.warningText}
              />
              <Text
                style={[
                  styles.toggleText,
                  { color: showSolution ? '#0F172A' : colors.warningText },
                ]}
              >
                {showSolution ? 'Hide Solution' : 'Show Solution'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Expanded Answer */}
      {showAnswer && question.answer_text ? (
        <View
          style={[
            styles.panel,
            {
              backgroundColor: colors.successTint,
              borderColor: isDark ? 'rgba(52, 211, 153, 0.35)' : 'rgba(16, 185, 129, 0.25)',
            },
          ]}
        >
          <Text style={[styles.panelLabel, { color: colors.successText }]}>
            Answer
          </Text>
          <MathText>{question.answer_text}</MathText>
        </View>
      ) : null}

      {/* Expanded Solution */}
      {showSolution && hasSolution ? (
        <View
          style={[
            styles.panel,
            {
              backgroundColor: colors.warningTint,
              borderColor: isDark ? 'rgba(251, 191, 36, 0.35)' : 'rgba(245, 158, 11, 0.25)',
            },
          ]}
        >
          <Text style={[styles.panelLabel, { color: colors.warningText }]}>
            Step-by-Step Solution
          </Text>
          {question.solution_text ? (
            <MathText>{question.solution_text}</MathText>
          ) : null}
          {question.solution_artboard_data ? (
            <View style={styles.artboardWrap}>
              <ArtboardThumbnail
                data={question.solution_artboard_data}
                onPress={() => setSolutionArtboardOpen(true)}
              />
              <ArtboardModal
                visible={solutionArtboardOpen}
                onClose={() => setSolutionArtboardOpen(false)}
                data={question.solution_artboard_data}
                title={`Q${question.order} — Solution Diagram`}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  qBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    padding: 4,
  },
  body: {
    marginTop: 12,
  },
  artboardWrap: {
    marginTop: 12,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  tagChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '500',
  },
  toggleBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  panel: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  panelLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
