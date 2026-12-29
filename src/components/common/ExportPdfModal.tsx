import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  FileDown,
  ClipboardList,
  BookOpenCheck,
  Check,
} from 'lucide-react';
import { Button } from '../ui/Button';

export interface ExportPdfOptions {
  includeTheory: boolean;
  includeFormulas: boolean;
  includeAnswers: boolean;
  includeSolutions: boolean;
  includeArtboards: boolean;
}

interface ExportPdfModalProps {
  open: boolean;
  onClose: () => void;
  onExport: (options: ExportPdfOptions) => void;
  topicName: string;
  isSingleQuestion?: boolean;
  hasTheory?: boolean;
  hasFormulas?: boolean;
  questionCount: number;
}

/**
 * Miniature SVG page preview that dynamically reflects which sections
 * will be included in the exported PDF.
 */
const PdfMiniPreview: React.FC<{
  options: ExportPdfOptions;
  isSingleQuestion?: boolean;
}> = ({ options, isSingleQuestion }) => {
  const showTheory = !isSingleQuestion && options.includeTheory;
  const showFormulas = !isSingleQuestion && options.includeFormulas;

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3 flex flex-col items-center gap-2">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Page Preview
      </span>
      <svg
        viewBox="0 0 140 185"
        className="w-32 h-auto rounded-md border border-border bg-white shadow-sm"
        aria-label="PDF layout preview"
      >
        {/* Top title bar */}
        <rect x="12" y="12" width="76" height="6" rx="2" fill="#0f172a" />
        <rect x="12" y="21" width="48" height="3" rx="1.5" fill="#94a3b8" />
        <line x1="12" y1="29" x2="128" y2="29" stroke="#e2e8f0" strokeWidth="1" />

        {/* Theory block */}
        {showTheory && (
          <g>
            <rect x="12" y="34" width="32" height="3.5" rx="1" fill="#f59e0b" />
            <rect x="12" y="40" width="116" height="16" rx="3" fill="#fffbeb" stroke="#fde68a" strokeWidth="0.7" />
            <rect x="17" y="44" width="95" height="2.5" rx="1" fill="#cbd5e1" />
            <rect x="17" y="49" width="78" height="2.5" rx="1" fill="#cbd5e1" />
          </g>
        )}

        {/* Formulas block */}
        {showFormulas && (
          <g transform={`translate(0, ${showTheory ? 0 : -26})`}>
            <rect x="12" y="61" width="34" height="3.5" rx="1" fill="#3b82f6" />
            <rect x="12" y="67" width="56" height="14" rx="2.5" fill="#eff6ff" stroke="#bfdbfe" strokeWidth="0.7" />
            <rect x="72" y="67" width="56" height="14" rx="2.5" fill="#eff6ff" stroke="#bfdbfe" strokeWidth="0.7" />
            <rect x="24" y="72.5" width="32" height="3" rx="1" fill="#93c5fd" />
            <rect x="84" y="72.5" width="32" height="3" rx="1" fill="#93c5fd" />
          </g>
        )}

        {/* Question Card */}
        {(() => {
          const offset =
            (showTheory ? 0 : -26) + (showFormulas ? 0 : -24);
          return (
            <g transform={`translate(0, ${offset})`}>
              <rect x="12" y="87" width="116" height={
                34 +
                (options.includeArtboards ? 20 : 0) +
                (options.includeAnswers ? 14 : 0) +
                (options.includeSolutions ? 18 : 0)
              } rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />

              {/* Q badge + question lines */}
              <rect x="18" y="93" width="14" height="8" rx="2" fill="#0d9488" />
              <rect x="36" y="95" width="84" height="3" rx="1" fill="#334155" />
              <rect x="18" y="105" width="102" height="2.5" rx="1" fill="#94a3b8" />
              <rect x="18" y="110" width="80" height="2.5" rx="1" fill="#94a3b8" />

              {/* Artboard diagram preview */}
              {options.includeArtboards && (
                <g>
                  <rect x="18" y="117" width="104" height="16" rx="2.5" fill="#ffffff" stroke="#cbd5e1" strokeDasharray="2 1.5" strokeWidth="0.7" />
                  <line x1="30" y1="128" x2="60" y2="121" stroke="#ef4444" strokeWidth="1.2" />
                  <line x1="30" y1="128" x2="72" y2="128" stroke="#3b82f6" strokeWidth="1.2" />
                  <circle cx="30" cy="128" r="1.5" fill="#0f172a" />
                </g>
              )}

              {/* Answer block */}
              {options.includeAnswers && (
                <g transform={`translate(0, ${options.includeArtboards ? 0 : -20})`}>
                  <rect x="18" y="137" width="104" height="11" rx="2" fill="#ecfdf5" stroke="#a7f3d0" strokeWidth="0.7" />
                  <rect x="23" y="141" width="60" height="2.5" rx="1" fill="#10b981" />
                </g>
              )}

              {/* Solution block */}
              {options.includeSolutions && (
                <g
                  transform={`translate(0, ${
                    (options.includeArtboards ? 0 : -20) +
                    (options.includeAnswers ? 0 : -14)
                  })`}
                >
                  <rect x="18" y="151" width="104" height="15" rx="2" fill="#fffbeb" stroke="#fde68a" strokeWidth="0.7" />
                  <rect x="23" y="155" width="84" height="2.2" rx="1" fill="#f59e0b" />
                  <rect x="23" y="160" width="68" height="2.2" rx="1" fill="#cbd5e1" />
                </g>
              )}
            </g>
          );
        })()}
      </svg>
      <p className="text-[11px] text-center text-muted-foreground leading-tight">
        {options.includeAnswers || options.includeSolutions
          ? 'Study Guide layout'
          : 'Worksheet layout'}
      </p>
    </div>
  );
};

export const ExportPdfModal: React.FC<ExportPdfModalProps> = ({
  open,
  onClose,
  onExport,
  topicName,
  isSingleQuestion = false,
  hasTheory = true,
  hasFormulas = true,
  questionCount,
}) => {
  const [options, setOptions] = React.useState<ExportPdfOptions>({
    includeTheory: true,
    includeFormulas: true,
    includeAnswers: false,
    includeSolutions: false,
    includeArtboards: true,
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const applyWorksheetPreset = () => {
    setOptions({
      includeTheory: false,
      includeFormulas: false,
      includeAnswers: false,
      includeSolutions: false,
      includeArtboards: true,
    });
  };

  const applyStudyGuidePreset = () => {
    setOptions({
      includeTheory: true,
      includeFormulas: true,
      includeAnswers: true,
      includeSolutions: true,
      includeArtboards: true,
    });
  };

  const isWorksheet =
    !options.includeAnswers &&
    !options.includeSolutions &&
    (isSingleQuestion || (!options.includeTheory && !options.includeFormulas));

  const isStudyGuide =
    options.includeAnswers &&
    options.includeSolutions &&
    (isSingleQuestion || (options.includeTheory && options.includeFormulas));

  const toggle = (key: keyof ExportPdfOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          <motion.div
            className="relative z-10 flex max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 px-6 py-4 border-b border-border">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <FileDown className="h-4 w-4 text-primary" />
                  Export to PDF
                </h2>
                <p className="text-xs text-muted-foreground truncate max-w-md">
                  {topicName} · {questionCount} question{questionCount !== 1 ? 's' : ''}
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                aria-label="Close export modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="min-h-0 overflow-y-auto p-6 space-y-5">
              {/* Two Preset Mode Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={applyWorksheetPreset}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isWorksheet
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <ClipboardList className="h-3.5 w-3.5 text-primary" />
                      Practice Worksheet
                    </span>
                    {isWorksheet && <Check className="h-3.5 w-3.5 text-primary" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Questions &amp; diagrams only. Best for self-testing or printing an exam sheet.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={applyStudyGuidePreset}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isStudyGuide
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <BookOpenCheck className="h-3.5 w-3.5 text-emerald-500" />
                      Study Guide
                    </span>
                    {isStudyGuide && <Check className="h-3.5 w-3.5 text-primary" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Includes Theory, Key Formulas, Answers &amp; Step-by-Step Solutions.
                  </p>
                </button>
              </div>

              {/* Checkboxes + Live SVG Mini-Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-center">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Customize Sections
                  </p>

                  {!isSingleQuestion && hasTheory && (
                    <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={options.includeTheory}
                        onChange={() => toggle('includeTheory')}
                        className="rounded border-border accent-primary h-4 w-4"
                      />
                      <span>Theory &amp; Concepts</span>
                    </label>
                  )}

                  {!isSingleQuestion && hasFormulas && (
                    <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={options.includeFormulas}
                        onChange={() => toggle('includeFormulas')}
                        className="rounded border-border accent-primary h-4 w-4"
                      />
                      <span>Key Formulas</span>
                    </label>
                  )}

                  <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={options.includeArtboards}
                      onChange={() => toggle('includeArtboards')}
                      className="rounded border-border accent-primary h-4 w-4"
                    />
                    <span>Artboard Diagrams</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={options.includeAnswers}
                      onChange={() => toggle('includeAnswers')}
                      className="rounded border-border accent-primary h-4 w-4"
                    />
                    <span>Include Answers</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={options.includeSolutions}
                      onChange={() => toggle('includeSolutions')}
                      className="rounded border-border accent-primary h-4 w-4"
                    />
                    <span>Include Step-by-Step Solutions</span>
                  </label>
                </div>

                <PdfMiniPreview options={options} isSingleQuestion={isSingleQuestion} />
              </div>

              <p className="text-[11px] text-muted-foreground">
                Your browser&apos;s print dialog will open — select <strong>Save as PDF</strong> as the destination for crisp Bangla text, KaTeX formulas, and vector diagrams.
              </p>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-muted/20">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onExport(options)}
                className="gap-1.5"
              >
                <FileDown className="h-4 w-4" />
                Save as PDF
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
