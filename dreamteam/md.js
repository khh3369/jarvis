/* 1인 AI 드림팀 — 가벼운 마크다운 렌더러 (표·소제목·목록·인용·굵게)
   API 응답을 그대로 innerHTML에 넣지 않도록 먼저 이스케이프한 뒤 문법만 해석합니다. */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function inlineMd(s) {
    return s
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function mdToHtml(src) {
    // 이스케이프한 뒤, 인용을 뜻하는 줄 첫머리의 '>'만 되돌립니다.
    var lines = esc(String(src || '')).replace(/\r\n/g, '\n').split('\n').map(function (l) {
      return l.replace(/^(\s*)&gt;/, '$1>');
    });
    var out = [], i = 0, buf = [];

    function flushPara() {
      if (!buf.length) return;
      out.push('<p>' + buf.map(inlineMd).join('<br>') + '</p>');
      buf.length = 0;
    }

    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*\|.*\|\s*$/.test(line)) {
        flushPara();
        var rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
        var cells = rows.map(function (r) {
          return r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
        });
        var head = cells[0], body = cells.slice(1);
        if (body.length && body[0].every(function (c) { return /^:?-{2,}:?$/.test(c); })) body.shift();
        var html = '<div class="tablewrap"><table>';
        if (head && head.length) {
          html += '<thead><tr>' + head.map(function (c) { return '<th>' + inlineMd(c) + '</th>'; }).join('') + '</tr></thead>';
        }
        html += '<tbody>' + body.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + inlineMd(c) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
        out.push(html);
        continue;
      }
      if (/^#{1,6}\s+/.test(line)) {
        flushPara();
        var lv = line.match(/^#+/)[0].length;
        var text = line.replace(/^#+\s+/, '');
        out.push(lv <= 2 ? '<h3>' + inlineMd(text) + '</h3>' : '<h4>' + inlineMd(text) + '</h4>');
        i++; continue;
      }
      if (/^>\s?/.test(line)) {
        flushPara();
        var q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
        out.push('<blockquote>' + q.map(inlineMd).join('<br>') + '</blockquote>');
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        flushPara();
        var items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; }
        out.push('<ul>' + items.map(function (t) { return '<li>' + inlineMd(t) + '</li>'; }).join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(line)) {
        flushPara();
        var oitems = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { oitems.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; }
        out.push('<ol>' + oitems.map(function (t) { return '<li>' + inlineMd(t) + '</li>'; }).join('') + '</ol>');
        continue;
      }
      if (!line.trim()) { flushPara(); i++; continue; }
      buf.push(line);
      i++;
    }
    flushPara();
    return out.join('');
  }

  var api = { mdToHtml: mdToHtml, inlineMd: inlineMd, esc: esc };
  root.DTMd = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
