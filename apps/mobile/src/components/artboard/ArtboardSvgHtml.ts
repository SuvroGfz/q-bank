import type { ArtboardData } from '@qbank/shared';

/**
 * Generates a standalone HTML document that renders Excalidraw ArtboardData
 * as crisp SVG inside a React Native WebView (supporting rectangles, ellipses,
 * diamonds, lines, arrows, freedraw, and text).
 */
export function buildArtboardHtml(
  data: ArtboardData,
  options: { isDark: boolean; interactive: boolean }
): string {
  const payload = JSON.stringify(data || { elements: [] });
  const bg = options.isDark ? '#121212' : '#FFFFFF';
  const defaultStroke = options.isDark ? '#F8FAFC' : '#0F172A';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=${options.interactive ? '5.0' : '1.0'}, user-scalable=${options.interactive ? 'yes' : 'no'}" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: ${bg};
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: ${options.interactive ? 'auto' : 'hidden'};
    }
    svg {
      width: 100%;
      height: 100%;
      max-width: 100%;
      max-height: 100%;
      display: block;
    }
  </style>
</head>
<body>
  <svg id="canvas" xmlns="http://www.w3.org/2000/svg"></svg>
  <script>
    (function() {
      var data = ${payload};
      var isDark = ${options.isDark ? 'true' : 'false'};
      var defaultStroke = "${defaultStroke}";
      var elements = Array.isArray(data.elements) ? data.elements.filter(function(e) { return e && !e.isDeleted; }) : [];
      var svg = document.getElementById('canvas');

      if (!elements.length) {
        svg.setAttribute('viewBox', '0 0 200 100');
        return;
      }

      function mapColor(c, isBg) {
        if (!c || c === 'transparent') return 'none';
        if (isDark && (c === '#000000' || c === '#1e1e1e' || c === '#0f172a')) return '#F8FAFC';
        if (isDark && (c === '#ffffff' || c === '#fff')) return isBg ? '#1E293B' : '#F8FAFC';
        return c;
      }

      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      function expand(x, y) {
        if (typeof x !== 'number' || typeof y !== 'number') return;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }

      elements.forEach(function(el) {
        var x = el.x || 0, y = el.y || 0;
        var w = el.width || 0, h = el.height || 0;
        if (Array.isArray(el.points) && el.points.length) {
          el.points.forEach(function(p) { expand(x + p[0], y + p[1]); });
        } else {
          expand(x, y);
          expand(x + w, y + h);
          if (el.type === 'text' && !w) {
            expand(x + (el.text ? el.text.length * 10 : 80), y + 24);
          }
        }
      });

      var pad = 20;
      if (!isFinite(minX)) { minX = 0; minY = 0; maxX = 300; maxY = 200; }
      var vbX = minX - pad;
      var vbY = minY - pad;
      var vbW = Math.max(40, (maxX - minX) + pad * 2);
      var vbH = Math.max(40, (maxY - minY) + pad * 2);
      svg.setAttribute('viewBox', vbX + ' ' + vbY + ' ' + vbW + ' ' + vbH);

      var defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      svg.appendChild(defs);

      function addEl(tag, attrs) {
        var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        Object.keys(attrs).forEach(function(k) {
          if (attrs[k] !== undefined && attrs[k] !== null) {
            node.setAttribute(k, String(attrs[k]));
          }
        });
        svg.appendChild(node);
        return node;
      }

      elements.forEach(function(el, idx) {
        var stroke = el.strokeColor ? mapColor(el.strokeColor, false) : defaultStroke;
        var fill = el.backgroundColor ? mapColor(el.backgroundColor, true) : 'none';
        var sw = el.strokeWidth || 2;
        var opacity = typeof el.opacity === 'number' ? el.opacity / 100 : 1;
        var dash = el.strokeStyle === 'dashed' ? '6,4' : el.strokeStyle === 'dotted' ? '2,4' : undefined;
        var x = el.x || 0, y = el.y || 0, w = el.width || 0, h = el.height || 0;

        if (el.type === 'rectangle') {
          addEl('rect', {
            x: x, y: y, width: Math.abs(w), height: Math.abs(h),
            rx: el.roundness ? 8 : 0,
            stroke: stroke, fill: fill, 'stroke-width': sw, opacity: opacity, 'stroke-dasharray': dash
          });
        } else if (el.type === 'ellipse') {
          addEl('ellipse', {
            cx: x + w / 2, cy: y + h / 2, rx: Math.abs(w / 2), ry: Math.abs(h / 2),
            stroke: stroke, fill: fill, 'stroke-width': sw, opacity: opacity, 'stroke-dasharray': dash
          });
        } else if (el.type === 'diamond') {
          var pts = [
            (x + w / 2) + ',' + y,
            (x + w) + ',' + (y + h / 2),
            (x + w / 2) + ',' + (y + h),
            x + ',' + (y + h / 2)
          ].join(' ');
          addEl('polygon', {
            points: pts, stroke: stroke, fill: fill, 'stroke-width': sw, opacity: opacity, 'stroke-dasharray': dash
          });
        } else if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') {
          var points = Array.isArray(el.points) && el.points.length ? el.points : [[0, 0], [w, h]];
          var d = points.map(function(p, i) {
            return (i === 0 ? 'M' : 'L') + (x + p[0]) + ' ' + (y + p[1]);
          }).join(' ');
          var markerEnd = undefined;
          if (el.type === 'arrow') {
            var mid = 'arrow-' + idx;
            var marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
            marker.setAttribute('id', mid);
            marker.setAttribute('markerWidth', '10');
            marker.setAttribute('markerHeight', '10');
            marker.setAttribute('refX', '8');
            marker.setAttribute('refY', '3');
            marker.setAttribute('orient', 'auto');
            var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M0,0 L0,6 L9,3 z');
            path.setAttribute('fill', stroke);
            marker.appendChild(path);
            defs.appendChild(marker);
            markerEnd = 'url(#' + mid + ')';
          }
          addEl('path', {
            d: d, stroke: stroke, fill: 'none', 'stroke-width': sw, opacity: opacity,
            'stroke-linecap': 'round', 'stroke-linejoin': 'round',
            'stroke-dasharray': dash, 'marker-end': markerEnd
          });
        } else if (el.type === 'text') {
          var fs = el.fontSize || 16;
          var lines = String(el.text || '').split('\\n');
          lines.forEach(function(line, li) {
            var t = addEl('text', {
              x: x, y: y + fs + li * (fs * 1.25),
              fill: stroke, 'font-size': fs,
              'font-family': 'sans-serif', opacity: opacity
            });
            t.textContent = line;
          });
        }
      });
    })();
  </script>
</body>
</html>`;
}
