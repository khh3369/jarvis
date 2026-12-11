/* =========================================================
   알파 에이전트 — 🔍 앱 분해 (APK 정적 분석 · 기기 안에서만)
   ZIP → AndroidManifest(AXML) → classes*.dex → assets 코드
   외부 서버로 파일을 보내지 않고, 형식(ZIP/AXML/DEX) 사양대로
   브라우저·WebView에서 직접 읽습니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc && doc.getElementById(id); }

  var MAX_APK = 160 * 1024 * 1024;
  var MAX_DEX_STRINGS = 150000;
  var TEXT_ASSET = /\.(html?|js|mjs|css|json|txt|md|xml|svg|properties|yml|yaml|ts|jsx|tsx|pro|ini|conf|map)$/i;

  /* =========================================================
     0) 바이트 유틸
     ========================================================= */
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function s32(b, o) { return b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24); }
  function u64(b, o) { return u32(b, o) + u32(b, o + 4) * 4294967296; }
  function uleb(b, o) { var r = 0, sh = 0, c, n = 0; do { c = b[o++]; r |= (c & 0x7f) << sh; sh += 7; n++; } while ((c & 0x80) && n < 5); return { v: r >>> 0, o: o }; }
  function hex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return s;
  }
  function fmtBytes(n) {
    n = n || 0;
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + 'KB';
    return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + 'MB';
  }
  function fmtNum(n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 1000) / 10 : 0; }
  function str(list, i) { return (i >= 0 && list && i < list.length) ? list[i] : ''; }

  var DEC = null;
  try { DEC = new TextDecoder('utf-8'); } catch (e) { DEC = null; }
  function utf8(bytes) {
    if (DEC) { try { return DEC.decode(bytes); } catch (e) {} }
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    try { return decodeURIComponent(escape(s)); } catch (e2) { return s; }
  }
  function decodeMutf8(b, start, end) {
    var chars = [], i = start;
    while (i < end) {
      var a = b[i++];
      if (a < 0x80) chars.push(a);
      else if ((a & 0xe0) === 0xc0) { chars.push(((a & 0x1f) << 6) | (b[i++] & 0x3f)); }
      else if ((a & 0xf0) === 0xe0) { var c1 = b[i++] & 0x3f, c2 = b[i++] & 0x3f; chars.push(((a & 0x0f) << 12) | (c1 << 6) | c2); }
      else if ((a & 0xf8) === 0xf0) { var d1 = b[i++] & 0x3f, d2 = b[i++] & 0x3f, d3 = b[i++] & 0x3f; var cp = (((a & 0x07) << 18) | (d1 << 12) | (d2 << 6) | d3) - 0x10000; chars.push(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); }
      else chars.push(0xfffd);
    }
    var out = '';
    for (var k = 0; k < chars.length; k += 4096) {
      out += String.fromCharCode.apply(null, chars.slice(k, k + 4096));
    }
    return out;
  }

  /* =================================------------------------
     1) raw DEFLATE 해제 (DecompressionStream이 없을 때 쓰는 자체 구현)
     ========================================================= */
  function BitReader(input) {
    this.in = input; this.pos = 0; this.bitbuf = 0; this.bitcnt = 0;
  }
  BitReader.prototype.bits = function (need) {
    var val = this.bitbuf, cnt = this.bitcnt;
    while (cnt < need) {
      if (this.pos >= this.in.length) throw new Error('압축 데이터가 일찍 끝났습니다');
      val |= this.in[this.pos++] << cnt;
      cnt += 8;
    }
    this.bitbuf = val >>> need;
    this.bitcnt = cnt - need;
    return val & ((1 << need) - 1);
  };
  BitReader.prototype.align = function () {
    var skip = this.bitcnt & 7;
    if (skip) this.bits(skip);
  };
  BitReader.prototype.byte = function () {
    if (this.bitcnt) throw new Error('바이트 정렬 오류');
    if (this.pos >= this.in.length) throw new Error('압축 데이터가 일찍 끝났습니다');
    return this.in[this.pos++];
  };

  function buildHuff(lengths) {
    var count = new Uint16Array(16), i, len;
    for (i = 0; i < lengths.length; i++) count[lengths[i]]++;
    count[0] = 0;
    var first = new Uint16Array(16), total = 0;
    for (len = 1; len < 16; len++) { first[len] = total; total += count[len]; }
    var offs = first.slice ? first.slice() : new Uint16Array(first);
    var symbol = new Uint16Array(total);
    for (i = 0; i < lengths.length; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
    return { count: count, symbol: symbol, first: first };
  }
  function decodeSym(br, h) {
    var code = 0, first = 0, index = 0;
    for (var len = 1; len < 16; len++) {
      code |= br.bits(1);
      var cnt = h.count[len];
      if (code - first < cnt) return h.symbol[index + (code - first)];
      index += cnt;
      first = (first + cnt) << 1;
      code <<= 1;
    }
    throw new Error('압축 코드를 해석하지 못했습니다');
  }

  var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  var FIXED_LIT = null, FIXED_DIST = null;
  function fixedTables() {
    if (FIXED_LIT) return;
    var l = new Uint8Array(288), i;
    for (i = 0; i <= 143; i++) l[i] = 8;
    for (i = 144; i <= 255; i++) l[i] = 9;
    for (i = 256; i <= 279; i++) l[i] = 7;
    for (i = 280; i <= 287; i++) l[i] = 8;
    FIXED_LIT = buildHuff(l);
    var d = new Uint8Array(30); for (i = 0; i < 30; i++) d[i] = 5;
    FIXED_DIST = buildHuff(d);
  }

  function inflateRaw(input, expected) {
    var br = new BitReader(input);
    var out = new Uint8Array(expected && expected > 0 ? Math.min(expected, 512 * 1024 * 1024) : Math.max(4096, input.length * 4));
    var outLen = 0;
    function ensure(n) {
      if (outLen + n <= out.length) return;
      var next = new Uint8Array(Math.max(out.length * 2, outLen + n + 4096));
      next.set(out.subarray(0, outLen));
      out = next;
    }
    var lastBlock = 0, guard = 0;
    while (!lastBlock) {
      if (++guard > 100000) throw new Error('압축 블록이 너무 많습니다');
      lastBlock = br.bits(1);
      var type = br.bits(2);
      if (type === 0) {
        br.align();
        var len = br.byte() | (br.byte() << 8);
        var nlen = br.byte() | (br.byte() << 8);
        if (((len ^ 0xffff) & 0xffff) !== nlen) throw new Error('저장 블록 길이가 맞지 않습니다');
        ensure(len);
        if (br.pos + len > input.length) throw new Error('압축 데이터가 일찍 끝났습니다');
        out.set(input.subarray(br.pos, br.pos + len), outLen);
        br.pos += len; outLen += len;
        continue;
      }
      var lit, dist;
      if (type === 1) { fixedTables(); lit = FIXED_LIT; dist = FIXED_DIST; }
      else if (type === 2) {
        var hlit = br.bits(5) + 257, hdist = br.bits(5) + 1, hclen = br.bits(4) + 4;
        var clen = new Uint8Array(19), i;
        for (i = 0; i < hclen; i++) clen[CLORDER[i]] = br.bits(3);
        var clh = buildHuff(clen);
        var lens = new Uint8Array(hlit + hdist), n = 0;
        while (n < lens.length) {
          var sym = decodeSym(br, clh);
          if (sym < 16) { lens[n++] = sym; }
          else if (sym === 16) {
            if (n === 0) throw new Error('압축 길이 반복 오류');
            var prev = lens[n - 1], rep = 3 + br.bits(2);
            while (rep-- && n < lens.length) lens[n++] = prev;
          } else if (sym === 17) {
            var r17 = 3 + br.bits(3);
            while (r17-- && n < lens.length) lens[n++] = 0;
          } else if (sym === 18) {
            var r18 = 11 + br.bits(7);
            while (r18-- && n < lens.length) lens[n++] = 0;
          } else throw new Error('압축 길이 코드 오류');
        }
        lit = buildHuff(lens.subarray(0, hlit));
        dist = buildHuff(lens.subarray(hlit));
      } else throw new Error('알 수 없는 압축 블록(' + type + ')');

      for (;;) {
        var code = decodeSym(br, lit);
        if (code === 256) break;
        if (code < 256) { ensure(1); out[outLen++] = code; continue; }
        var li = code - 257;
        if (li >= LBASE.length) throw new Error('길이 코드 오류');
        var length = LBASE[li] + (LEXT[li] ? br.bits(LEXT[li]) : 0);
        var dsym = decodeSym(br, dist);
        if (dsym >= DBASE.length) throw new Error('거리 코드 오류');
        var distance = DBASE[dsym] + (DEXT[dsym] ? br.bits(DEXT[dsym]) : 0);
        if (distance > outLen) throw new Error('거리 참조 오류');
        ensure(length);
        for (var k = 0; k < length; k++) { out[outLen] = out[outLen - distance]; outLen++; }
      }
    }
    return out.subarray(0, outLen);
  }

  function inflateAsync(comp) {
    if (typeof root.DecompressionStream === 'function' && typeof root.Blob === 'function' && typeof root.Response === 'function') {
      try {
        var stream = new root.Blob([comp]).stream().pipeThrough(new root.DecompressionStream('deflate-raw'));
        return new root.Response(stream).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
      } catch (e) { /* 아래 자체 구현으로 */ }
    }
    return Promise.resolve(inflateRaw(comp));
  }

  /* =================================------------------------
     2) ZIP 읽기 (중앙 디렉터리)
     ========================================================= */
  function parseZip(b) {
    var len = b.length, eocd = -1;
    var stop = Math.max(0, len - 65557 - 22);
    for (var i = len - 22; i >= stop; i--) {
      if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('ZIP 구조를 찾지 못했습니다 — APK 파일이 맞나요?');
    var count = u16(b, eocd + 10), cdSize = u32(b, eocd + 12), cdOff = u32(b, eocd + 16);
    if (count === 0xffff || cdOff === 0xffffffff || cdSize === 0xffffffff) {
      var loc = eocd - 20;
      if (loc >= 0 && u32(b, loc) === 0x07064b50) {
        var z64 = u64(b, loc + 8);
        if (z64 + 56 <= len && u32(b, z64) === 0x06064b50) {
          count = u64(b, z64 + 32); cdSize = u64(b, z64 + 40); cdOff = u64(b, z64 + 48);
        }
      }
    }
    if (cdOff + cdSize > len + 1) throw new Error('ZIP 중앙 디렉터리가 손상되었습니다');
    var entries = [], byName = {}, off = cdOff;
    for (var n = 0; n < count; n++) {
      if (off + 46 > len || u32(b, off) !== 0x02014b50) break;
      var flags = u16(b, off + 8), method = u16(b, off + 10);
      var csize = u32(b, off + 20), usize = u32(b, off + 24);
      var nameLen = u16(b, off + 28), extraLen = u16(b, off + 30), commentLen = u16(b, off + 32);
      var lho = u32(b, off + 42);
      var name = utf8(b.subarray(off + 46, off + 46 + nameLen));
      if (usize === 0xffffffff || csize === 0xffffffff || lho === 0xffffffff) {
        var ex = off + 46 + nameLen, exEnd = ex + extraLen;
        while (ex + 4 <= exEnd) {
          var id = u16(b, ex), sz = u16(b, ex + 2), p = ex + 4;
          if (id === 0x0001) {
            if (usize === 0xffffffff && p + 8 <= exEnd) { usize = u64(b, p); p += 8; }
            if (csize === 0xffffffff && p + 8 <= exEnd) { csize = u64(b, p); p += 8; }
            if (lho === 0xffffffff && p + 8 <= exEnd) { lho = u64(b, p); }
          }
          ex += 4 + sz;
        }
      }
      var e = {
        name: name, method: method, flags: flags, csize: csize, usize: usize,
        off: lho, dir: /\/$/.test(name), text: TEXT_ASSET.test(name)
      };
      entries.push(e);
      byName[name] = e;
      off += 46 + nameLen + extraLen + commentLen;
    }
    if (!entries.length) throw new Error('ZIP 항목이 없습니다');
    return { entries: entries, byName: byName, count: entries.length, cdSize: cdSize };
  }

  async function readEntry(b, e) {
    if (!e) throw new Error('파일을 찾지 못했습니다');
    if (e.dir) return new Uint8Array(0);
    var lho = e.off;
    if (u32(b, lho) !== 0x04034b50) throw new Error('ZIP 지역 헤더가 손상되었습니다: ' + e.name);
    var nameLen = u16(b, lho + 26), extraLen = u16(b, lho + 28);
    var start = lho + 30 + nameLen + extraLen;
    var comp = b.subarray(start, start + e.csize);
    if (e.method === 0) return comp.slice();
    if (e.method === 8) return inflateAsync(comp);
    throw new Error('지원하지 않는 압축 방식(' + e.method + '): ' + e.name);
  }

  function zipStats(zip) {
    var s = {
      count: 0, fileCount: 0, dirCount: 0, usize: 0, csize: 0,
      dirs: {}, dex: [], libs: {}, texts: [], big: [], abis: []
    };
    function bucket(name) {
      if (/^assets\//.test(name)) return 'assets';
      if (/^res\//.test(name)) return 'res';
      if (/^lib\//.test(name)) return 'lib';
      if (/^META-INF\//.test(name)) return 'META-INF';
      if (/^classes\d*\.dex$/.test(name)) return 'dex';
      if (/^kotlin\//.test(name)) return 'kotlin';
      return '기타';
    }
    zip.entries.forEach(function (e) {
      s.count++;
      if (e.dir) { s.dirCount++; return; }
      s.fileCount++;
      s.usize += e.usize; s.csize += e.csize;
      var k = bucket(e.name);
      if (!s.dirs[k]) s.dirs[k] = { count: 0, size: 0 };
      s.dirs[k].count++; s.dirs[k].size += e.usize;
      if (/^classes\d*\.dex$/.test(e.name)) s.dex.push(e.name);
      var m = e.name.match(/^lib\/([^/]+)\//);
      if (m) { s.libs[m[1]] = (s.libs[m[1]] || 0) + e.usize; if (s.abis.indexOf(m[1]) === -1) s.abis.push(m[1]); }
      if (e.text && /^assets\//.test(e.name) && e.usize <= 800 * 1024) s.texts.push({ name: e.name, size: e.usize });
    });
    s.texts.sort(function (a, b) { return b.size - a.size; });
    s.big = zip.entries.filter(function (e) { return !e.dir; }).sort(function (a, b) { return b.usize - a.usize; }).slice(0, 6)
      .map(function (e) { return { name: e.name, size: e.usize }; });
    return s;
  }

  /* =================================------------------------
     3) AndroidManifest.xml (바이너리 AXML) 해석
     ========================================================= */
  function readPoolLen(b, o) {
    var n = b[o++];
    if (n & 0x80) n = ((n & 0x7f) << 8) | b[o++];
    return { n: n, o: o };
  }
  function parseStringPool(b, off) {
    var headerSize = u16(b, off + 2);
    var count = u32(b, off + 8);
    var flags = u32(b, off + 16);
    var stringsStart = u32(b, off + 20);
    var utf8Flag = (flags & 0x100) !== 0;
    var offsets = off + headerSize;
    var dataOff = off + stringsStart;
    var out = new Array(count);
    for (var i = 0; i < count; i++) {
      var p = dataOff + u32(b, offsets + i * 4);
      if (utf8Flag) {
        var l1 = readPoolLen(b, p);
        var l2 = readPoolLen(b, l1.o);
        out[i] = utf8(b.subarray(l2.o, Math.min(l2.o + l2.n, b.length)));
      } else {
        var len = u16(b, p); p += 2;
        if (len & 0x8000) { len = ((len & 0x7fff) << 16) | u16(b, p); p += 2; }
        var s = '';
        var chars = [];
        for (var k = 0; k < len; k++) chars.push(u16(b, p + k * 2));
        for (var c = 0; c < chars.length; c += 4096) s += String.fromCharCode.apply(null, chars.slice(c, c + 4096));
        out[i] = s;
      }
    }
    return { strings: out, utf8: utf8Flag };
  }

  function typedValue(t, d, strings) {
    switch (t) {
      case 0x00: return '';
      case 0x01: return '@0x' + (d >>> 0).toString(16);
      case 0x02: return '?0x' + (d >>> 0).toString(16);
      case 0x03: return str(strings, d);
      case 0x04: var dv = new DataView(new ArrayBuffer(4)); dv.setUint32(0, d >>> 0, true); return String(dv.getFloat32(0, true));
      case 0x05: return 'dimension 0x' + (d >>> 0).toString(16);
      case 0x06: return 'fraction 0x' + (d >>> 0).toString(16);
      case 0x10: return String(d | 0);
      case 0x11: return '0x' + (d >>> 0).toString(16);
      case 0x12: return d ? 'true' : 'false';
      default: return '0x' + (d >>> 0).toString(16);
    }
  }

  function readStartElement(b, off, strings) {
    var nameIdx = s32(b, off + 20);
    var attrStart = u16(b, off + 24), attrSize = u16(b, off + 26) || 20, attrCount = u16(b, off + 28);
    var base = off + 16 + attrStart;
    var attrs = [];
    for (var i = 0; i < attrCount; i++) {
      var o = base + i * attrSize;
      if (o + 20 > b.length) break;
      var aNs = s32(b, o), aName = s32(b, o + 4), raw = s32(b, o + 8);
      var tType = b[o + 15], tData = u32(b, o + 16);
      var v = raw >= 0 ? str(strings, raw) : typedValue(tType, tData, strings);
      attrs.push({ ns: aNs >= 0 ? str(strings, aNs) : '', name: str(strings, aName), value: v, type: tType, data: tData, raw: raw });
    }
    return { name: str(strings, nameIdx), attrs: attrs, line: u32(b, off + 8) };
  }

  function xmlEscape(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function toXml(el, depth) {
    var pad = new Array(depth + 1).join('  ');
    var attrs = el.attrs.map(function (a) {
      var p = a.ns === 'http://schemas.android.com/apk/res/android' ? 'android:' : '';
      return p + a.name + '="' + xmlEscape(a.value) + '"';
    }).join(' ');
    var open = '<' + el.name + (attrs ? ' ' + attrs : '');
    if (!el.children || !el.children.length) return pad + open + ' />\n';
    var out = pad + open + '>\n';
    el.children.forEach(function (c) { out += toXml(c, depth + 1); });
    return out + pad + '</' + el.name + '>\n';
  }

  function parseTextXml(txt) {
    // 아주 드문 경우(텍스트 매니페스트)만 처리하는 최소 파서
    var rootEl = { name: 'manifest', attrs: [], children: [], line: 0 };
    var m = txt.match(/package\s*=\s*"([^"]+)"/);
    if (m) rootEl.attrs.push({ ns: '', name: 'package', value: m[1], type: 0x03, data: 0, raw: 0 });
    var re = /<uses-permission[^>]*android:name\s*=\s*"([^"]+)"/g, mm;
    while ((mm = re.exec(txt))) {
      rootEl.children.push({ name: 'uses-permission', attrs: [{ ns: 'http://schemas.android.com/apk/res/android', name: 'name', value: mm[1] }], children: [] });
    }
    return { doc: rootEl, strings: [], xml: txt };
  }

  function parseAxml(b) {
    if (!b || b.length < 8) throw new Error('AndroidManifest.xml이 비어 있습니다');
    if (u16(b, 0) !== 0x0003) {
      var txt = utf8(b);
      if (/<manifest|<application/i.test(txt)) return parseTextXml(txt);
      throw new Error('AndroidManifest.xml이 바이너리 XML 형식이 아닙니다');
    }
    var size = Math.min(u32(b, 4) || b.length, b.length);
    var off = u16(b, 2) || 8;
    var strings = [], root = null, stack = [];
    while (off + 8 <= size) {
      var ctype = u16(b, off), chsize = u16(b, off + 2), csize = u32(b, off + 4);
      if (csize < 8 || off + csize > b.length) break;
      if (ctype === 0x0001) {
        var pool = parseStringPool(b, off);
        strings = pool.strings;
      } else if (ctype === 0x0102) {
        var s = readStartElement(b, off, strings);
        var el = { name: s.name, attrs: s.attrs, children: [], line: s.line };
        if (stack.length) stack[stack.length - 1].children.push(el);
        else if (!root) root = el;
        stack.push(el);
      } else if (ctype === 0x0103) {
        stack.pop();
      }
      off += csize;
    }
    if (!root) throw new Error('매니페스트 요소를 읽지 못했습니다');
    return { doc: root, strings: strings, xml: toXml(root, 0) };
  }

  /* ------------------------------------------------ 권한 위험 분류 */
  var ANDROID_NS = 'http://schemas.android.com/apk/res/android';
  var PERM = {
    'CAMERA': ['카메라', 'danger', '사진·영상 촬영'],
    'RECORD_AUDIO': ['마이크', 'danger', '소리 녹음'],
    'ACCESS_FINE_LOCATION': ['정밀 위치', 'danger', 'GPS 위치'],
    'ACCESS_COARSE_LOCATION': ['대략 위치', 'danger', '기지국·Wi-Fi 위치'],
    'ACCESS_BACKGROUND_LOCATION': ['백그라운드 위치', 'danger', '앱을 닫아도 위치 추적'],
    'ACCESS_MEDIA_LOCATION': ['사진 위치정보', 'danger', '사진의 촬영 장소'],
    'READ_EXTERNAL_STORAGE': ['저장소 읽기', 'danger', '기기 파일·사진 열람'],
    'WRITE_EXTERNAL_STORAGE': ['저장소 쓰기', 'danger', '기기 파일 저장·수정'],
    'MANAGE_EXTERNAL_STORAGE': ['전체 파일 접근', 'special', '모든 파일 접근(설정에서 별도 허용)'],
    'READ_MEDIA_IMAGES': ['사진 읽기', 'danger', '갤러리 사진'],
    'READ_MEDIA_VIDEO': ['동영상 읽기', 'danger', '갤러리 동영상'],
    'READ_MEDIA_AUDIO': ['음악·녹음 읽기', 'danger', '오디오 파일'],
    'READ_SMS': ['SMS 읽기', 'danger', '문자 내용·인증번호'],
    'RECEIVE_SMS': ['SMS 받기', 'danger', '문자 수신 감시'],
    'SEND_SMS': ['SMS 보내기', 'danger', '문자 발송(요금 발생)'],
    'RECEIVE_MMS': ['MMS 받기', 'danger', '멀티미디어 문자'],
    'READ_PHONE_NUMBERS': ['전화번호 읽기', 'danger', '기기 전화번호'],
    'READ_PHONE_STATE': ['통화 상태', 'danger', '통화·기기 식별 정보'],
    'CALL_PHONE': ['전화 걸기', 'danger', '앱에서 바로 발신'],
    'READ_CALL_LOG': ['통화 기록', 'danger', '발신·수신 기록'],
    'WRITE_CALL_LOG': ['통화 기록 쓰기', 'danger', '통화 기록 수정'],
    'PROCESS_OUTGOING_CALLS': ['발신 가로채기', 'danger', '걸려는 전화번호 확인'],
    'ANSWER_PHONE_CALLS': ['전화 받기', 'danger', '수신 자동 응답'],
    'READ_CONTACTS': ['연락처 읽기', 'danger', '주소록 전체'],
    'WRITE_CONTACTS': ['연락처 쓰기', 'danger', '주소록 수정'],
    'GET_ACCOUNTS': ['계정 목록', 'danger', '기기에 로그인된 계정'],
    'READ_CALENDAR': ['일정 읽기', 'danger', '캘린더 내용'],
    'WRITE_CALENDAR': ['일정 쓰기', 'danger', '캘린더 수정'],
    'BODY_SENSORS': ['신체 센서', 'danger', '심박수 등 건강 데이터'],
    'ACTIVITY_RECOGNITION': ['활동 인식', 'danger', '걷기·운동 감지'],
    'BLUETOOTH_SCAN': ['블루투스 검색', 'danger', '주변 기기 탐색'],
    'BLUETOOTH_CONNECT': ['블루투스 연결', 'danger', '주변 기기 연결'],
    'NEARBY_WIFI_DEVICES': ['주변 Wi-Fi', 'danger', '주변 네트워크 탐색'],
    'POST_NOTIFICATIONS': ['알림 표시', 'normal', '알림 보내기'],
    'SYSTEM_ALERT_WINDOW': ['다른 앱 위에 표시', 'special', '다른 앱 화면 위에 겹쳐 표시'],
    'REQUEST_INSTALL_PACKAGES': ['앱 설치 요청', 'special', '다른 APK 설치를 유도'],
    'QUERY_ALL_PACKAGES': ['설치된 앱 목록', 'special', '기기의 모든 앱 조회'],
    'PACKAGE_USAGE_STATS': ['앱 사용 기록', 'special', '앱별 사용 시간'],
    'BIND_ACCESSIBILITY_SERVICE': ['접근성 서비스', 'special', '화면 내용 읽기·조작'],
    'BIND_DEVICE_ADMIN': ['기기 관리자', 'special', '화면 잠금·초기화 권한'],
    'BIND_NOTIFICATION_LISTENER_SERVICE': ['알림 접근', 'special', '모든 앱의 알림 읽기'],
    'BIND_VPN_SERVICE': ['VPN 서비스', 'special', '기기 트래픽 경유'],
    'FOREGROUND_SERVICE': ['포그라운드 서비스', 'normal', '알림과 함께 계속 실행'],
    'WAKE_LOCK': ['화면 꺼짐 방지', 'normal', '절전 중에도 실행'],
    'INTERNET': ['인터넷', 'normal', '네트워크 통신'],
    'ACCESS_NETWORK_STATE': ['네트워크 상태', 'normal', '연결 여부 확인'],
    'ACCESS_WIFI_STATE': ['Wi-Fi 상태', 'normal', 'Wi-Fi 연결 확인'],
    'VIBRATE': ['진동', 'normal', '진동 알림'],
    'RECEIVE_BOOT_COMPLETED': ['부팅 시 실행', 'normal', '폰을 켜면 자동 시작'],
    'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS': ['배터리 최적화 예외', 'special', '절전 예외 허용'],
    'SCHEDULE_EXACT_ALARM': ['정확한 알람', 'special', '정해진 시각 정확히 실행'],
    'USE_EXACT_ALARM': ['정확한 알람', 'special', '정해진 시각 정확히 실행'],
    'USE_BIOMETRIC': ['지문·얼굴', 'danger', '생체 인증 사용'],
    'USE_FINGERPRINT': ['지문', 'danger', '지문 인증 사용'],
    'MODIFY_AUDIO_SETTINGS': ['소리 설정', 'normal', '볼륨·오디오 설정'],
    'FLASHLIGHT': ['손전등', 'normal', '카메라 플래시'],
    'EXPAND_STATUS_BAR': ['상태바 펼치기', 'normal', '알림창 제어'],
    'SET_WALLPAPER': ['배경화면', 'normal', '배경화면 변경'],
    'WRITE_SETTINGS': ['시스템 설정 변경', 'special', '밝기·소리 등 설정 변경']
  };
  var PERM_RULE = [
    [/(^|\.)READ_|(^|\.)WRITE_/, '저장소·데이터 접근', 'danger', '기기 데이터 읽기/쓰기'],
    [/SMS|MMS/, '문자', 'danger', '문자 읽기·발신'],
    [/LOCATION/, '위치', 'danger', '위치 정보'],
    [/CONTACT/, '연락처', 'danger', '주소록'],
    [/CALENDAR/, '일정', 'danger', '캘린더'],
    [/CAMERA/, '카메라', 'danger', '카메라'],
    [/AUDIO|MIC/, '마이크', 'danger', '소리 녹음'],
    [/BIND_|ACCESSIBILITY|ADMIN/, '특수 접근', 'special', '설정에서 별도 허용이 필요한 권한'],
    [/INTERNET|NETWORK|WIFI|BLUETOOTH|VIBRATE|WAKE_LOCK|FOREGROUND/, '일반', 'normal', '위험도가 낮은 권한']
  ];
  function permInfo(full) {
    var short = String(full || '').replace(/^android\.permission\./, '');
    if (PERM[short]) return { name: full, short: short, label: PERM[short][0], level: PERM[short][1], why: PERM[short][2] };
    for (var i = 0; i < PERM_RULE.length; i++) {
      if (PERM_RULE[i][0].test(short)) return { name: full, short: short, label: PERM_RULE[i][1], level: PERM_RULE[i][2], why: PERM_RULE[i][3] };
    }
    if (/^[a-z0-9_.]+$/.test(short) && /^com\.|^org\./.test(short)) {
      return { name: full, short: short, label: '앱·서드파티 권한', level: 'unknown', why: '다른 앱/서비스가 정의한 권한' };
    }
    return { name: full, short: short, label: '기타', level: 'unknown', why: '분류되지 않은 권한' };
  }
  var LEVEL_LABEL = { danger: '위험', special: '특수', normal: '보통', unknown: '확인 필요' };

  /* ------------------------------------------------ 매니페스트 정리 */
  function attrOf(el, name) {
    if (!el) return '';
    var hit = null;
    (el.attrs || []).forEach(function (a) {
      if (a.name === name && !hit) hit = a;
      if (a.name === name && a.ns === ANDROID_NS) hit = a;
    });
    return hit ? hit.value : '';
  }
  function hasAttr(el, name) {
    return (el.attrs || []).some(function (a) { return a.name === name; });
  }
  function childrenOf(el, name) {
    return (el.children || []).filter(function (c) { return c.name === name; });
  }
  function fullName(pkg, name) {
    name = String(name || '');
    if (!name) return '';
    if (name.charAt(0) === '.') return pkg + name;
    if (name.indexOf('.') === -1) return pkg + '.' + name;
    return name;
  }
  function intentInfo(el) {
    var actions = [], schemes = [], hosts = [], cats = [];
    childrenOf(el, 'intent-filter').forEach(function (f) {
      childrenOf(f, 'action').forEach(function (a) { var v = attrOf(a, 'name'); if (v) actions.push(v); });
      childrenOf(f, 'category').forEach(function (c) { var v = attrOf(c, 'name'); if (v) cats.push(v); });
      childrenOf(f, 'data').forEach(function (d) {
        var s = attrOf(d, 'scheme'), h = attrOf(d, 'host'), p = attrOf(d, 'pathPrefix') || attrOf(d, 'path');
        if (s) schemes.push(s + (h ? '://' + h : '') + (p || ''));
      });
    });
    return { actions: actions, categories: cats, schemes: schemes, has: childrenOf(el, 'intent-filter').length > 0 };
  }

  function extractManifest(axml, pkgFallback) {
    var root = axml.doc;
    var pkg = attrOf(root, 'package');
    var app = childrenOf(root, 'application')[0] || null;
    var usesSdk = childrenOf(root, 'uses-sdk')[0] || null;
    var perms = [];
    function addPerm(el, kind) {
      var n = attrOf(el, 'name');
      if (!n) return;
      var info = permInfo(n);
      info.kind = kind;
      perms.push(info);
    }
    childrenOf(root, 'uses-permission').forEach(function (p) { addPerm(p, 'uses-permission'); });
    childrenOf(root, 'uses-permission-sdk-23').forEach(function (p) { addPerm(p, 'uses-permission-sdk-23'); });
    var components = { activity: [], 'activity-alias': [], service: [], receiver: [], provider: [] };
    if (app) {
      ['activity', 'activity-alias', 'service', 'receiver', 'provider'].forEach(function (type) {
        childrenOf(app, type).forEach(function (c) {
          var info = intentInfo(c);
          var exported = attrOf(c, 'exported');
          var comp = {
            type: type,
            name: fullName(pkg, attrOf(c, 'name')),
            exported: exported === '' ? (info.has ? true : false) : exported === 'true',
            implicitExport: exported === '' && info.has,
            permission: attrOf(c, 'permission'),
            target: attrOf(c, 'targetActivity'),
            actions: info.actions,
            schemes: info.schemes,
            hasFilter: info.has
          };
          components[type].push(comp);
        });
      });
    }
    var main = '';
    components.activity.concat(components['activity-alias']).forEach(function (c) {
      if (!main && c.actions.indexOf('android.intent.action.MAIN') !== -1 && c.actions.indexOf('android.intent.category.LAUNCHER') !== -1) main = c.name;
      else if (!main && c.actions.indexOf('android.intent.action.MAIN') !== -1 && c.hasFilter) main = c.name;
    });
    var features = childrenOf(root, 'uses-feature').map(function (f) {
      return { name: attrOf(f, 'name'), required: attrOf(f, 'required') !== 'false' };
    });
    var meta = app ? childrenOf(app, 'meta-data').map(function (m) {
      return { name: attrOf(m, 'name'), value: attrOf(m, 'value') || attrOf(m, 'resource') };
    }) : [];
    var counts = { danger: 0, special: 0, normal: 0, unknown: 0 };
    perms.forEach(function (p) { counts[p.level] = (counts[p.level] || 0) + 1; });
    return {
      package: pkg || pkgFallback || '',
      versionName: attrOf(root, 'versionName'),
      versionCode: attrOf(root, 'versionCode'),
      compileSdk: attrOf(root, 'compileSdkVersion') || attrOf(root, 'platformBuildVersionCode'),
      minSdk: attrOf(usesSdk, 'minSdkVersion'),
      targetSdk: attrOf(usesSdk, 'targetSdkVersion'),
      permissions: perms,
      permCounts: counts,
      components: components,
      mainActivity: main,
      features: features,
      meta: meta,
      application: {
        label: attrOf(app, 'label'),
        icon: attrOf(app, 'icon'),
        debuggable: attrOf(app, 'debuggable') === 'true',
        allowBackup: attrOf(app, 'allowBackup'),
        cleartext: attrOf(app, 'usesCleartextTraffic'),
        networkSecurityConfig: attrOf(app, 'networkSecurityConfig'),
        extractNativeLibs: attrOf(app, 'extractNativeLibs'),
        permission: attrOf(app, 'permission')
      },
      xml: axml.xml
    };
  }

  /* =================================------------------------
     4) classes*.dex 문자열 · 클래스 · 운영 단서
     ========================================================= */
  function parseDex(b) {
    if (!b || b.length < 112) throw new Error('DEX 파일이 너무 작습니다');
    if (!(b[0] === 0x64 && b[1] === 0x65 && b[2] === 0x78 && b[3] === 0x0a)) throw new Error('DEX 형식이 아닙니다');
    var version = String.fromCharCode(b[4], b[5], b[6]);
    var stringIdsSize = u32(b, 56), stringIdsOff = u32(b, 60);
    var typeIdsSize = u32(b, 64), typeIdsOff = u32(b, 68);
    var fieldIdsSize = u32(b, 80), methodIdsSize = u32(b, 88);
    var classDefsSize = u32(b, 96), classDefsOff = u32(b, 100);
    var strings = new Array(stringIdsSize);
    for (var i = 0; i < stringIdsSize; i++) {
      var so = u32(b, stringIdsOff + 4 * i);
      var r = uleb(b, so);
      var p = r.o, start = p;
      while (p < b.length && b[p] !== 0) p++;
      strings[i] = decodeMutf8(b, start, p);
    }
    var classes = [];
    for (var c = 0; c < classDefsSize; c++) {
      var classIdx = u32(b, classDefsOff + 32 * c);
      var nameIdx = u32(b, typeIdsOff + 4 * classIdx);
      var desc = strings[nameIdx];
      if (desc) classes.push(desc);
    }
    var types = new Array(typeIdsSize);
    for (var t = 0; t < typeIdsSize; t++) {
      var tsIdx = u32(b, typeIdsOff + 4 * t);
      types[t] = strings[tsIdx] || '';
    }
    return { version: version, strings: strings, classes: classes, types: types, methods: methodIdsSize, fields: fieldIdsSize, stringCount: stringIdsSize };
  }

  /* SDK·프레임워크 단서 — 클래스 접두사로 판별 */
  var FW = [
    ['Flutter', 'Lio/flutter/', 'Dart(Flutter) 엔진이 화면을 직접 그리는 구조'],
    ['React Native', 'Lcom/facebook/react/', 'JS로 짠 화면을 네이티브 브리지로 표시'],
    ['Cordova', 'Lorg/apache/cordova/', 'HTML/JS 앱을 WebView에 넣은 하이브리드 구조'],
    ['Capacitor', 'Lcom/getcapacitor/', '웹 앱을 WebView에 넣은 구조(Ionic 계열)'],
    ['WebView', 'Landroid/webkit/WebView', '화면 일부 또는 전체를 웹(HTML)으로 표시'],
    ['Jetpack Compose', 'Landroidx/compose/', '최신 안드로이드 선언형 UI'],
    ['AndroidX', 'Landroidx/', '안드로이드 공식 지원 라이브러리'],
    ['Kotlin', 'Lkotlin/', 'Kotlin 언어로 작성'],
    ['OkHttp', 'Lokhttp3/', 'HTTP 통신 라이브러리'],
    ['Retrofit', 'Lretrofit2/', 'REST API 호출 라이브러리'],
    ['Firebase', 'Lcom/google/firebase/', '푸시·분석·로그인(구글)'],
    ['AdMob', 'Lcom/google/android/gms/ads/', '구글 광고(AdMob)'],
    ['Play Billing', 'Lcom/android/billingclient/', '앱 내 결제'],
    ['Kakao', 'Lcom/kakao/', '카카오 로그인·공유·결제'],
    ['Naver', 'Lcom/naver/', '네이버 로그인·지도·결제'],
    ['Unity', 'Lcom/unity3d/player/', 'Unity 게임 엔진'],
    ['ExoPlayer', 'Landroidx/media3/', '동영상·음악 재생'],
    ['Glide', 'Lcom/bumptech/glide/', '이미지 로딩'],
    ['Coil', 'Lcoil/', '이미지 로딩(Kotlin)'],
    ['Room DB', 'Landroidx/room/', '기기 내부 데이터베이스'],
    ['Hilt/Dagger', 'Ldagger/', '의존성 주입'],
    ['RxJava', 'Lio/reactivex/', '비동기 처리'],
    ['Coroutines', 'Lkotlinx/coroutines/', 'Kotlin 비동기 처리'],
    ['Crashlytics', 'Lcom/google/firebase/crashlytics/', '앱 오류 수집'],
    ['Sentry', 'Lio/sentry/', '앱 오류 수집'],
    ['AppsFlyer', 'Lcom/appsflyer/', '설치·광고 추적'],
    ['Amplitude', 'Lcom/amplitude/', '사용 행태 분석'],
    ['Mixpanel', 'Lcom/mixpanel/', '사용 행태 분석'],
    ['Facebook SDK', 'Lcom/facebook/', '페이스북 로그인·광고'],
    ['PortOne', 'Lcom/iamport/', '국내 결제 연동'],
    ['WorkManager', 'Landroidx/work/', '백그라운드 예약 작업'],
    ['DataStore', 'Landroidx/datastore/', '설정 값 저장'],
    ['TensorFlow Lite', 'Lorg/tensorflow/lite/', '기기 내 AI 추론'],
    ['ML Kit', 'Lcom/google/mlkit/', '구글 기기 내 AI(번역·인식)'],
    ['Zxing', 'Lcom/google/zxing/', 'QR·바코드 인식']
  ];

  function detectFrameworks(classes) {
    var hits = {};
    for (var i = 0; i < classes.length; i++) {
      var c = classes[i];
      for (var f = 0; f < FW.length; f++) {
        if (hits[FW[f][0]]) continue;
        if (c.indexOf(FW[f][1]) === 0) hits[FW[f][0]] = true;
      }
    }
    return FW.filter(function (f) { return hits[f[0]]; }).map(function (f) { return { name: f[0], why: f[2] }; });
  }

  function topPackages(classes, ownPkg) {
    var map = {}, order = [];
    for (var i = 0; i < classes.length; i++) {
      var d = classes[i];
      if (d.charAt(0) !== 'L') continue;
      var body = d.slice(1, d.length - 1);
      var cut = body.lastIndexOf('/');
      var pkg = cut > 0 ? body.slice(0, cut).replace(/\//g, '.') : body;
      if (!map[pkg]) { map[pkg] = 0; order.push(pkg); }
      map[pkg]++;
    }
    var list = order.map(function (p) { return { name: p, count: map[p] }; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 40);
    if (ownPkg && !list.some(function (p) { return p.name === ownPkg || p.name.indexOf(ownPkg + '.') === 0; })) {
      var own = order.filter(function (p) { return p === ownPkg || p.indexOf(ownPkg + '.') === 0; })[0];
      if (own) list.unshift({ name: own, count: map[own] });
    }
    return list;
  }

  var URL_RE = /https?:\/\/[^\s"'<>\\`)\]}]+/g;
  /* 주소가 아닌 것: XML 네임스페이스·문서 표준 주소 */
  var URL_SKIP = /^(?:https?:\/\/)?(?:schemas\.android\.com|www\.w3\.org|w3\.org|xmlpull\.org|java\.sun\.com|ns\.adobe\.com|www\.example\.(?:com|org)|example\.(?:com|org)|www\.apache\.org|apache\.org|schemas\.microsoft\.com|schemas\.xmlsoap\.org|json-schema\.org|www\.json\.org|tools\.ietf\.org|www\.ietf\.org)/i;
  function collectUrls(strings) {
    var seen = {}, list = [];
    for (var i = 0; i < strings.length; i++) {
      var s = strings[i];
      if (s.indexOf('http') === -1) continue;
      var m = s.match(URL_RE);
      if (!m) continue;
      for (var k = 0; k < m.length; k++) {
        var u = m[k].replace(/[.,;:]+$/, '');
        if (u.length < 10 || u.length > 300) continue;
        if (URL_SKIP.test(u)) continue;
        if (seen[u]) { seen[u].count++; continue; }
        seen[u] = { url: u, count: 1 };
        list.push(seen[u]);
      }
    }
    list.sort(function (a, b) { return b.count - a.count; });
    return list.slice(0, 120);
  }

  function hostOf(u) {
    var m = String(u).match(/^https?:\/\/([^/:?#]+)/i);
    return m ? m[1].toLowerCase() : '';
  }

  function scanSecrets(strings) {
    var found = { googleKey: [], awsKey: [], privateKey: 0, suspicious: [] };
    for (var i = 0; i < strings.length; i++) {
      var s = strings[i];
      if (s.length < 8 || s.length > 400) continue;
      if (/^AIza[0-9A-Za-z_\-]{30,}$/.test(s) || /AIza[0-9A-Za-z_\-]{35}/.test(s)) found.googleKey.push(s.slice(0, 48));
      if (/AKIA[0-9A-Z]{16}/.test(s)) found.awsKey.push(s.slice(0, 40));
      if (/BEGIN (RSA |EC )?PRIVATE KEY/.test(s)) found.privateKey++;
      if (/^(password|passwd|secret|api_?key|token)$/i.test(s) || /(secret|password)\s*[:=]\s*\S{4,}/i.test(s)) {
        if (found.suspicious.length < 8) found.suspicious.push(s.slice(0, 60));
      }
    }
    return found;
  }

  /* ------------------------------------------------ 서명 흔적 */
  function signatureInfo(b, zip) {
    var v1 = zip.entries.filter(function (e) { return /^META-INF\/[^/]+\.(RSA|DSA|EC)$/i.test(e.name); }).length;
    var sigFiles = zip.entries.filter(function (e) { return /^META-INF\/[^/]+\.(SF|MF)$/i.test(e.name); }).length;
    var v2 = false, tail = b.subarray(Math.max(0, b.length - 131072));
    var needle = 'APK Sig Block 42';
    var s = '';
    for (var i = 0; i < tail.length; i++) s += String.fromCharCode(tail[i]);
    v2 = s.indexOf(needle) !== -1;
    return { v1: v1, sf: sigFiles, block: v2 };
  }

  /* =================================------------------------
     5) 전체 분석 (순수 함수 — 테스트에서도 사용)
     ========================================================= */
  async function readApk(buffer, name) {
    var b = new Uint8Array(buffer);
    var zip = parseZip(b);
    var st = zipStats(zip);
    var res = {
      file: { name: name || 'app.apk', size: b.length, sha256: '' },
      zip: {
        count: st.count, fileCount: st.fileCount, dirCount: st.dirCount,
        usize: st.usize, csize: st.csize, ratio: pct(st.csize, st.usize),
        dirs: st.dirs, dexFiles: st.dex, abis: st.abis, libs: st.libs,
        texts: st.texts, big: st.big
      },
      manifest: null, dex: null, signature: null, assets: { texts: [], count: 0, size: 0 }
    };
    res.assets.texts = st.texts;
    res.assets.count = st.texts.length;
    res.assets.size = st.texts.reduce(function (a, x) { return a + x.size; }, 0);

    try {
      if (root.crypto && root.crypto.subtle && buffer.byteLength) {
        var dig = await root.crypto.subtle.digest('SHA-256', buffer);
        res.file.sha256 = hex(new Uint8Array(dig));
      }
    } catch (e) { res.file.sha256 = ''; }

    var man = zip.byName['AndroidManifest.xml'];
    if (!man) throw new Error('AndroidManifest.xml이 없습니다. APK 파일이 맞는지 확인해 주세요.');
    var manBytes = await readEntry(b, man);
    var axml = parseAxml(manBytes);
    res.manifest = extractManifest(axml, '');
    res.manifest.xmlBytes = man.usize;
    res.signature = signatureInfo(b, zip);

    var dexEntries = zip.entries.filter(function (e) { return /^classes\d*\.dex$/.test(e.name) && !e.dir; })
      .sort(function (a, b2) { return a.name < b2.name ? -1 : 1; });
    var dexFiles = [], stringsAll = [], classesAll = [], typesAll = [];
    var methods = 0, fields = 0, truncated = false;
    for (var i = 0; i < dexEntries.length; i++) {
      var bytes = await readEntry(b, dexEntries[i]);
      var d = parseDex(bytes);
      dexFiles.push({ name: dexEntries[i].name, version: d.version, strings: d.strings.length, classes: d.classes.length, methods: d.methods, fields: d.fields, size: dexEntries[i].usize });
      methods += d.methods; fields += d.fields;
      classesAll = classesAll.concat(d.classes);
      typesAll = typesAll.concat(d.types);
      if (!truncated) {
        if (stringsAll.length + d.strings.length > MAX_DEX_STRINGS) {
          stringsAll = stringsAll.concat(d.strings.slice(0, MAX_DEX_STRINGS - stringsAll.length));
          truncated = true;
        } else stringsAll = stringsAll.concat(d.strings);
      }
      if (i > 0) await J.sleep(0);
    }
    var urls = collectUrls(stringsAll);
    var hosts = {};
    urls.forEach(function (u) { var h = hostOf(u.url); if (h) hosts[h] = (hosts[h] || 0) + u.count; });
    var httpCount = urls.filter(function (u) { return /^http:\/\//i.test(u.url); }).length;
    res.dex = {
      files: dexFiles,
      strings: stringsAll.length,
      stringsTotal: truncated ? MAX_DEX_STRINGS + '+' : String(stringsAll.length),
      truncated: truncated,
      classes: classesAll.length,
      methods: methods,
      fields: fields,
      packages: topPackages(classesAll, res.manifest.package),
      frameworks: detectFrameworks(typesAll.concat(classesAll)),
      urls: urls,
      hosts: Object.keys(hosts).map(function (h) { return { host: h, count: hosts[h] }; }).sort(function (a, b2) { return b2.count - a.count; }).slice(0, 20),
      httpCount: httpCount,
      httpsCount: urls.length - httpCount,
      secrets: scanSecrets(stringsAll),
      classList: classesAll,
      stringList: stringsAll
    };
    res.findings = buildFindings(res);
    return res;
  }

  function buildFindings(r) {
    var out = [];
    var m = r.manifest || {};
    var app = m.application || {};
    if (app.debuggable) out.push({ level: 'danger', title: '디버그 모드로 빌드됨', detail: 'android:debuggable="true" — 배포용 앱에서는 흔치 않습니다. 개발 빌드일 수 있습니다.' });
    if (r.signature && !r.signature.v1 && !r.signature.block) out.push({ level: 'danger', title: '서명 흔적을 찾지 못했습니다', detail: 'META-INF 서명 파일과 APK 서명 블록이 모두 없습니다. 변조 여부를 확인하세요.' });
    else if (r.signature && !r.signature.block) out.push({ level: 'warn', title: '구형(v1) 서명만 있습니다', detail: '안드로이드 11 이상에서는 v2 서명을 권장합니다.' });
    if (app.cleartext === 'true') out.push({ level: 'warn', title: '평문 HTTP 허용', detail: 'usesCleartextTraffic="true" — 암호화되지 않은 주소로도 통신합니다.' });
    if (r.dex && r.dex.httpCount) out.push({ level: 'warn', title: '평문 http:// 주소 ' + r.dex.httpCount + '개', detail: '앱 안에 http:// 주소가 들어 있습니다. 로그인·결제에 쓰이면 위험합니다.', samples: r.dex.urls.filter(function (u) { return /^http:\/\//i.test(u.url); }).slice(0, 4).map(function (u) { return u.url; }) });
    var special = (m.permissions || []).filter(function (p) { return p.level === 'special'; });
    if (special.length) out.push({ level: 'warn', title: '특수 권한 ' + special.length + '개', detail: special.map(function (p) { return p.label; }).join(' · ') + ' — 설정 화면에서 따로 허용해야 합니다.' });
    if (app.allowBackup === 'true') out.push({ level: 'info', title: '백업 허용', detail: 'allowBackup="true" — adb 백업으로 앱 데이터가 빠져나갈 수 있습니다.' });
    var exported = 0;
    Object.keys(m.components || {}).forEach(function (k) { (m.components[k] || []).forEach(function (c) { if (c.exported) exported++; }); });
    if (exported) out.push({ level: 'info', title: '밖으로 열린 구성요소 ' + exported + '개', detail: '다른 앱이 호출할 수 있는 화면·서비스입니다. 의도된 것이면 정상입니다.' });
    if (r.dex && r.dex.secrets.googleKey.length) out.push({ level: 'warn', title: '구글 API 키로 보이는 문자열 ' + r.dex.secrets.googleKey.length + '개', detail: '앱에 넣는 키는 누구나 꺼낼 수 있습니다. 서버에서 제한을 걸었는지 확인하세요.', samples: r.dex.secrets.googleKey.slice(0, 3) });
    if (r.dex && r.dex.files.length > 1) out.push({ level: 'info', title: 'DEX가 ' + r.dex.files.length + '개', detail: '메서드 수가 64K를 넘어 멀티덱스로 나뉜 큰 앱입니다.' });
    if (m.targetSdk && Number(m.targetSdk) < 31) out.push({ level: 'warn', title: 'targetSdk ' + m.targetSdk, detail: '안드로이드 12(31) 미만이면 최신 보안 동작이 적용되지 않습니다.' });
    return out;
  }

  /* =================================------------------------
     6) 화면
     ========================================================= */
  var I = { result: null, tab: 'overview', busy: false, aiText: '' };
  J.inspector = I;

  var REPOS = [
    { full: 'skylot/jadx', use: 'PC에서 APK 전체를 Java/Kotlin 코드로 디컴파일', kind: 'tool', stars: 52274, license: 'Apache-2.0', pushed: '2026-12-09', lang: 'Java' },
    { full: 'iBotPeaches/Apktool', use: '매니페스트·리소스를 원래 XML로 되돌리는 표준 도구', kind: 'tool', stars: 27510, license: 'Apache-2.0', pushed: '2026-12-07', lang: 'Java' },
    { full: 'MuntashirAkon/AppManager', use: '폰에서 앱의 권한·서비스·추적기를 직접 확인', kind: 'tool', stars: 9873, license: 'NOASSERTION', pushed: '2026-11-03', lang: 'Java' },
    { full: 'androguard/androguard', use: '파이썬 정적 분석 라이브러리(권한·DEX·난독화)', kind: 'lib', stars: 6487, license: 'Apache-2.0', pushed: '2026-10-25', lang: 'Python' },
    { full: 'chenquincy/app-info-parser', use: 'JS로 APK/IPA 정보를 읽는 파서 — AXML 해석 방식 대조', kind: 'lib', stars: 533, license: 'MIT', pushed: '2026-02-03', lang: 'JavaScript' },
    { full: 'Stuk/jszip', use: '브라우저 ZIP 해제 라이브러리 — ZIP 중앙 디렉터리 구조 대조', kind: 'lib', stars: 10408, license: 'NOASSERTION', pushed: '2026-09-09', lang: 'JavaScript' },
    { full: 'DeviceFarmer/adbkit-apkreader', use: 'Node.js APK 매니페스트·DEX 요약 구현 — 필드 순서 대조', kind: 'lib', stars: 14, license: 'Apache-2.0', pushed: '2026-12-03', lang: 'TypeScript' },
    { full: 'hsiafan/apk-parser', use: 'Java APK 파서(아카이브) — 권한·컴포넌트 모델 참고', kind: 'lib', stars: 1280, license: 'BSD-2-Clause', pushed: '2022-05-21', lang: 'Java', archived: true }
  ];
  var LS_REPOS = 'jarvisOne.apkRepos.v1';

  function repoCache() { return J.readJSON(LS_REPOS, null); }

  function repoCard(repo, live) {
    var score = 0, checks = [];
    if (live) {
      var v = J.tools.verify({ full_name: repo.full, html_url: 'https://github.com/' + repo.full, owner: { login: repo.full.split('/')[0] }, stargazers_count: repo.stars || 0, forks_count: 0, pushed_at: repo.pushed || '', license: repo.license && repo.license !== 'NOASSERTION' ? { spdx_id: repo.license } : (repo.license === 'NOASSERTION' ? { spdx_id: '기타' } : null), archived: !!repo.archived, language: repo.lang, topics: [], description: repo.use, has_downloads: true });
      score = v.score;
    }
    var lic = repo.license === 'NOASSERTION' ? '기타(저장소 확인)' : (repo.license || '없음');
    return '<div class="tool-card">' +
      '<div class="tc-head"><div class="grow"><div class="repo">' + J.esc(repo.full) + '</div>' +
      '<div class="own">' + (repo.kind === 'tool' ? '분석 도구' : '라이브러리(참고)') + ' · ' + J.esc(repo.lang || '') + ' · ' + J.esc(lic) + (repo.pushed ? ' · ' + repo.pushed : '') + '</div></div>' +
      (score ? '<span class="score' + (score >= 70 ? '' : ' warn') + '">' + score + '</span>' : '') + '</div>' +
      '<div class="tc-desc">' + J.esc(repo.use) + '</div>' +
      '<div class="tc-checks">' +
      '<span class="tc-check ok">스타 ' + fmtNum(repo.stars) + '</span>' +
      '<span class="tc-check">' + (repo.archived ? '아카이브' : '최근 푸시 ' + (repo.pushed || '-')) + '</span>' +
      '<span class="tc-check">' + J.esc(lic) + '</span>' +
      '</div>' +
      '<div class="tc-actions"><a class="btn ghost sm" href="https://github.com/' + repo.full + '" target="_blank" rel="noopener">저장소 ↗</a>' +
      (repo.kind === 'tool' ? '<a class="btn ghost sm" href="https://github.com/' + repo.full + '/releases" target="_blank" rel="noopener">릴리스 ↗</a>' : '') +
      '</div></div>';
  }

  function renderRepos(liveMap) {
    var host = $('insp-repos');
    if (!host) return;
    host.innerHTML = REPOS.map(function (r) { return repoCard(r, false); }).join('');
    var note = $('insp-repos-note');
    if (note) note.textContent = liveMap ? 'GitHub에서 방금 확인한 값입니다 · 스타·라이선스·최근 활동은 공개 정보' : '2026-12-10 GitHub에서 확인한 값 · 열 때마다 갱신';
  }

  async function verifyRepos(force) {
    var host = $('insp-repos');
    if (!host) return;
    var cached = repoCache();
    if (!force && cached && Date.now() - cached.at < 12 * 3600e3) {
      var map0 = cached.data || {};
      REPOS.forEach(function (r) { var c = map0[r.full]; if (c) { r.stars = c.stars; r.license = c.license; r.pushed = c.pushed; r.archived = c.archived; r.lang = c.lang; } });
      renderRepos(true);
      return;
    }
    var map = {};
    var limitHit = false;
    for (var i = 0; i < REPOS.length; i++) {
      var r = REPOS[i];
      if (!limitHit) {
        try {
          var res = await root.fetch('https://api.github.com/repos/' + r.full, { headers: { Accept: 'application/vnd.github+json' } });
          if (res.status === 403 || res.status === 429) limitHit = true;
          else if (res.ok) {
            var d = await res.json();
            r.stars = d.stargazers_count || r.stars;
            r.license = d.license ? d.license.spdx_id : '';
            r.pushed = (d.pushed_at || '').slice(0, 10);
            r.archived = !!d.archived;
            r.lang = d.language || r.lang;
          }
        } catch (e) { limitHit = true; }
        await J.sleep(80);
      }
      map[r.full] = { stars: r.stars, license: r.license, pushed: r.pushed, archived: r.archived, lang: r.lang };
    }
    J.writeJSON(LS_REPOS, { at: Date.now(), data: map });
    renderRepos(true);
    if (limitHit) J.toast('GitHub 한도에 걸려 일부는 마지막 확인값입니다');
  }

  /* ------------------------------------------------ 파일 읽기 */
  function pickFile() {
    var inp = $('insp-file');
    if (inp) inp.click();
  }
  I.pick = pickFile;

  function setProgress(on, text, ratio) {
    var box = $('insp-progress');
    if (!box) return;
    box.hidden = !on;
    if (!on) return;
    var bar = $('insp-bar');
    if (bar) bar.style.width = Math.max(4, Math.min(100, ratio || 4)) + '%';
    var st = $('insp-status');
    if (st && text) st.textContent = text;
  }

  /* ------------------------------------------------ 설치된 앱 브리지 (안드로이드 APK 전용) */
  function bridge() {
    return (root.AndroidBridge && typeof root.AndroidBridge.listInstalledApps === 'function') ? root.AndroidBridge : null;
  }
  I.hasBridge = function () { return !!bridge(); };

  function b64ToBytes(b64) {
    var bin = root.atob(String(b64 || ''));
    var len = bin.length;
    var out = new Uint8Array(len);
    for (var i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function instRow(a, mode) {
    return '<div class="row" style="gap:6px;align-items:stretch;margin-bottom:6px">' +
      '<button class="kb-row grow" data-inst="' + J.esc(a.pkg || '') + '">' +
      '<span class="br-emoji sm" aria-hidden="true">📦</span>' +
      '<span class="grow"><b>' + J.esc(a.name || a.pkg || '앱') + '</b>' +
      '<span>' + J.esc(a.pkg || '') + (a.ver ? ' · v' + J.esc(a.ver) : '') + ' · ' + fmtBytes(a.size || 0) + '</span></span>' +
      (a.split ? '<span class="kb-rec">분할</span>' : '') + '</button>' +
      (mode === 'export' ? '<button class="btn primary sm" data-exp="' + J.esc(a.pkg || '') + '" aria-label="' + J.esc((a.name || a.pkg) + ' APK 내보내기') + '">💾</button>' : '') +
      '</div>';
  }

  /* 📱 내 폰 설치 앱 목록 (mode: '' 분석 · 'export' APK 내보내기) */
  function listInstalled(mode) {
    mode = mode || '';
    var br = bridge();
    if (!br) {
      J.sheet({
        title: mode === 'export' ? '💾 설치된 앱 APK 내보내기' : '📱 내 폰 설치 앱',
        body: (mode === 'export'
          ? '<p class="small muted" style="line-height:1.7">설치된 앱을 APK 파일로 꺼내는 기능은 <b>알파 에이전트 안드로이드 앱</b>에서만 됩니다. 브라우저는 다른 앱의 파일을 읽을 수 없습니다.</p>'
            + '<div class="card" style="margin-top:10px"><b>이렇게 동작합니다 (APK)</b><p class="xs muted" style="line-height:1.7;margin-top:6px">① 내 폰 설치 앱에서 앱을 고릅니다 ② base.apk(분할 앱은 base+split을 묶은 .xapk)를 만들어 ③ 저장 위치를 당신이 직접 고릅니다. 파일은 서버로 가지 않습니다.</p></div>'
            + '<div class="row wrap mt12" style="gap:8px"><a class="btn primary sm grow" href="' + J.APK_URL + '" target="_blank" rel="noopener">앱(APK) 받기 ↗</a>'
            + '<button class="btn ghost sm grow" id="li-pick">APK 파일 고르기</button></div>'
          : '<p class="small muted" style="line-height:1.7">폰에 설치된 앱(플레이 스토어에서 받은 앱 포함)의 APK를 바로 읽는 기능은 <b>알파 에이전트 안드로이드 앱</b>에서만 됩니다. 브라우저는 다른 앱의 파일을 읽을 수 없습니다.</p>'
            + '<div class="row wrap mt12" style="gap:8px"><a class="btn primary sm grow" href="' + J.APK_URL + '" target="_blank" rel="noopener">앱(APK) 받기 ↗</a>'
            + '<button class="btn ghost sm grow" id="li-pick">APK 파일 고르기</button></div>'
            + '<p class="xs muted mt12">지금도 폰에 있는 .apk 파일을 직접 골라 분석할 수 있습니다.</p>'),
        onMount: function (s) {
          s.querySelector('#li-pick').addEventListener('click', function () {
            J.closeSheet();
            var f = $('insp-file'); if (f) f.click();
          });
        }
      });
      return;
    }
    var raw = '', list = [];
    try { raw = br.listInstalledApps() || '[]'; } catch (e) { raw = '[]'; }
    try { list = JSON.parse(raw) || []; } catch (e) { list = []; }
    if (!list.length) {
      J.sheet({
        title: '📱 내 폰 설치 앱',
        body: '<p class="small muted" style="line-height:1.7">설치된 앱 목록을 읽지 못했습니다. 폰 설정에서 이 앱의 “설치된 앱 확인”을 허용했는지 확인해 주세요.</p>' +
          '<button class="btn ghost block mt12" id="li-pick2">APK 파일 고르기</button>',
        onMount: function (s) {
          s.querySelector('#li-pick2').addEventListener('click', function () { J.closeSheet(); var f = $('insp-file'); if (f) f.click(); });
        }
      });
      return;
    }
    list.sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
    var byPkg = {};
    list.forEach(function (a) { if (a && a.pkg) byPkg[a.pkg] = a; });
    J.sheet({
      title: (mode === 'export' ? '💾 APK로 내보낼 앱 고르기 · ' : '📱 내 폰 설치 앱 ') + list.length + '개',
      body: '<p class="xs muted" style="margin-bottom:8px">' + (mode === 'export'
        ? '💾 를 누르면 base.apk(분할 앱은 .xapk)를 만들어 저장 위치를 직접 고르게 합니다. 파일은 기기 밖으로 나가지 않습니다.'
        : '고르면 저장 위치(publicSourceDir)에서 APK를 읽어 바로 분해합니다. 파일은 기기 밖으로 나가지 않습니다.') + '</p>' +
        '<div class="search" style="margin:0 0 8px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '<input type="search" id="li-q" placeholder="앱 이름 · 패키지 검색" enterkeyhint="search" aria-label="설치된 앱 검색"></div>' +
        '<div class="kb-list" id="li-list">' + list.slice(0, 300).map(function (a) { return instRow(a, mode); }).join('') + '</div>' +
        (list.length > 300 ? '<p class="xs muted">300개까지만 표시합니다. 검색으로 찾아 주세요.</p>' : ''),
      onMount: function (sheet) {
        var q = sheet.querySelector('#li-q');
        q.addEventListener('input', function () {
          var v = this.value.trim().toLowerCase();
          sheet.querySelectorAll('[data-inst]').forEach(function (b) {
            var row = b.parentElement;
            b.hidden = !!v && b.innerText.toLowerCase().indexOf(v) === -1;
            if (row) {
              var ex = row.querySelector('[data-exp]');
              if (ex) ex.hidden = b.hidden;
            }
          });
        });
        sheet.querySelectorAll('[data-inst]').forEach(function (b) {
          b.addEventListener('click', function () {
            var a = byPkg[b.dataset.inst];
            if (!a) return;
            J.closeSheet();
            if (mode === 'export') exportInstalledApp(a); else readInstalledApp(a);
          });
        });
        sheet.querySelectorAll('[data-exp]').forEach(function (b) {
          b.addEventListener('click', function (e) {
            e.stopPropagation();
            var a = byPkg[b.dataset.exp];
            if (a) exportInstalledApp(a);
          });
        });
      }
    });
  }
  I.listInstalled = listInstalled;

  /* v1.6.3 — 💾 설치된 앱을 APK(.xapk)로 내보내기 */
  function exportInstalledApp(a) {
    var br = bridge();
    if (!br || typeof br.exportApk !== 'function') {
      J.toast('APK 내보내기는 알파 에이전트 앱에서만 됩니다');
      return;
    }
    var info = {};
    try { info = JSON.parse(br.getInstalledApkInfo(a.pkg) || '{}'); } catch (e) { info = {}; }
    var splits = (info.splits || []).filter(function (x) { return x && x !== info.path; });
    var size = Number(info.size || a.size || 0);
    J.sheet({
      title: '💾 APK로 내보내기',
      body: '<div class="card"><div class="card-title">' + J.esc(a.name || a.pkg) + '</div>'
        + '<div class="card-sub">' + J.esc(a.pkg || '') + (a.ver ? ' · v' + J.esc(a.ver) : '') + ' · ' + fmtBytes(size) + '</div>'
        + '<p class="xs muted" style="margin-top:8px;line-height:1.6">' + (splits.length
          ? '분할 APK ' + splits.length + '개가 있습니다. base.apk + split 을 묶어 <b>.xapk</b> 하나로 만듭니다(설치하려면 XAPK 설치 앱 필요).'
          : '단일 APK입니다. <b>.apk</b> 하나로 저장합니다.') + '</p></div>'
        + '<div class="row mt12" style="gap:8px"><button class="btn primary grow" id="apkx-go">💾 저장 위치 고르기</button>'
        + '<button class="btn ghost" id="apkx-cancel">취소</button></div>'
        + '<p class="xs muted mt8">파일은 폰 안에서만 만들어지고, 서버로 보내지 않습니다.</p>',
      onMount: function (s) {
        s.querySelector('#apkx-cancel').addEventListener('click', function () { J.closeSheet(); });
        s.querySelector('#apkx-go').addEventListener('click', function () {
          var btn = s.querySelector('#apkx-go');
          btn.disabled = true; btn.textContent = '만드는 중…';
          var out;
          try { out = JSON.parse(br.exportApk(a.pkg) || '{}'); }
          catch (e) { out = { ok: false, error: (e && e.message) || '내보내지 못했습니다' }; }
          if (out && out.ok) {
            J.toast('💾 ' + out.name + ' · ' + fmtBytes(out.bytes || 0) + ' — 저장 위치를 골라 주세요');
            J.closeSheet();
          } else {
            btn.disabled = false; btn.textContent = '다시 시도';
            J.toast('내보내지 못했습니다: ' + ((out && out.error) || '알 수 없는 오류'));
          }
        });
      }
    });
  }
  I.exportInstalledApp = exportInstalledApp;

  /* 선택한 설치 앱의 APK 읽기 → 분석 */
  async function readInstalledApp(item) {
    var br = bridge();
    if (!br || I.busy || I.reading) return;
    var info = {};
    try { info = JSON.parse(br.getInstalledApkInfo(item.pkg) || '{}'); } catch (e) { info = {}; }
    var size = Number(info.size || item.size || 0);
    if (!size) { J.toast('APK 저장 위치를 읽지 못했습니다'); return; }
    if (size > MAX_APK) { J.toast('파일이 너무 큽니다 (최대 ' + fmtBytes(MAX_APK) + ')'); return; }
    var CHUNK = 2 * 1024 * 1024;
    var all = new Uint8Array(size);
    var got = 0;
    I.reading = true;
    setProgress(true, '📱 ' + (item.name || item.pkg) + ' APK를 여는 중…', 4);
    try {
      while (got < size) {
        var want = Math.min(CHUNK, size - got);
        var b64 = '';
        try { b64 = br.readApkChunk(item.pkg, got, want) || ''; } catch (e) { b64 = ''; }
        if (!b64) break;
        var bytes = b64ToBytes(b64);
        if (!bytes.length) break;
        if (got + bytes.length > size) bytes = bytes.subarray(0, size - got);
        all.set(bytes, got);
        got += bytes.length;
        setProgress(true, '📱 APK 읽는 중… ' + fmtBytes(got) + ' / ' + fmtBytes(size), Math.max(4, Math.round(got / size * 38)));
        await J.sleep(0);
      }
      if (!got) {
        setProgress(false);
        J.sheet({
          title: 'APK를 읽지 못했습니다',
          body: '<p class="small muted" style="line-height:1.7">이 앱의 APK 파일에 접근할 수 없습니다(제조사 보호·앱 번들). 브라우저에서 .apk 파일을 직접 골라 분석해 보세요.</p>' +
            '<button class="btn ghost block mt12" id="ri-pick">APK 파일 고르기</button>',
          onMount: function (s) { s.querySelector('#ri-pick').addEventListener('click', function () { J.closeSheet(); var f = $('insp-file'); if (f) f.click(); }); }
        });
        return;
      }
      var buf = all.buffer.slice(0, got);
      I.fromPhone = { pkg: item.pkg, name: item.name || item.pkg, splits: info.splits || [] };
      await analyzeBuffer(buf, (item.name || item.pkg) + '.apk', item.pkg);
      if ((info.splits || []).length) J.toast('App Bundle 앱 — base.apk로 분석하고 분할 리소스는 안내만 합니다');
      else J.toast('📱 ' + (item.name || item.pkg) + ' 분석 완료');
    } catch (e) {
      setProgress(false);
      J.toast('APK를 읽지 못했습니다: ' + J.aiFriendly(e));
    } finally {
      I.reading = false;
    }
  }
  I.readInstalledApp = readInstalledApp;

  /* ------------------------------------------------ APK 분석 (파일 · 설치 앱 공용) */
  async function analyzeBuffer(buf, name, pkg) {
    if (I.busy) return;
    if (!buf) return;
    if (buf.byteLength > MAX_APK) { J.toast('파일이 너무 큽니다 (최대 ' + fmtBytes(MAX_APK) + ')'); return; }
    I.busy = true;
    I.aiText = '';
    setProgress(true, '① ZIP 구조를 읽는 중…', 42);
    var t0 = Date.now();
    try {
      setProgress(true, '② 매니페스트 · DEX · assets를 뜯는 중…', 62);
      I._bytes = new Uint8Array(buf);
      var result = await readApk(buf, name || 'app.apk');
      result.took = Date.now() - t0;
      if (pkg) { result.installed = { pkg: pkg, source: 'phone' }; }
      I.result = result;
      I.tab = 'overview';
      I.twinPlan = '';
      setProgress(false);
      renderResult();
      /* 🧠 두뇌에 자동 연결 (v1.4.0) — 나중에 한 번에 동기화할 수 있게 쌓아 둡니다 */
      try {
        if (J.brain && J.brain.push) {
          var mf = result.manifest || {};
          var perm = (mf.permissions || []).map(function (p) { return p.name || p; }).slice(0, 12);
          J.brain.push({
            key: 'apk:' + (name || '') + ':' + (mf.package || '') + ':' + Math.round((result.file && result.file.size) || 0),
            type: 'apk',
            title: '🔍 ' + (name || 'APK') + ' 분석',
            body: '**패키지** ' + (mf.package || '-') + ' ' + (mf.versionName || '') + '\n' +
              '**파일** ' + (name || '-') + ' · ' + fmtBytes((result.file && result.file.size) || 0) + ' · 파일 ' + ((result.zip && result.zip.fileCount) || 0) + '개\n' +
              '**권한** ' + (perm.length ? perm.join(', ') : '없음') + '\n' +
              '**SDK** min ' + (mf.minSdk || '-') + ' / target ' + (mf.targetSdk || '-')
          });
        }
      } catch (eHook) {}
      J.toast('분석 완료 · ' + result.manifest.package);
    } catch (e) {
      setProgress(false);
      var msg = String(e && e.message || e);
      J.sheet({
        title: '분석하지 못했습니다',
        body: '<p class="small" style="line-height:1.7">' + J.esc(msg) + '</p>' +
          '<p class="small muted" style="margin-top:8px">APK 파일이 맞는지, 다운로드가 끝난 파일인지 확인해 주세요. 압축을 풀어 둔 폴더나 XAPK 파일은 지원하지 않습니다.</p>' +
          '<button class="btn primary block mt12" id="insp-err-ok">확인</button>',
        onMount: function (s) { s.querySelector('#insp-err-ok').addEventListener('click', J.closeSheet); }
      });
    } finally {
      I.busy = false;
    }
  }
  I.analyzeBuffer = analyzeBuffer;

  async function analyzeFile(file) {
    if (I.busy) return;
    if (!file) return;
    if (file.size > MAX_APK) { J.toast('파일이 너무 큽니다 (최대 ' + fmtBytes(MAX_APK) + ')'); return; }
    I.fromPhone = null;
    var buf;
    try { buf = await file.arrayBuffer(); } catch (e) { J.toast('파일을 읽지 못했습니다'); return; }
    await analyzeBuffer(buf, file.name);
  }
  I.analyzeFile = analyzeFile;

  function renderResult() {
    var host = $('insp-result');
    var r = I.result;
    if (!host || !r) return;
    var m = r.manifest, app = m.application || {};
    var levelOf = function (lv) { return lv === 'danger' ? 'warn' : lv === 'warn' ? 'warn' : 'ok'; };
    var date = new Date();
    host.innerHTML =
      '<div class="card insp-head">' +
      '<div class="insp-app"><div class="insp-mono" aria-hidden="true">' + J.esc((m.package || 'AP').slice(0, 1).toUpperCase()) + '</div>' +
      '<div class="grow" style="min-width:0"><b class="insp-pkg">' + J.esc(m.package || '패키지 미상') + '</b>' +
      '<span class="insp-sub">' + J.esc(r.file.name) + ' · ' + fmtBytes(r.file.size) + '</span>' +
      '<span class="insp-sub">v' + J.esc(m.versionName || '?') + ' (' + J.esc(m.versionCode || '?') + ') · minSdk ' + J.esc(m.minSdk || '?') + ' · targetSdk ' + J.esc(m.targetSdk || '?') + '</span></div></div>' +
      '<div class="insp-stats">' +
      statBox(fmtNum(r.zip.fileCount), '파일') +
      statBox(fmtBytes(r.zip.usize), '압축 전') +
      statBox(fmtNum(r.dex.classes), '클래스') +
      statBox(String(m.permissions.length), '권한') +
      statBox(String(r.assets.count), 'assets 코드') +
      '</div>' +
      '<div class="insp-fp">SHA-256 <b>' + J.esc(r.file.sha256 ? J.clip(r.file.sha256, 16) + '…' + r.file.sha256.slice(-8) : '계산 안 됨') + '</b></div>' +
      '</div>' +
      '<div class="chips insp-tabs">' +
      [['overview', '📋 개요'], ['perm', '🔑 권한 ' + m.permissions.length], ['comp', '🧱 구성요소'], ['dex', '🧬 코드·DEX'], ['assets', '📂 assets'], ['repos', '🐙 오픈소스 검증']].map(function (t) {
        return '<button class="chip sm' + (I.tab === t[0] ? ' on' : '') + '" data-insp-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') +
      '</div>' +
      '<div id="insp-body"></div>';
    renderBody();
    host.querySelectorAll('.insp-tabs [data-insp-tab]').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.dataset.inspTab); });
    });
    host.classList.add('ready');
  }

  function statBox(v, k) {
    return '<div class="isb"><b>' + v + '</b><span>' + k + '</span></div>';
  }

  function bars(dirs, total) {
    var order = ['assets', 'res', 'dex', 'lib', 'META-INF', 'kotlin', '기타'];
    var colors = { assets: 'var(--brand-2)', res: 'var(--gold)', dex: 'var(--brand)', lib: 'var(--warn)', 'META-INF': 'var(--faint)', kotlin: '#6C8CD5', '기타': 'var(--line-2)' };
    var rows = order.filter(function (k) { return dirs[k] && dirs[k].size > 0; });
    return '<div class="insp-bars">' + rows.map(function (k) {
      var d = dirs[k];
      var p = pct(d.size, total);
      return '<div class="ibar" title="' + k + '">' +
        '<div class="ibar-fill" style="width:' + Math.max(2, p) + '%;background:' + colors[k] + '"></div>' +
        '<span class="ibar-k">' + k + '</span><span class="ibar-v">' + fmtBytes(d.size) + ' · ' + d.count + '개</span></div>';
    }).join('') + '</div>';
  }

  function findingRow(f) {
    var cls = f.level === 'danger' ? 'danger' : f.level === 'warn' ? 'warn' : 'info';
    return '<div class="insp-finding ' + cls + '"><b>' + J.esc(f.title) + '</b><span>' + J.esc(f.detail) + '</span>' +
      (f.samples && f.samples.length ? '<code>' + f.samples.map(function (s) { return J.esc(s); }).join('<br>') + '</code>' : '') + '</div>';
  }

  function renderBody() {
    var host = $('insp-body');
    var r = I.result;
    if (!host || !r) return;
    var m = r.manifest, d = r.dex, app = m.application || {};
    if (I.tab === 'overview') {
      host.innerHTML =
        '<div class="card wrap">' +
        '<div class="card-title">🗂️ 구조 한눈에</div>' +
        '<div class="card-sub">' + fmtNum(r.zip.count) + '개 항목 · 압축 전 ' + fmtBytes(r.zip.usize) + ' (압축률 ' + r.zip.ratio + '%) · DEX ' + d.files.length + '개 · DEX 버전 ' + J.esc(d.files[0] ? d.files[0].version : '?') + '</div>' +
        bars(r.zip.dirs, r.zip.usize) +
        (r.zip.abis.length ? '<div class="row wrap mt8"><span class="xs muted">네이티브 라이브러리</span>' + r.zip.abis.map(function (a) { return '<span class="pill">' + J.esc(a) + '</span>'; }).join('') + '</div>' : '') +
        '</div>' +
        '<div class="card wrap">' +
        '<div class="card-title">🔎 운영 방식 단서</div>' +
        '<div class="card-sub">DEX 클래스 이름에서 찾은 프레임워크·SDK입니다. 이 앱이 어떻게 만들어졌는지 보여 줍니다.</div>' +
        (d.frameworks.length ? '<div class="insp-fw">' + d.frameworks.map(function (f) {
          return '<div class="fwrow"><b>' + J.esc(f.name) + '</b><span>' + J.esc(f.why) + '</span></div>';
        }).join('') + '</div>' : '<p class="small muted">특별한 프레임워크 흔적이 없습니다. 표준 안드로이드(Java/Kotlin) 앱으로 보입니다.</p>') +
        '<div class="mt12"><button class="btn soft sm" id="insp-fw-ai">🤖 이 구조로 무엇을 하는 앱인지 묻기</button></div>' +
        '</div>' +
        '<div class="card wrap">' +
        '<div class="card-title">⚠️ 주의해서 볼 점</div>' +
        (r.findings.length ? r.findings.map(findingRow).join('') : '<p class="small muted">눈에 띄는 위험 신호가 없습니다.</p>') +
        '</div>' +
        aiCard() +
        '<div class="card wrap">' +
        '<div class="card-title">🌐 네트워크 주소</div>' +
        '<div class="card-sub">앱 안에 적힌 주소 ' + fmtNum(d.urls.length) + '개 (https ' + d.httpsCount + ' · http ' + d.httpCount + ')</div>' +
        '<div class="chips" style="padding:8px 0 0">' + d.hosts.slice(0, 10).map(function (h) {
          return '<span class="pill">' + J.esc(h.host) + ' · ' + h.count + '</span>';
        }).join('') + '</div>' +
        '</div>' +
        '<div class="row wrap" style="margin-top:12px">' +
        '<button class="btn soft sm grow" data-insp-tab="dex">코드·DEX 더 보기</button>' +
        '<button class="btn ghost sm grow" id="insp-manifest">AndroidManifest.xml 보기</button>' +
        '</div>' +
        '<div class="card wrap" style="margin-top:12px">' +
        '<div class="card-title">📄 분석 보고서</div>' +
        '<div class="card-sub">지금 화면의 내용을 .md 파일로 저장합니다. 나중에 비교하거나 AI TALK에 붙여넣을 수 있습니다.</div>' +
        '<div class="row wrap mt12"><button class="btn ghost sm" id="insp-report">.md 저장</button>' +
        '<button class="btn ghost sm" id="insp-xml">매니페스트 .xml 저장</button></div>' +
        '</div>';
    } else if (I.tab === 'perm') {
      var groups = { danger: [], special: [], normal: [], unknown: [] };
      m.permissions.forEach(function (p) { (groups[p.level] || groups.unknown).push(p); });
      host.innerHTML =
        '<div class="card wrap"><div class="card-title">🔑 권한 ' + m.permissions.length + '개</div>' +
        '<div class="chips" style="padding:8px 0 2px">' +
        '<span class="pill warn">위험 ' + (groups.danger.length || 0) + '</span>' +
        '<span class="pill warn">특수 ' + (groups.special.length || 0) + '</span>' +
        '<span class="pill">보통 ' + (groups.normal.length || 0) + '</span>' +
        (groups.unknown.length ? '<span class="pill">기타 ' + groups.unknown.length + '</span>' : '') +
        '</div>' +
        '<div class="card-sub" style="margin-top:8px">위험·특수 권한은 설치하거나 설정에서 허용할 때 한 번 더 확인하세요. 쓰지 않는 앱이라면 지우는 편이 안전합니다.</div>' +
        '</div>' +
        permGroup('위험 권한', '기기 안의 민감한 정보에 접근합니다.', groups.danger) +
        permGroup('특수 권한', '설정 화면에서 따로 허용해야 동작합니다.', groups.special) +
        permGroup('보통 권한', '위험도가 낮지만 어떤 기능을 쓰는지 알 수 있습니다.', groups.normal) +
        permGroup('기타', '분류표에 없는 권한입니다.', groups.unknown) +
        '<div class="card wrap"><div class="card-sub">같은 이름의 권한도 앱마다 쓰는 목적이 다를 수 있습니다. 위 권한이 실제로 어디에 쓰이는지는 <b>🧬 코드·DEX</b>의 패키지·주소와 함께 보세요.</div></div>';
    } else if (I.tab === 'comp') {
      var total = 0;
      Object.keys(m.components).forEach(function (k) { total += m.components[k].length; });
      host.innerHTML =
        '<div class="card wrap"><div class="card-title">🧱 구성요소 ' + total + '개</div>' +
        '<div class="card-sub">앱을 이루는 화면(activity)·서비스·방송 수신기·데이터 제공자입니다. <b>내보냄</b>은 다른 앱이 호출할 수 있다는 뜻입니다.</div>' +
        (m.mainActivity ? '<div class="insp-main"><span class="pill ok">첫 화면</span><code>' + J.esc(m.mainActivity) + '</code></div>' : '') +
        '</div>' +
        compGroup('activity', '화면', m.components.activity.concat(m.components['activity-alias'])) +
        compGroup('service', '백그라운드 서비스', m.components.service) +
        compGroup('receiver', '방송 수신기', m.components.receiver) +
        compGroup('provider', '데이터 제공자', m.components.provider) +
        '<div class="card wrap"><div class="card-title">📡 기능 요구</div>' +
        (m.features.length ? m.features.map(function (f) {
          return '<div class="set-row" style="border-top:1px solid var(--line)"><div class="stx"><b>' + J.esc(String(f.name).replace('android.hardware.', '')) + '</b><span>' + (f.required ? '필수' : '선택') + '</span></div></div>';
        }).join('') : '<p class="small muted">따로 요구하는 하드웨어가 없습니다.</p>') +
        '</div>';
    } else if (I.tab === 'dex') {
      host.innerHTML =
        '<div class="card wrap"><div class="card-title">🧬 DEX ' + d.files.length + '개 · 클래스 ' + fmtNum(d.classes) + '</div>' +
        '<div class="card-sub">메서드 ' + fmtNum(d.methods) + ' · 필드 ' + fmtNum(d.fields) + ' · 문자열 ' + fmtNum(d.strings) + (d.truncated ? ' (앞부분만 검색)' : '') + '</div>' +
        '<div class="insp-dex">' + d.files.map(function (f) {
          return '<div class="dlrow"><b>' + J.esc(f.name) + '</b><span>DEX ' + J.esc(f.version) + ' · 클래스 ' + fmtNum(f.classes) + ' · 메서드 ' + fmtNum(f.methods) + ' · ' + fmtBytes(f.size) + '</span></div>';
        }).join('') + '</div></div>' +
        '<div class="card wrap"><div class="card-title">🔍 코드 검색</div>' +
        '<div class="card-sub">클래스 이름이나 앱 안의 문자열을 직접 찾아봅니다. (예: api, token, http, 결제)</div>' +
        '<input id="insp-q" type="search" placeholder="찾을 문자열" enterkeyhint="search" style="width:100%;margin-top:10px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">' +
        '<div id="insp-q-out" class="insp-qout"></div></div>' +
        '<div class="card wrap"><div class="card-title">🌐 주소 ' + d.urls.length + '개</div>' +
        (d.urls.length ? '<div class="insp-urls">' + d.urls.slice(0, 60).map(function (u) {
          return '<button class="urow" data-copyurl="' + J.esc(u.url) + '"><span class="us">' + (/^http:/i.test(u.url) ? 'http' : 'https') + '</span><span class="uu">' + J.esc(J.clip(u.url, 120)) + '</span><span class="uc">' + u.count + '</span></button>';
        }).join('') + '</div>' : '<p class="small muted">앱 안에서 주소를 찾지 못했습니다.</p>') +
        '<p class="xs muted mt8">주소를 누르면 복사됩니다. 평문 http는 <b>http</b>로 표시했습니다.</p></div>' +
        '<div class="card wrap"><div class="card-title">📦 패키지 (상위 ' + d.packages.length + ')</div>' +
        '<div class="insp-pkgs">' + d.packages.map(function (p) {
          return '<div class="pkgrow"><span>' + J.esc(p.name) + '</span><b>' + p.count + '</b></div>';
        }).join('') + '</div></div>' +
        '<div class="card wrap"><div class="card-title">🔐 의심 문자열</div>' +
        '<div class="card-sub">키·비밀번호처럼 보이는 문자열입니다. 있다고 해서 악성은 아니지만, 앱에 넣은 키는 누구나 꺼낼 수 있습니다.</div>' +
        '<div class="chips" style="padding:8px 0 0">' +
        '<span class="pill' + (d.secrets.googleKey.length ? ' warn' : '') + '">구글 키 ' + d.secrets.googleKey.length + '</span>' +
        '<span class="pill' + (d.secrets.awsKey.length ? ' warn' : '') + '">AWS 키 ' + d.secrets.awsKey.length + '</span>' +
        '<span class="pill' + (d.secrets.privateKey ? ' warn' : '') + '">개인키 ' + d.secrets.privateKey + '</span>' +
        '</div>' +
        (d.secrets.suspicious.length ? '<code class="insp-code">' + d.secrets.suspicious.map(function (s) { return J.esc(s); }).join('\n') + '</code>' : '') +
        '</div>';
      bindDexSearch();
    } else if (I.tab === 'assets') {
      host.innerHTML =
        '<div class="card wrap"><div class="card-title">📂 assets 코드 ' + r.assets.count + '개</div>' +
        '<div class="card-sub">웹뷰·하이브리드 앱이면 여기에 실제 HTML/JS/CSS가 들어 있습니다. 눌러서 바로 읽어 보세요. (' + fmtBytes(r.assets.size) + ')</div>' +
        (r.assets.texts.length ? '<div class="assetlist">' + r.assets.texts.map(function (a) {
          var ext = (a.name.match(/\.([a-z0-9]+)$/i) || [])[1] || '';
          return '<button class="arow" data-asset="' + J.esc(a.name) + '"><span class="aext">' + J.esc(ext.toUpperCase()) + '</span><span class="anm">' + J.esc(a.name.replace(/^assets\//, '')) + '</span><span class="asz">' + fmtBytes(a.size) + '</span></button>';
        }).join('') + '</div>' : '<p class="small muted">assets 안에 텍스트 코드가 없습니다. (이미지·데이터만 있거나 네이티브 앱)</p>') +
        '</div>' +
        '<div class="card wrap"><div class="card-title">🎨 리소스 · 라이브러리</div>' +
        '<div class="card-sub">res 폴더 ' + ((r.zip.dirs.res && r.zip.dirs.res.count) || 0) + '개 파일 · lib ' + ((r.zip.dirs.lib && r.zip.dirs.lib.count) || 0) + '개 파일</div>' +
        '<div class="chips" style="padding:8px 0 0">' + (r.zip.abis.length ? r.zip.abis.map(function (a) { return '<span class="pill">' + J.esc(a) + '</span>'; }).join('') : '<span class="pill">네이티브 없음(순수 Java/Kotlin)</span>') + '</div>' +
        '</div>';
    } else if (I.tab === 'repos') {
      host.innerHTML =
        '<div class="card wrap"><div class="card-title">🐙 GitHub에서 찾아 검증한 오픈소스</div>' +
        '<div class="card-sub">이 모듈은 아래 라이브러리의 코드를 복사해 넣지 않았습니다. 형식(ZIP·AXML·DEX)을 직접 구현하고, 같은 일을 하는 검증된 구현과 대조했습니다. 스타·라이선스·최근 활동은 GitHub 공개 API로 확인합니다.</div>' +
        '<div class="row mt12"><button class="btn soft sm" id="insp-repos-refresh">다시 확인</button></div></div>' +
        '<div id="insp-repos"><div class="tools-status">🔎 GitHub에서 확인하는 중…</div></div>' +
        '<p class="xs muted center mt12" id="insp-repos-note"></p>' +
        '<div class="card wrap"><div class="card-title">🛠️ 심화 디컴파일</div>' +
        '<div class="card-sub">난독화된 전체 Java/Kotlin 코드가 필요하면 아래 도구를 쓰세요. 이 앱은 폰 안에서 매니페스트·DEX 문자열까지만 봅니다.</div>' +
        '<div class="insp-fw">' +
        '<div class="fwrow"><b>AppManager (폰)</b><span>설치된 앱의 권한·서비스·추적기를 폰에서 바로 확인. APK 분석도 지원합니다.</span></div>' +
        '<div class="fwrow"><b>JADX (PC)</b><span>APK를 Java 코드로 디컴파일하고 검색합니다. jadx-gui로 열고 Ctrl+Shift+F로 문자열을 찾으세요.</span></div>' +
        '<div class="fwrow"><b>Apktool (PC)</b><span>매니페스트·리소스를 원래 XML로 풀어 줍니다. smali 코드까지 볼 수 있습니다.</span></div>' +
        '</div>' +
        '<div class="row wrap mt12"><a class="btn ghost sm" href="https://github.com/skylot/jadx/releases" target="_blank" rel="noopener">JADX 받기 ↗</a>' +
        '<a class="btn ghost sm" href="https://github.com/MuntashirAkon/AppManager/releases" target="_blank" rel="noopener">AppManager 받기 ↗</a></div>' +
        '</div>' +
        '<div class="card wrap"><div class="card-title">🔒 안전 안내</div>' +
        '<div class="card-sub">본인이 쓰는 앱이나 허락받은 APK만 분석하세요. 앱을 뜯어 고쳐 다시 설치하는 것은 이용약관·저작권에 어긋날 수 있고, 서명이 바뀌면 정상 업데이트가 되지 않습니다.</div></div>';
      verifyRepos(false);
    }
    bindBody();
  }

  function aiCard() {
    return '<div class="card wrap insp-ai" id="insp-ai">' +
      '<div class="card-title">🤖 AI 운영 방식 요약</div>' +
      '<div class="card-sub">추출한 매니페스트·SDK·주소·코드 목록을 AI에게 넘겨 “이 앱이 어떤 구조로 어떻게 작동하는지” 쉬운 한국어로 설명합니다. 열쇠가 없으면 기기 안에서 규칙으로 요약합니다.</div>' +
      '<div class="row wrap mt12">' +
      '<button class="btn primary sm grow" id="insp-ai-go">🤖 AI 분석</button>' +
      '<button class="btn soft sm" id="insp-ai-build">🛠️ 이 구조로 앱 만들기</button>' +
      '<button class="btn ghost sm" id="insp-ai-talk">💬 오마주 토론</button>' +
      '<button class="btn soft sm" id="insp-ai-twin">🧬 이란성 쌍둥이 앱</button>' +
      '</div>' +
      '<div class="insp-ai-out" id="insp-ai-out">' + (I.aiText ? J.md(I.aiText) : '') + '</div>' +
      '</div>';
  }

  function permGroup(title, sub, list) {
    if (!list.length) return '';
    var order = { danger: 0, special: 1, normal: 2, unknown: 3 };
    list.sort(function (a, b) { return (order[a.level] || 9) - (order[b.level] || 9); });
    return '<div class="card wrap"><div class="card-title">' + title + ' <span class="pill">' + list.length + '</span></div>' +
      '<div class="card-sub">' + sub + '</div>' +
      '<div class="permlist">' + list.map(function (p) {
        return '<div class="prow ' + p.level + '"><span class="pdot"></span>' +
          '<div class="grow" style="min-width:0"><b>' + J.esc(p.label) + '</b><span>' + J.esc(p.why) + '</span>' +
          '<code>' + J.esc(p.short) + '</code></div>' +
          '<span class="plevel">' + LEVEL_LABEL[p.level] + '</span></div>';
      }).join('') + '</div></div>';
  }

  function compGroup(type, label, list) {
    if (!list.length) return '';
    return '<div class="card wrap"><div class="card-title">' + label + ' <span class="pill">' + list.length + '</span></div>' +
      '<div class="complist">' + list.map(function (c) {
        return '<div class="crow">' +
          '<div class="grow" style="min-width:0"><b>' + J.esc(c.name) + '</b>' +
          (c.actions.length ? '<span>' + J.esc(c.actions.map(function (a) { return a.replace('android.intent.action.', '').replace('android.intent.category.', ''); }).join(' · ')) + '</span>' : '') +
          (c.schemes.length ? '<code>' + J.esc(c.schemes.join(' ')) + '</code>' : '') +
          (c.permission ? '<span>권한: ' + J.esc(c.permission) + '</span>' : '') + '</div>' +
          '<span class="pill ' + (c.exported ? 'warn' : '') + '">' + (c.exported ? '내보냄' : '내부') + '</span>' +
          '</div>';
      }).join('') + '</div></div>';
  }

  function bindBody() {
    var host = $('insp-body');
    if (!host) return;
    host.querySelectorAll('[data-insp-tab]').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.dataset.inspTab); });
    });
    host.querySelectorAll('[data-copyurl]').forEach(function (b) {
      b.addEventListener('click', function () { J.copy(b.dataset.copyurl); });
    });
    host.querySelectorAll('[data-asset]').forEach(function (b) {
      b.addEventListener('click', function () { openAsset(b.dataset.asset); });
    });
    var aiGo = host.querySelector('#insp-ai-go');
    if (aiGo) aiGo.addEventListener('click', aiSummary);
    var aiBuild = host.querySelector('#insp-ai-build');
    if (aiBuild) aiBuild.addEventListener('click', homageBuild);
    var aiTalk = host.querySelector('#insp-ai-talk');
    if (aiTalk) aiTalk.addEventListener('click', homageTalk);
    var aiTwin = host.querySelector('#insp-ai-twin');
    if (aiTwin) aiTwin.addEventListener('click', twinApp);
    var fwAi = host.querySelector('#insp-fw-ai');
    if (fwAi) fwAi.addEventListener('click', function () { setTab('overview'); aiSummary(); });
    var man = host.querySelector('#insp-manifest');
    if (man) man.addEventListener('click', showManifest);
    var rep = host.querySelector('#insp-report');
    if (rep) rep.addEventListener('click', saveReport);
    var xml = host.querySelector('#insp-xml');
    if (xml) xml.addEventListener('click', function () {
      J.download((I.result.manifest.package || 'manifest') + '-AndroidManifest.xml', I.result.manifest.xml, 'application/xml');
    });
    var refresh = host.querySelector('#insp-repos-refresh');
    if (refresh) refresh.addEventListener('click', function () { verifyRepos(true); });
  }

  function setTab(tab) {
    I.tab = tab;
    if (tab === 'repos' && I.result) {
      // 상단 탭 상태 갱신
      doc.querySelectorAll('.insp-tabs [data-insp-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.inspTab === tab); });
      renderBody();
      return;
    }
    doc.querySelectorAll('.insp-tabs [data-insp-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.inspTab === tab); });
    renderBody();
  }

  function bindDexSearch() {
    var q = $('insp-q');
    if (!q) return;
    var out = $('insp-q-out');
    var d = I.result.dex;
    var run = function () {
      var v = q.value.trim().toLowerCase();
      if (!v) { out.innerHTML = ''; return; }
      var cls = [], strs = [];
      for (var i = 0; i < d.classList.length && cls.length < 40; i++) {
        if (d.classList[i].toLowerCase().indexOf(v) !== -1) cls.push(d.classList[i]);
      }
      for (var k = 0; k < d.stringList.length && strs.length < 40; k++) {
        if (d.stringList[k].toLowerCase().indexOf(v) !== -1) strs.push(d.stringList[k]);
      }
      out.innerHTML =
        '<div class="qhead">클래스 ' + cls.length + (cls.length >= 40 ? '+' : '') + ' · 문자열 ' + strs.length + (strs.length >= 40 ? '+' : '') + '</div>' +
        (cls.length ? '<div class="qlist">' + cls.map(function (c) { return '<code>' + J.esc(c) + '</code>'; }).join('') + '</div>' : '') +
        (strs.length ? '<div class="qlist">' + strs.map(function (s) { return '<code>' + J.esc(J.clip(s, 160)) + '</code>'; }).join('') + '</div>' : '') +
        (!cls.length && !strs.length ? '<p class="small muted">찾는 내용이 없습니다.</p>' : '');
    };
    q.addEventListener('input', run);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  }

  function showManifest() {
    var r = I.result;
    J.sheet({
      title: 'AndroidManifest.xml',
      body: '<p class="xs muted" style="margin-bottom:8px">바이너리 XML을 사람이 읽는 형태로 되돌린 것입니다.</p>' +
        '<pre class="insp-code" style="max-height:62vh">' + J.esc(r.manifest.xml) + '</pre>' +
        '<div class="row mt12"><button class="btn soft sm grow" id="man-copy">복사</button><button class="btn ghost sm grow" id="man-save">저장</button></div>',
      onMount: function (s) {
        s.querySelector('#man-copy').addEventListener('click', function () { J.copy(r.manifest.xml); });
        s.querySelector('#man-save').addEventListener('click', function () { J.download((r.manifest.package || 'manifest') + '-AndroidManifest.xml', r.manifest.xml, 'application/xml'); });
      }
    });
  }

  async function openAsset(name) {
    var b = I._bytes;
    if (!b) { J.toast('파일을 다시 분석해 주세요'); return; }
    J.sheet({
      title: J.clip(name.replace(/^assets\//, ''), 40),
      body: '<p class="xs muted">읽는 중…</p>'
    });
    try {
      var zip = parseZip(b);
      var entry = zip.byName[name];
      var bytes = await readEntry(b, entry);
      var txt = utf8(bytes.subarray(0, Math.min(bytes.length, 300 * 1024)));
      J.sheet({
        title: J.clip(name.replace(/^assets\//, ''), 40),
        body: '<p class="xs muted" style="margin-bottom:8px">' + fmtBytes(bytes.length) + (bytes.length > 300 * 1024 ? ' · 앞 300KB만 표시' : '') + '</p>' +
          '<pre class="insp-code" style="max-height:60vh">' + J.esc(txt) + '</pre>' +
          '<div class="row mt12"><button class="btn soft sm grow" id="as-copy">복사</button><button class="btn ghost sm grow" id="as-save">파일 저장</button></div>',
        onMount: function (s) {
          s.querySelector('#as-copy').addEventListener('click', function () { J.copy(txt); });
          s.querySelector('#as-save').addEventListener('click', function () { J.download(name.split('/').pop() || 'asset.txt', txt); });
        }
      });
    } catch (err) {
      J.toast('파일을 읽지 못했습니다');
    }
  }

  /* ------------------------------------------------ AI 요약 */
  function summarizeForAI(r) {
    var m = r.manifest, d = r.dex;
    var lines = [];
    lines.push('파일: ' + r.file.name + ' (' + fmtBytes(r.file.size) + ')');
    lines.push('패키지: ' + m.package + ' / 버전 ' + m.versionName + ' (' + m.versionCode + ')');
    lines.push('SDK: min ' + m.minSdk + ' · target ' + m.targetSdk);
    lines.push('앱 이름(label): ' + (m.application.label || '(리소스 참조)'));
    lines.push('첫 화면: ' + (m.mainActivity || '(없음)'));
    lines.push('권한(' + m.permissions.length + '): ' + m.permissions.map(function (p) { return p.label + (p.level === 'danger' ? '!' : ''); }).join(', '));
    lines.push('구성요소: activity ' + m.components.activity.length + ', service ' + m.components.service.length + ', receiver ' + m.components.receiver.length + ', provider ' + m.components.provider.length);
    lines.push('프레임워크: ' + (d.frameworks.map(function (f) { return f.name; }).join(', ') || '표준 안드로이드'));
    lines.push('DEX: ' + d.files.length + '개, 클래스 ' + d.classes + ', 메서드 ' + d.methods);
    lines.push('패키지 상위: ' + d.packages.slice(0, 12).map(function (p) { return p.name + '(' + p.count + ')'; }).join(', '));
    lines.push('주소 ' + d.urls.length + '개 (https ' + d.httpsCount + ' · http ' + d.httpCount + ')');
    d.urls.slice(0, 12).forEach(function (u) { lines.push('  ' + u.url); });
    lines.push('assets 코드: ' + r.assets.texts.slice(0, 8).map(function (a) { return a.name.replace('assets/', ''); }).join(', '));
    lines.push('서명: v1 ' + (r.signature.v1 || 0) + '개 · v2+ 블록 ' + (r.signature.block ? '있음' : '없음'));
    lines.push('주의: ' + (r.findings.map(function (f) { return f.title; }).join(' / ') || '없음'));
    return lines.join('\n');
  }

  function localSummary(r) {
    var m = r.manifest, d = r.dex;
    var fw = d.frameworks.map(function (f) { return f.name; });
    var lines = [];
    lines.push('**한 줄 요약**');
    var kind = fw.indexOf('Flutter') !== -1 ? 'Flutter로 만든 앱' :
      fw.indexOf('React Native') !== -1 ? 'React Native(JS) 앱' :
      (fw.indexOf('Cordova') !== -1 || fw.indexOf('Capacitor') !== -1) ? '웹(HTML/JS)을 WebView에 넣은 하이브리드 앱' :
      fw.indexOf('WebView') !== -1 ? '일부 화면을 웹으로 보여 주는 앱' : '표준 안드로이드(Java/Kotlin) 앱';
    lines.push('`' + m.package + '`은(는) ' + kind + '입니다. 화면 ' + m.components.activity.length + '개, 백그라운드 서비스 ' + m.components.service.length + '개로 이루어져 있고, 앱 안의 클래스는 ' + fmtNum(d.classes) + '개입니다.');
    lines.push('');
    lines.push('**어떻게 작동하나**');
    lines.push('· 첫 화면은 `' + J.clip(m.mainActivity || '알 수 없음', 70) + '`이고, 여기서 나머지 화면으로 이동합니다.');
    if (fw.length) lines.push('· 사용한 기술: ' + fw.join(', ') + ' — 이 이름들이 앱의 성격을 가장 잘 보여 줍니다.');
    if (d.urls.length) lines.push('· 앱이 접속하는 주소는 ' + d.urls.length + '개(https ' + d.httpsCount + ', http ' + d.httpCount + ')이며, 상위 도메인은 ' + d.hosts.slice(0, 4).map(function (h) { return h.host; }).join(', ') + '입니다. 앱의 데이터는 대부분 이 서버에서 옵니다.');
    var danger = m.permissions.filter(function (p) { return p.level === 'danger'; });
    if (danger.length) lines.push('· 기기 정보 접근: ' + danger.slice(0, 6).map(function (p) { return p.label; }).join(', ') + (danger.length > 6 ? ' 등' : '') + '. 이 기능을 실제로 쓰는지가 앱의 목적을 알려 줍니다.');
    else lines.push('· 기기의 민감한 정보(위치·연락처·문자)에는 접근하지 않습니다.');
    if (r.assets.texts.length) lines.push('· `assets/` 안에 HTML/JS 파일 ' + r.assets.texts.length + '개가 있어, 화면 일부를 웹으로 그리는 구조로 보입니다. assets 탭에서 실제 코드를 읽을 수 있습니다.');
    lines.push('');
    lines.push('**쓰는 입장에서 볼 점**');
    if (r.findings.length) r.findings.slice(0, 4).forEach(function (f) { lines.push('· ' + f.title + ' — ' + f.detail); });
    else lines.push('· 눈에 띄는 위험 신호는 없습니다. 다만 출처를 모르는 APK는 설치 전에 서명과 배포처를 확인하세요.');
    lines.push('');
    lines.push('_기기 안 규칙으로 요약했습니다. AI 열쇠를 넣으면 같은 자료를 AI가 더 깊게 해석합니다._');
    return lines.join('\n');
  }

  async function aiSummary() {
    var r = I.result;
    if (!r) return;
    var out = $('insp-ai-out');
    if (!out) { setTab('overview'); out = $('insp-ai-out'); }
    if (!out) return;
    if (J.demoActive && J.demoActive()) {
      I.aiText = localSummary(r);
      out.innerHTML = J.md(I.aiText);
      J.toast('기기 안 규칙으로 요약했습니다');
      return;
    }
    out.innerHTML = '<p class="small muted">AI가 구조를 읽는 중…</p>';
    var summary = summarizeForAI(r);
    var sys = '당신은 안드로이드 APK 분석가입니다. 아래 추출값만 근거로 이 앱이 어떤 구조로 어떻게 작동하는지 한국어로 쉽게 설명합니다. 추측은 "추정"이라고 표시하고, 자료에 없는 기능을 만들어 말하지 않습니다. 형식: **한 줄 요약** / **구조** / **운영 방식** / **사용자 관점 주의점** (각 2~5줄, 전체 400~700자).';
    var ctrl = new AbortController();
    var acc = '';
    var last = 0;
    try {
      var text = await J.ai.ask({
        kind: 'jarvis',
        messages: [{ role: 'system', content: sys }, { role: 'user', content: summary }],
        target: (J.parts ? J.parts.target('inspector') : J.defaultTarget('fast')),
        signal: ctrl.signal,
        maxTokens: 900,
        onDelta: function (d) {
          acc += d;
          var now = Date.now();
          if (now - last > 80) { last = now; out.innerHTML = J.md(acc); }
        }
      });
      I.aiText = text;
      out.innerHTML = J.md(text);
    } catch (e) {
      I.aiText = localSummary(r);
      out.innerHTML = J.md(I.aiText) + '<p class="xs muted mt8">AI 연결이 되지 않아 기기 안 규칙으로 요약했습니다: ' + J.esc(J.aiFriendly(e)) + '</p>';
    }
  }

  function homagePrompt(r) {
    var m = r.manifest, d = r.dex;
    return '다음 APK의 구조를 참고(오마주)해 내 앱을 만들어줘.\n\n[원본 앱 구조]\n패키지: ' + m.package +
      '\n첫 화면: ' + (m.mainActivity || '알 수 없음') +
      '\n기술: ' + (d.frameworks.map(function (f) { return f.name; }).join(', ') || '표준 안드로이드') +
      '\n화면 수: ' + m.components.activity.length + ' / 서비스: ' + m.components.service.length +
      '\n권한: ' + m.permissions.map(function (p) { return p.short; }).slice(0, 8).join(', ') +
      '\n주소: ' + d.urls.slice(0, 3).map(function (u) { return u.url; }).join(', ') +
      '\nassets 코드: ' + r.assets.texts.slice(0, 5).map(function (a) { return a.name.replace('assets/', ''); }).join(', ') +
      '\n\n[내 요청] 같은 목적을 더 단순하게 하는 앱을 만들어줘. 원본의 화면 흐름은 참고하되 코드를 복사하지 말고, 내가 쓸 수 있는 단일 HTML 앱으로.';
  }

  /* 🧬 이란성 쌍둥이: 원본을 재해석해 코드·디자인은 새로 만드는 기획 */
  async function twinApp() {
    var r = I.result;
    if (!r) { J.toast('먼저 APK를 분석해 주세요'); return; }
    if (!J.twin) { J.toast('쌍둥이 기획 도구를 불러오지 못했습니다'); return; }
    var info = J.twin.info(r);
    var plan = J.twin.brief(r);
    var demo = (J.demoActive && J.demoActive()) || !J.hasAnyKey();
    var out = $('insp-ai-out');
    if (!demo) {
      if (out) out.innerHTML = '<p class="small muted">🧬 원본을 다시 해석해 이란성 쌍둥이 기획을 쓰는 중…</p>';
      try {
        var text = await J.ai.ask({
          kind: 'jarvis',
          messages: [{ role: 'system', content: J.twin.prompt(r) }, { role: 'user', content: '위 분석 결과로 기획을 써줘.' }],
          target: (J.parts ? J.parts.target('inspector') : J.defaultTarget('strong')),
          maxTokens: 1300
        });
        if (text && String(text).trim().length > 80) plan = String(text);
      } catch (e) {
        plan = J.twin.brief(r) + '\n\n_AI에 연결하지 못해 기기 안 규칙으로 만들었습니다: ' + J.aiFriendly(e) + '_';
      }
    }
    I.twinPlan = plan;
    if (out) out.innerHTML = J.md(I.aiText || localSummary(r));
    var saved = null;
    try {
      if (J.brain && J.brain.saveNote) {
        saved = J.brain.saveNote({
          title: '🧬 ' + info.appName + ' 이란성 쌍둥이 기획',
          body: plan + '\n\n**분석 출처** ' + (info.pkg || '') + (I.fromPhone ? ' (폰 설치 앱)' : ''),
          type: 'apk', tags: ['이란성쌍둥이', 'APK분석']
        });
      }
    } catch (eSave) {}
    J.sheet({
      title: '🧬 이란성 쌍둥이 기획',
      body: '<p class="xs muted" style="margin-bottom:8px">기능은 닮게, 코드·디자인·권한은 새로. 원본 코드·상표는 복사하지 않습니다.</p>' +
        '<div class="br-answer-body">' + J.md(plan) + '</div>' +
        (saved ? '<p class="xs" style="color:var(--brand);margin-top:10px">🧠 두뇌에 저장했습니다 — 다른 파트에서 이어 쓸 수 있습니다.</p>' : '') +
        '<div class="row wrap mt12" style="gap:8px">' +
        '<button class="btn primary sm grow" id="tw-talk">🛠️ AI TALK에서 앱 만들기</button>' +
        '<button class="btn soft sm" id="tw-dt">🚀 드림팀 기획서</button>' +
        '<button class="btn ghost sm" id="tw-copy">복사</button></div>',
      onMount: function (sheet) {
        sheet.querySelector('#tw-talk').addEventListener('click', function () {
          if (J.modules && !J.modules.isOn('talk')) { J.toast('AI TALK 모듈이 꺼져 있습니다'); return; }
          J.closeSheet();
          J.app.go('talk');
          J.talk.start(J.twin.buildTopic(r, plan), { build: true });
        });
        sheet.querySelector('#tw-dt').addEventListener('click', function () {
          if (J.modules && !J.modules.isOn('dreamteam')) { J.toast('드림팀 모듈이 꺼져 있습니다'); return; }
          J.closeSheet();
          J.app.go('dreamteam');
          var ta = $('dt-topic');
          if (ta) ta.value = J.twin.dreamTopic(r, plan);
          J.dreamteam.start(J.twin.dreamTopic(r, plan), {});
        });
        sheet.querySelector('#tw-copy').addEventListener('click', function () { J.copy(plan); });
      }
    });
  }
  I.twinApp = twinApp;

  function homageTalk() {
    var r = I.result;
    if (!r) return;
    var text = '이 APK의 구조와 운영 방식을 역설계해서 알려줘.\n\n' + summarizeForAI(r);
    if (J.modules && !J.modules.isOn('talk')) { J.toast('AI TALK 모듈이 꺼져 있습니다'); return; }
    J.app.go('talk');
    if (J.talk) J.talk.start(text, { reverse: true });
  }

  function homageBuild() {
    var r = I.result;
    if (!r) return;
    if (J.modules && !J.modules.isOn('talk')) { J.toast('AI TALK 모듈이 꺼져 있습니다'); return; }
    J.app.go('talk');
    if (J.talk) J.talk.start(homagePrompt(r), { build: true });
  }

  function saveReport() {
    var r = I.result, m = r.manifest, d = r.dex;
    var md = [];
    md.push('# APK 분석 보고서 — ' + r.file.name);
    md.push('');
    md.push('- 분석 시각: ' + new Date().toLocaleString('ko-KR'));
    md.push('- 크기: ' + fmtBytes(r.file.size) + ' · SHA-256: ' + (r.file.sha256 || '계산 안 됨'));
    md.push('- 패키지: `' + m.package + '` · 버전 ' + m.versionName + ' (' + m.versionCode + ')');
    md.push('- SDK: min ' + m.minSdk + ' · target ' + m.targetSdk);
    md.push('- 압축 전 ' + fmtBytes(r.zip.usize) + ' · 파일 ' + r.zip.fileCount + '개 · DEX ' + d.files.length + '개 · 클래스 ' + d.classes);
    md.push('');
    md.push('## 구조');
    Object.keys(r.zip.dirs).forEach(function (k) { md.push('- ' + k + ': ' + r.zip.dirs[k].count + '개 · ' + fmtBytes(r.zip.dirs[k].size)); });
    md.push('');
    md.push('## 권한 (' + m.permissions.length + ')');
    m.permissions.forEach(function (p) { md.push('- [' + LEVEL_LABEL[p.level] + '] ' + p.label + ' — `' + p.short + '` · ' + p.why); });
    md.push('');
    md.push('## 구성요소');
    ['activity', 'service', 'receiver', 'provider'].forEach(function (k) {
      (m.components[k] || []).forEach(function (c) { md.push('- ' + k + ': `' + c.name + '`' + (c.exported ? ' (내보냄)' : '')); });
    });
    md.push('');
    md.push('## 프레임워크·SDK');
    (d.frameworks.length ? d.frameworks : [{ name: '표준 안드로이드', why: '' }]).forEach(function (f) { md.push('- ' + f.name + (f.why ? ' — ' + f.why : '')); });
    md.push('');
    md.push('## 패키지 (상위)');
    d.packages.slice(0, 20).forEach(function (p) { md.push('- ' + p.name + ' (' + p.count + ')'); });
    md.push('');
    md.push('## 주소');
    d.urls.slice(0, 40).forEach(function (u) { md.push('- ' + u.url); });
    md.push('');
    md.push('## 주의');
    if (!r.findings.length) md.push('- 없음');
    r.findings.forEach(function (f) { md.push('- [' + f.level + '] ' + f.title + ' — ' + f.detail); });
    md.push('');
    md.push('## assets 코드');
    r.assets.texts.slice(0, 30).forEach(function (a) { md.push('- ' + a.name + ' (' + fmtBytes(a.size) + ')'); });
    md.push('');
    md.push('_알파 에이전트 v' + (J.VERSION || '') + ' · 기기 안에서만 분석 · 파일은 전송되지 않음_');
    J.download('apk-' + (m.package || 'analysis') + '-' + new Date().toISOString().slice(0, 10) + '.md', md.join('\n'), 'text/markdown');
  }

  /* ------------------------------------------------ 초기화 */
  I.init = function () {
    var inp = $('insp-file');
    var drop = $('insp-drop');
    if (inp) inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      inp.value = '';
      if (f) analyzeFile(f);
    });
    var pick = $('insp-pick');
    if (pick) pick.addEventListener('click', function (e) { e.stopPropagation(); pickFile(); });
    if (drop) {
      drop.addEventListener('click', function (e) {
        if (e.target.closest('#insp-sample')) return;
        pickFile();
      });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickFile(); } });
      ['dragover', 'dragenter'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
      });
      drop.addEventListener('drop', function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) analyzeFile(f);
      });
    }
    var inst = $('insp-installed');
    if (inst) inst.addEventListener('click', function (e) { e.stopPropagation(); listInstalled(); });
    var exp = $('insp-export');
    if (exp) exp.addEventListener('click', function (e) { e.stopPropagation(); listInstalled('export'); });
    var sample = $('insp-sample');
    if (sample) sample.addEventListener('click', async function (e) {
      e.stopPropagation();
      if (I.busy) { J.toast('이미 분석 중입니다'); return; }
      var btn = sample; var old = btn.textContent;
      btn.textContent = '내려받는 중…';
      try {
        var res = await root.fetch(J.APK_URL + '?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var blob = await res.blob();
        setProgress(true, '내 앱(알파 에이전트)을 분석하는 중…', 30);
        var file = new File([blob], 'jarvis-one-debug.apk', { type: 'application/vnd.android.package-archive' });
        await analyzeFile(file);
      } catch (err) {
        setProgress(false);
        J.toast('샘플을 불러오지 못했습니다 — 파일을 직접 골라 주세요');
      } finally { btn.textContent = old; }
    });
  };

  /* ------------------------------------------------ 테스트용 내부 */
  I.internals = {
    inflateRaw: inflateRaw,
    parseZip: parseZip,
    readEntry: readEntry,
    parseAxml: parseAxml,
    parseStringPool: parseStringPool,
    parseDex: parseDex,
    extractManifest: extractManifest,
    zipStats: zipStats,
    collectUrls: collectUrls,
    detectFrameworks: detectFrameworks,
    topPackages: topPackages,
    readApk: readApk,
    fmtBytes: fmtBytes,
    permInfo: permInfo
  };
  I.readApk = readApk;
  I.setBytes = function (b) { I._bytes = b; };

  if (typeof module !== 'undefined' && module.exports) module.exports = I;
})(typeof window !== 'undefined' ? window : globalThis);
