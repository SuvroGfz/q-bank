import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { normalizeMathText } from '@qbank/shared';
import { useTheme } from '../../contexts/ThemeContext';

interface MathTextProps {
  children: string;
  fontSize?: number;
  centered?: boolean;
}

function buildMathHtml(
  normalizedText: string,
  opts: {
    textColor: string;
    mutedColor: string;
    codeBg: string;
    borderColor: string;
    fontSize: number;
    centered: boolean;
  }
): string {
  const escaped = JSON.stringify(normalizedText);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: transparent;
      color: ${opts.textColor};
      font-family: "Inter", "Hind Siliguri", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: ${opts.fontSize}px;
      line-height: 1.6;
      overflow-x: hidden;
      ${opts.centered ? 'text-align: center;' : ''}
    }
    #content > :first-child { margin-top: 0; }
    #content > :last-child { margin-bottom: 0; }
    p { margin: 6px 0; }
    ul, ol { margin: 6px 0; padding-left: 20px; }
    li { margin: 3px 0; }
    code {
      background: ${opts.codeBg};
      padding: 2px 5px;
      border-radius: 4px;
      font-size: 0.88em;
    }
    pre {
      background: ${opts.codeBg};
      padding: 10px;
      border-radius: 8px;
      overflow-x: auto;
    }
    blockquote {
      margin: 8px 0;
      padding-left: 12px;
      border-left: 3px solid ${opts.borderColor};
      color: ${opts.mutedColor};
    }
    table { border-collapse: collapse; width: 100%; margin: 8px 0; }
    th, td { border: 1px solid ${opts.borderColor}; padding: 6px 8px; text-align: left; }
    .katex-display {
      overflow-x: auto;
      overflow-y: hidden;
      padding: 4px 0;
      margin: 8px 0;
    }
  </style>
</head>
<body>
  <div id="content"></div>
  <script>
    (function() {
      var raw = ${escaped};
      var el = document.getElementById('content');

      // Protect $$...$$ and $...$ blocks before marked parses underscores/asterisks
      var mathBlocks = [];
      var protectedText = raw
        .replace(/\\$\\$([\\s\\S]*?)\\$\\$/g, function(m) {
          var id = '@@MATH_BLOCK_' + mathBlocks.length + '@@';
          mathBlocks.push(m);
          return id;
        })
        .replace(/\\$([^\\n$]+?)\\$/g, function(m) {
          var id = '@@MATH_INLINE_' + mathBlocks.length + '@@';
          mathBlocks.push(m);
          return id;
        });

      var html = typeof marked !== 'undefined'
        ? marked.parse(protectedText, { breaks: true })
        : protectedText.replace(/\\n/g, '<br/>');

      for (var i = 0; i < mathBlocks.length; i++) {
        html = html
          .replace('@@MATH_BLOCK_' + i + '@@', mathBlocks[i])
          .replace('@@MATH_INLINE_' + i + '@@', mathBlocks[i]);
      }

      el.innerHTML = html;

      if (typeof renderMathInElement === 'function') {
        renderMathInElement(el, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false }
          ],
          throwOnError: false,
          strict: false
        });
      }

      function sendHeight() {
        var h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, 24);
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(String(h));
        }
      }

      sendHeight();
      setTimeout(sendHeight, 120);
      setTimeout(sendHeight, 400);
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(sendHeight).observe(el);
      }
    })();
  </script>
</body>
</html>`;
}

export const MathText: React.FC<MathTextProps> = ({
  children,
  fontSize = 15,
  centered = false,
}) => {
  const { colors } = useTheme();
  const [height, setHeight] = useState(36);
  const [failed, setFailed] = useState(false);

  const normalized = useMemo(() => normalizeMathText(children || ''), [children]);

  const html = useMemo(
    () =>
      buildMathHtml(normalized, {
        textColor: colors.foreground,
        mutedColor: colors.mutedForeground,
        codeBg: colors.muted,
        borderColor: colors.border,
        fontSize,
        centered,
      }),
    [normalized, colors, fontSize, centered]
  );

  if (!normalized) return null;

  if (failed) {
    return (
      <Text style={[styles.fallback, { color: colors.foreground, fontSize }]}>
        {normalized}
      </Text>
    );
  }

  return (
    <View style={[styles.container, { height }]}>
      <WebView
        source={{ html }}
        originWhitelist={['*']}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        style={[styles.webview, { height }]}
        onMessage={(event) => {
          const parsed = Number(event.nativeEvent.data);
          if (!Number.isNaN(parsed) && parsed > 0) {
            setHeight(parsed + 4);
          }
        }}
        onError={() => setFailed(true)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
  },
  webview: {
    width: '100%',
    backgroundColor: 'transparent',
  },
  fallback: {
    lineHeight: 22,
  },
});
