#!/usr/bin/env python3
"""Makes fonts/loom-icons.woff2: Lucide's line icons (ISC licence, https://lucide.dev) sitting on emoji code points.

The app's texts keep their emojis (translations and tests match them), but on the teacher's pages this
font draws them as one set of line icons in the text's own colour, so no emoji shows as an icon.
An emoji that isn't in MAP shows as it always did.

Usage: pip install fonttools brotli; npm pack lucide-static && tar xf lucide-static-*.tgz
       python3 tools/make-icon-font.py package/font/lucide.ttf
It prints the unicode-range for css/loom.css.
"""
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen

MAP = {
    '🧺': 'shopping-basket', '🍀': 'clover', '⬅': 'arrow-left', '➡': 'arrow-right', '⬌': 'move-horizontal', '🔓': 'lock-open', '📜': 'scroll', '🧱': 'blocks', '🎴': 'layers', '🚗': 'car', '🏷': 'tag',
    '⚠': 'triangle-alert', '✅': 'circle-check', '✕': 'x', '✖': 'x', '❌': 'circle-x', '✗': 'x', '🔗': 'link', '⬇': 'download', '⬆': 'upload',
    '✏': 'pencil', '✎': 'pencil', '📝': 'file-pen', '⏳': 'hourglass', '⌛': 'hourglass', '✍': 'pen-line', '🖊': 'pen', '🔄': 'refresh-cw', '🔁': 'repeat', '↻': 'refresh-cw',
    '👁': 'eye', '👀': 'eye', '☁': 'cloud', '📋': 'clipboard-list', '🔐': 'lock-keyhole', '🔒': 'lock', '🔑': 'key-round', '📤': 'send', '➕': 'plus',
    '⚙': 'settings', '▶': 'play', '⏹': 'square', '⏸': 'pause', '⏭': 'skip-forward', '📊': 'chart-column', '📈': 'trending-up', '✓': 'check', '✔': 'check', '🤖': 'bot',
    '🎓': 'graduation-cap', '🏆': 'trophy', '👥': 'users', '👤': 'user', '🗑': 'trash-2', '📖': 'book-open', '📘': 'book', '📗': 'book', '📚': 'library',
    '🌐': 'languages', '👋': 'hand', '⏎': 'corner-down-left', '🎧': 'headphones', '🔍': 'search', '🔎': 'search', '⭐': 'star', '★': 'star', '🌟': 'star',
    '🗣': 'message-circle', '💬': 'message-circle', '💡': 'lightbulb', '📁': 'folder', '🗂': 'folders', '💾': 'save', '🚫': 'ban', '🐢': 'turtle', '📄': 'file-text', '🌱': 'sprout',
    '⏰': 'alarm-clock', '🕐': 'clock', '⏱': 'timer', '🎤': 'mic', '🎙': 'mic', '🎉': 'party-popper', '🖼': 'image', '🚀': 'rocket', '🔤': 'spell-check', '❓': 'circle-question-mark',
    '🏠': 'house', '🎯': 'target', '🗺': 'map', '🧭': 'compass', '📅': 'calendar', '🗓': 'calendar', '📆': 'calendar', '🪙': 'coins', '📶': 'wifi', '📡': 'wifi',
    '↪': 'redo-2', '↩': 'undo-2', '↶': 'undo-2', '📲': 'smartphone', '📱': 'smartphone', '📨': 'send', '💪': 'dumbbell', '☀': 'sun', '🌙': 'moon', '🧩': 'puzzle',
    '🏁': 'flag', '🚩': 'flag', '🟢': 'circle-check', '🔴': 'circle-x', '🟡': 'circle-alert', '⚪': 'circle', '🌍': 'earth', '🔢': 'hash', '🔥': 'flame', '✨': 'sparkles',
    '⚖': 'scale', '📥': 'inbox', '🗄': 'database', '🛠': 'wrench', '🚧': 'construction', '🔊': 'volume-2', '🔈': 'volume-1', '🔇': 'volume-x', '🚪': 'log-out', '🔔': 'bell',
    '🩺': 'stethoscope', '📮': 'mail', '✉': 'mail', '📧': 'mail', '👉': 'arrow-right', '👏': 'thumbs-up', '🎨': 'palette', '🫧': 'inbox', '🧹': 'brush-cleaning', '🔀': 'shuffle',
    '🏷': 'tag', '📎': 'paperclip', '🖨': 'printer', '🔌': 'plug', '📸': 'camera', '📷': 'camera', '🎒': 'backpack', '🏫': 'school', '🖥': 'monitor', '🏅': 'medal',
    '🥇': 'medal', '🥈': 'medal', '🥉': 'medal', '🙂': 'smile', '😴': 'moon', '💀': 'skull', '🎲': 'dices', '✂': 'scissors', '🧪': 'flask-conical', '🧶': 'layers',
    '🍽': 'utensils', '🎮': 'gamepad-2', '🤝': 'handshake', '⚽': 'volleyball', '🛍': 'shopping-bag', '🏙': 'building-2', '🏖': 'tree-palm', '💼': 'briefcase', '👕': 'shirt',
    '🚆': 'train-front', '🐾': 'paw-print', '🎬': 'clapperboard', '🌴': 'trees', '🥫': 'target', '🌀': 'route', '🏎': 'car', '🃏': 'layers', '🌈': 'rainbow', '📌': 'pin', '🧾': 'receipt',
    '🧒': 'baby', '🎁': 'gift', '⚡': 'zap', '🔋': 'battery', '🏃': 'footprints', '✋': 'hand', '🆕': 'badge-plus', '🎵': 'music', '🧼': 'eraser', '🪪': 'id-card', '❤': 'heart',
}
SEQ = {'👨‍👩‍👧': 'users-round', '🧑‍🎓': 'graduation-cap', '👩‍🎓': 'graduation-cap', '👨‍🎓': 'graduation-cap', '👩‍🏫': 'presentation', '🧑‍🏫': 'presentation', '👨‍🏫': 'presentation', '👩‍⚕': 'stethoscope', '🧑‍⚕': 'stethoscope'}
PARTS = {'👨': 'user', '👩': 'user', '🧑': 'user', '👧': 'user'}

src = sys.argv[1]
font = TTFont(src)
for t in ('GSUB', 'GPOS', 'GDEF'):
    if t in font: del font[t]
codes, best = json.load(open(os.path.join(os.path.dirname(src), 'codepoints.json'))), font.getBestCmap()
glyph = {n: best[c] for n, c in codes.items() if c in best}      # an icon can stand in the font under its older name
names = set(glyph)
missing = sorted({g for g in list(MAP.values()) + list(SEQ.values()) if g not in names})
if missing: sys.exit('Not in this Lucide: ' + ', '.join(missing))
MAP, SEQ = {e: glyph[g] for e, g in MAP.items()}, {e: glyph[g] for e, g in SEQ.items()}
USER = glyph['user']
PARTS = {e: USER for e in PARTS}
opt = subset.Options(); opt.glyph_names = True; opt.layout_features = []; opt.notdef_outline = False
s = subset.Subsetter(opt); s.populate(glyphs=sorted(set(MAP.values()) | set(SEQ.values()) | {USER, glyph['stethoscope']})); s.subset(font)
# a little bigger than the letters, and set down so an icon sits in the middle of a line
gs, glyf, S, DROP = font.getGlyphSet(), font['glyf'], 1.12, -195
new = {}
for n in font.getGlyphOrder():
    pen = TTGlyphPen(gs); gs[n].draw(TransformPen(pen, (S, 0, 0, S, 20, DROP))); new[n] = pen.glyph()
for n, g in new.items():
    glyf[n] = g; g.recalcBounds(glyf); font['hmtx'][n] = (1160, getattr(g, 'xMin', 0))
order = font.getGlyphOrder() + ['nothing']
font.setGlyphOrder(order); glyf['nothing'] = TTGlyphPen(None).glyph(); font['hmtx']['nothing'] = (0, 0)
cmap = {ord(e): g for e, g in {**MAP, **PARTS}.items()}
cmap.update({0xFE0F: 'nothing', 0x200D: 'nothing', 0x2695: glyph['stethoscope']})
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable
sub = CmapSubtable.newSubtable(12); sub.platformID, sub.platEncID, sub.format, sub.reserved, sub.length, sub.language, sub.cmap = 3, 10, 12, 0, 0, 0, cmap
bmp = CmapSubtable.newSubtable(4); bmp.platformID, bmp.platEncID, bmp.format, bmp.length, bmp.language, bmp.cmap = 3, 1, 4, 0, 0, {k: v for k, v in cmap.items() if k < 65536}
# "⚠️" is the sign plus U+FE0F ("draw me as an emoji"): browsers only take it from a font that says it knows the pair
uvs = CmapSubtable.newSubtable(14); uvs.platformID, uvs.platEncID, uvs.format, uvs.length, uvs.language, uvs.numVarSelectorRecords = 0, 5, 14, 0, 0xFF, 1
uvs.cmap = {}; uvs.uvsDict = {0xFE0F: [(c, g) for c, g in sorted(cmap.items()) if g != 'nothing']}
font['cmap'].tables = [uvs, bmp, sub]
font['maxp'].numGlyphs = len(order)
# 🧑‍🎓 and the like: several code points, one picture. Different first parts share a glyph, so each sequence is written once.
seen, fea = set(), 'feature ccmp {\n'
for e, g in sorted(SEQ.items(), key=lambda x: -len(x[0])):
    parts = ' '.join(cmap[ord(c)] for c in e)
    if parts not in seen: seen.add(parts); fea += '  sub %s by %s;\n' % (parts, g)
fea += '} ccmp;\n'
addOpenTypeFeaturesFromString(font, 'languagesystem DFLT dflt;\n' + fea)
for r in font['name'].names:
    if r.nameID in (1, 4, 16): r.string = 'Loom Icons'
    if r.nameID == 6: r.string = 'LoomIcons'
font.flavor = 'woff2'
out = os.path.join(os.path.dirname(__file__), '..', 'fonts', 'loom-icons.woff2'); font.save(out)
print(len(MAP), 'emojis →', out, os.path.getsize(out), 'bytes')
print('unicode-range:', ','.join('U+%X' % c for c in sorted(cmap) if c != 0x200D) + ',U+200D')
