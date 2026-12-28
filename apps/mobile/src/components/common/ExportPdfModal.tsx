import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { FileDown, X } from 'lucide-react-native';
import {
  normalizeMathText,
  type ArtboardData,
  type SubchapterDetail,
} from '@qbank/shared';
import { useTheme } from '../../contexts/ThemeContext';

export interface ExportPdfOptions {
  includeTheory: boolean;
  includeFormulas: boolean;
  includeQuestions: boolean;
  includeAnswers: boolean;
  includeSolutions: boolean;
  includeArtboards: boolean;
}

interface ExportPdfModalProps {
  visible: boolean;
  onClose: () => void;
  detail: SubchapterDetail;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function artboardToSvgString(data: ArtboardData | null): string {
  if (!data?.elements || data.elements.length === 0) return '';
  const elements = (data.elements as Record<string, any>[]).filter(
    (e) => e && !e.isDeleted
  );
  if (!elements.length) return '';

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expand = (x: number, y: number) => {
    if (typeof x !== 'number' || typeof y !== 'number') return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const el of elements) {
    const x = el.x || 0;
    const y = el.y || 0;
    const w = el.width || 0;
    const h = el.height || 0;
    if (Array.isArray(el.points) && el.points.length) {
      for (const p of el.points) expand(x + p[0], y + p[1]);
    } else {
      expand(x, y);
      expand(x + w, y + h);
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 300;
    maxY = 200;
  }
  const pad = 16;
  const vb = `${minX - pad} ${minY - pad} ${Math.max(40, maxX - minX + pad * 2)} ${Math.max(40, maxY - minY + pad * 2)}`;

  const parts: string[] = [];
  elements.forEach((el, idx) => {
    const stroke = el.strokeColor && el.strokeColor !== 'transparent' ? el.strokeColor : '#0F172A';
    const fill = el.backgroundColor && el.backgroundColor !== 'transparent' ? el.backgroundColor : 'none';
    const sw = el.strokeWidth || 2;
    const x = el.x || 0;
    const y = el.y || 0;
    const w = el.width || 0;
    const h = el.height || 0;
    const dash =
      el.strokeStyle === 'dashed'
        ? 'stroke-dasharray="6,4"'
        : el.strokeStyle === 'dotted'
          ? 'stroke-dasharray="2,4"'
          : '';

    if (el.type === 'rectangle') {
      parts.push(
        `<rect x="${x}" y="${y}" width="${Math.abs(w)}" height="${Math.abs(h)}" rx="${el.roundness ? 8 : 0}" stroke="${stroke}" fill="${fill}" stroke-width="${sw}" ${dash} />`
      );
    } else if (el.type === 'ellipse') {
      parts.push(
        `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${Math.abs(w / 2)}" ry="${Math.abs(h / 2)}" stroke="${stroke}" fill="${fill}" stroke-width="${sw}" ${dash} />`
      );
    } else if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') {
      const pts: number[][] =
        Array.isArray(el.points) && el.points.length ? el.points : [[0, 0], [w, h]];
      const d = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${x + p[0]} ${y + p[1]}`)
        .join(' ');
      const marker =
        el.type === 'arrow'
          ? `<defs><marker id="arr-${idx}" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="${stroke}"/></marker></defs>`
          : '';
      parts.push(
        `${marker}<path d="${d}" stroke="${stroke}" fill="none" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${dash} ${el.type === 'arrow' ? `marker-end="url(#arr-${idx})"` : ''} />`
      );
    } else if (el.type === 'text') {
      const fs = el.fontSize || 16;
      const lines = String(el.text || '').split('\n');
      lines.forEach((line, li) => {
        parts.push(
          `<text x="${x}" y="${y + fs + li * fs * 1.25}" fill="${stroke}" font-size="${fs}" font-family="sans-serif">${escapeHtml(line)}</text>`
        );
      });
    }
  });

  return `<div class="diagram"><svg viewBox="${vb}" style="max-width:100%;max-height:220px;display:block;margin:8px auto;">${parts.join('')}</svg></div>`;
}

function buildPdfHtml(detail: SubchapterDetail, opts: ExportPdfOptions): string {
  const { subchapter, theory, formulas, questions, chapterName, subjectName } = detail;

  const theoryBlock =
    opts.includeTheory && theory
      ? `<section class="section">
          <h2>Theory &amp; Concepts</h2>
          <div class="card math-content">${escapeHtml(normalizeMathText(theory.content)).replace(/\n/g, '<br/>')}</div>
          ${opts.includeArtboards ? artboardToSvgString(theory.artboard_data) : ''}
        </section>`
      : '';

  const formulasBlock =
    opts.includeFormulas && formulas.length > 0
      ? `<section class="section">
          <h2>Key Formulas</h2>
          ${formulas
            .map(
              (f) => `<div class="card formula">
                <div class="formula-name">${escapeHtml(f.name)}</div>
                <div class="math-content">$$${escapeHtml(f.latex)}$$</div>
                ${f.description ? `<p class="muted">${escapeHtml(f.description)}</p>` : ''}
              </div>`
            )
            .join('')}
        </section>`
      : '';

  const questionsBlock =
    opts.includeQuestions && questions.length > 0
      ? `<section class="section">
          <h2>Practice Questions (${questions.length})</h2>
          ${questions
            .map(
              (q) => `<div class="card q-card">
                <div class="q-header">
                  <span class="q-badge">Q${q.order}</span>
                  <span class="diff diff-${q.difficulty}">${q.difficulty.toUpperCase()}</span>
                </div>
                <div class="math-content">${escapeHtml(normalizeMathText(q.question_text)).replace(/\n/g, '<br/>')}</div>
                ${opts.includeArtboards ? artboardToSvgString(q.artboard_data) : ''}
                ${
                  opts.includeAnswers && q.answer_text
                    ? `<div class="answer"><strong>Answer:</strong> <span class="math-content">${escapeHtml(normalizeMathText(q.answer_text))}</span></div>`
                    : ''
                }
                ${
                  opts.includeSolutions && (q.solution_text || (opts.includeArtboards && q.solution_artboard_data))
                    ? `<div class="solution"><strong>Solution:</strong>${q.solution_text ? `<div class="math-content">${escapeHtml(normalizeMathText(q.solution_text)).replace(/\n/g, '<br/>')}</div>` : ''}${opts.includeArtboards ? artboardToSvgString(q.solution_artboard_data ?? null) : ''}</div>`
                    : ''
                }
              </div>`
            )
            .join('')}
        </section>`
      : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&family=Inter:wght@400;600;700&family=Poppins:wght@600;700&display=swap" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"></script>
  <style>
    @page { margin: 16mm; }
    body {
      font-family: Inter, "Hind Siliguri", sans-serif;
      color: #0F172A;
      font-size: 12.5px;
      line-height: 1.55;
      margin: 0;
    }
    header {
      border-bottom: 2px solid #0D9488;
      padding-bottom: 10px;
      margin-bottom: 18px;
    }
    .bread { font-size: 11px; color: #0F766E; font-weight: 700; text-transform: uppercase; }
    h1 { font-family: Poppins, "Hind Siliguri", sans-serif; font-size: 20px; margin: 4px 0 0; }
    h2 { font-family: Poppins, "Hind Siliguri", sans-serif; font-size: 15px; color: #0F766E; margin: 16px 0 8px; }
    .card {
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .q-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
    .q-badge { background: #0D9488; color: #FFF; font-weight: 700; font-size: 11px; padding: 2px 8px; border-radius: 5px; }
    .diff { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; }
    .diff-easy { background: #ECFDF5; color: #047857; }
    .diff-medium { background: #FFFBEB; color: #B45309; }
    .diff-hard { background: #FFF1F2; color: #BE123C; }
    .formula-name { font-weight: 700; margin-bottom: 4px; }
    .muted { color: #64748B; font-size: 11px; margin: 4px 0 0; }
    .answer { margin-top: 8px; padding: 8px; background: #ECFDF5; border-left: 3px solid #10B981; border-radius: 4px; }
    .solution { margin-top: 8px; padding: 8px; background: #FFFBEB; border-left: 3px solid #F59E0B; border-radius: 4px; }
    .diagram { margin: 8px 0; text-align: center; }
  </style>
</head>
<body>
  <header>
    <div class="bread">${escapeHtml(subjectName)} &bull; ${escapeHtml(chapterName)}</div>
    <h1>${escapeHtml(subchapter.name)}</h1>
  </header>
  ${theoryBlock}
  ${formulasBlock}
  ${questionsBlock}
  <script>
    if (typeof renderMathInElement === 'function') {
      renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false,
        strict: false
      });
    }
  </script>
</body>
</html>`;
}

export const ExportPdfModal: React.FC<ExportPdfModalProps> = ({
  visible,
  onClose,
  detail,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0
  );
  const [exporting, setExporting] = useState(false);
  const [options, setOptions] = useState<ExportPdfOptions>({
    includeTheory: true,
    includeFormulas: true,
    includeQuestions: true,
    includeAnswers: true,
    includeSolutions: false,
    includeArtboards: true,
  });

  const toggle = (key: keyof ExportPdfOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const html = buildPdfHtml(detail, options);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `${detail.subchapter.name} — QBank PDF`,
          UTI: 'com.adobe.pdf',
        });
      } else {
        await Print.printAsync({ html });
      }
      onClose();
    } catch (err) {
      Alert.alert(
        'PDF Export Failed',
        err instanceof Error ? err.message : 'Unable to generate PDF'
      );
    } finally {
      setExporting(false);
    }
  };

  const rows: { key: keyof ExportPdfOptions; label: string }[] = [
    { key: 'includeTheory', label: 'Theory & Concepts' },
    { key: 'includeFormulas', label: 'Key Formulas' },
    { key: 'includeQuestions', label: 'Practice Questions' },
    { key: 'includeAnswers', label: 'Answers' },
    { key: 'includeSolutions', label: 'Step-by-Step Solutions' },
    { key: 'includeArtboards', label: 'Diagrams (Artboards)' },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { paddingTop: topInset }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              paddingBottom: 18 + insets.bottom,
              paddingLeft: 18 + insets.left,
              paddingRight: 18 + insets.right,
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerLeft}>
              <FileDown size={20} color={colors.action} />
              <Text style={[styles.title, { color: colors.foreground }]}>Export Topic to PDF</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <X size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <View style={styles.optionsList}>
            {rows.map((r) => (
              <View key={r.key} style={[styles.optionRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.optionLabel, { color: colors.foreground }]}>{r.label}</Text>
                <Switch
                  value={options[r.key]}
                  onValueChange={() => toggle(r.key)}
                  trackColor={{ false: colors.muted, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}
          </View>

          <TouchableOpacity
            onPress={handleExport}
            disabled={exporting}
            activeOpacity={0.85}
            style={[
              styles.exportBtn,
              { backgroundColor: colors.action, opacity: exporting ? 0.7 : 1 },
            ]}
          >
            {exporting ? (
              <ActivityIndicator size="small" color={colors.actionForeground} />
            ) : (
              <>
                <FileDown size={18} color={colors.actionForeground} />
                <Text style={[styles.exportBtnText, { color: colors.actionForeground }]}>
                  Generate &amp; Share PDF
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 17, fontFamily: 'Poppins_700Bold' },
  optionsList: { gap: 4 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionLabel: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  exportBtn: {
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  exportBtnText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});
