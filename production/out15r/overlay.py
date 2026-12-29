"""描いた3Dコマに、ポインター・上から見た図・条文・字幕を重ねて動画にする
 python overlay.py --work DIR --fonts DIR [--stills 10,200 --out DIR] [--part 0/2] """
import argparse, json, math, os, re, subprocess
import numpy as np
import skia
import film
from film import W, H, FPS, project, smooth

HERE = os.path.dirname(os.path.abspath(__file__))
INK, WHITE = "#26302F", "#FFFFFF"
RED, BLUE, YEL, GRN = "#C9463A", "#2F5FA8", "#FFCF33", "#3E7F72"
LINES = json.load(open(f"{HERE}/lines.json"))
clamp = lambda x: min(1., max(0., x))


def col(h, a=1.):
    return skia.Color(int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), int(255 * clamp(a)))


def paint(h, a=1., stroke=0., **k):
    p = skia.Paint(AntiAlias=True, Color=col(h, a), **k)
    if stroke:
        p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(stroke); p.setStrokeCap(skia.Paint.kRound_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
    return p


def pop(t, a, d=.28):
    """0→1 へ少し行き過ぎて止まる"""
    x = clamp((t - a) / d)
    return 0. if x <= 0 else 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2


class Overlay:
    def __init__(self, fonts, voice):
        self.tf = {w: skia.Typeface.MakeFromFile(f"{fonts}/NotoSansJP-{w}.otf") for w in ("Medium", "Bold", "Black")}
        self.V = voice; self._f = {}

    def font(self, size, w="Black"):
        k = (size, w)
        if k not in self._f:
            self._f[k] = skia.Font(self.tf[w], size); self._f[k].setSubpixel(True)
        return self._f[k]

    def text(self, c, s, x, y, size, color=WHITE, a=1., w="Black", align=0., stroke=None):
        """y は文字の縦中央"""
        f = self.font(size, w); x -= f.measureText(s) * align; y += size * .36
        if stroke:
            c.drawString(s, x, y, f, paint(stroke[0], a, stroke[1]))
        c.drawString(s, x, y, f, paint(color, a))
        return f.measureText(s)

    # ------------------------------------------------ 部品
    def caption(self, c, s, k, y=345, size=60):
        seg = [(m[1] or "", m[2] or m[3]) for m in re.finditer(r"\[(\w):([^\]]+)\]|([^\[]+)", s)]
        f = self.font(size); tw = sum(f.measureText(t) for _, t in seg)
        if tw > 930: size = int(size * 930 / tw); f = self.font(size); tw = sum(f.measureText(t) for _, t in seg)
        c.save(); c.translate(W / 2, y); q = .94 + .06 * k; c.scale(q, q)
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-tw / 2 - 34, -56, tw / 2 + 34, 56), 26, 26), paint(INK, .92 * clamp(k)))
        x = -tw / 2
        for cl, t in seg:
            x += self.text(c, t, x, 0, size, {"": WHITE, "r": "#FF9A8B", "b": "#9CC4FF", "g": "#8FE0C4", "y": YEL}[cl], clamp(k))
        c.restore()

    def tag(self, c, s, x, y, bg, k=1., size=44, fg=WHITE, tail=None, tx=0):
        if k <= 0.01: return
        f = self.font(size); w = f.measureText(s) / 2 + 26; h = size * .82
        x = min(W - 40 - w, max(40 + w, x))
        c.save(); c.translate(x, y); c.scale(k, k)
        if tail:                                                     # 指し示す三角
            d = 1 if tail == "down" else -1
            p = skia.Path(); p.moveTo(tx - 18, d * (h - 3)); p.lineTo(tx + 18, d * (h - 3)); p.lineTo(tx, d * (h + 24)); p.close(); c.drawPath(p, paint(bg))
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-w, -h, w, h), 18, 18), paint(bg))
        self.text(c, s, 0, 0, size, fg, align=.5); c.restore()

    def pointer(self, c, x, y, r, color, t, t0):
        """見た所を指す照準: 広い輪が縮んで止まり、脈打つ"""
        k = clamp((t - t0) / .28)
        if k <= 0: return
        e = 1 - (1 - k) ** 3; R = r * (1.9 - .9 * e) + 5 * math.sin((t - t0) * 7) * e
        for wd, cl, a in ((17, WHITE, .95), (9, color, 1.)):
            p = paint(cl, a * e, wd)
            for i in range(4):
                c.drawArc(skia.Rect.MakeLTRB(x - R, y - R, x + R, y + R), i * 90 + 18 + 40 * (1 - e), 54, False, p)

    def bubble(self, c, s, x, y, tx, ty, k, size=54, bg=WHITE, fg=INK, edge=None):
        if k <= .01: return
        f = self.font(size); w = f.measureText(s) / 2 + 38; h = size * .5 + 34
        x = min(W - 40 - w, max(40 + w, x))
        c.save(); c.translate(tx, ty); c.scale(k, k); c.translate(-tx, -ty)
        body = skia.Path(); body.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(x - w, y - h, x + w, y + h), 40, 40))
        tail = skia.Path(); bx = min(x + w - 80, max(x - w + 80, tx)); tail.moveTo(bx - 26, y + h - 6); tail.lineTo(bx + 26, y + h - 6); tail.lineTo(tx, ty); tail.close()
        p = skia.Op(body, tail, skia.PathOp.kUnion_PathOp) or body
        c.drawPath(p, paint(edge or INK, 1, 9)); c.drawPath(p, paint(bg)); self.text(c, s, x, y, size, fg, align=.5); c.restore()

    def steps(self, c, i):
        """今どの段にいるか"""
        n = len(film.STEPS); y, w, g = 196, 176, 14; x0 = (W - (n * w + (n - 1) * g)) / 2
        for j, s in enumerate(film.STEPS):
            x = x0 + j * (w + g); on = j == i
            c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y - 28, w, 56), 28, 28), paint(YEL if on else INK, 1 if on else (.72 if j < i else .42)))
            self.text(c, s, x + w / 2, y, 34 if on else 30, INK if on else WHITE, 1 if on else (.95 if j < i else .75), align=.5)

    def dark(self, c, x, y, rx, ry, a, soft=.55):
        """見えていない範囲を暗くする。(x,y) を中心に楕円だけ明るい"""
        c.saveLayer(None, None)
        c.drawColor(col("#101A2B", a))
        m = skia.Matrix(); m.setScale(1, ry / rx, x, y)
        g = skia.GradientShader.MakeRadial(skia.Point(x, y), rx, [col("#000000", 1), col("#000000", 1), col("#000000", 0)], [0, soft, 1], skia.TileMode.kClamp, 0, m)
        c.drawPaint(skia.Paint(Shader=g, BlendMode=skia.BlendMode.kDstOut)); c.restore()

    def top(self, c, s, k, X=190, Y=1290, bad=None):
        """上から見た図: ゴール、キーパー（黄）、ボール、蹴る子（緑）を、実際の座標のまま縮めて描く"""
        if k <= .01: return
        w, h, q = 150, 262, 15.2; to = lambda p: (p[0] * q, -(p[1] + 14.2) * q)
        c.save(); c.translate(X, Y); c.scale(k, k); box = lambda e: skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-w - e, -h - e, w + e, h + e), 26, 26)
        c.drawRRect(box(8), paint(WHITE, .97)); c.save(); c.clipRRect(box(0), True); c.drawPaint(paint("#A3BD9F"))
        G = film.GW; x0, y0 = to((-G, 1.9)); x1, y1 = to((G, 0)); c.drawRect(skia.Rect.MakeLTRB(x0, y0, x1, y1), paint(WHITE, .45)); c.drawRect(skia.Rect.MakeLTRB(x0, y0, x1, y1), paint(WHITE, 1, 4))
        for bw, bd in ((9.16, 5.5), (20.16, 16.5)): a, b = to((-bw * film.M, 0)), to((bw * film.M, -bd * film.M)); c.drawRect(skia.Rect.MakeLTRB(*a, *b), paint(WHITE, .9, 4))
        c.drawLine(-w, y1, w, y1, paint(YEL, 1, 7)); u, v = to(film.MARK); c.drawCircle(u, v, 5, paint(WHITE))
        def dot(p, r, cl, e=WHITE): u, v = to(p); c.drawCircle(u, v, r + 4, paint(e)); c.drawCircle(u, v, r, paint(cl))
        A = s["actors"]
        if s["shot"] in ("watch", "after"): dot(film.SPOT + [-.6, -1.0], 14, GRN)
        g = A["gk"]["pos"]; dot(g, 15, RED if bad else "#E3B62E", WHITE if bad else INK); dot(s["ball"], 8, WHITE, INK)
        c.restore(); c.restore(); self.tag(c, "上から見た図", X, Y + h + 44, INK, k, 32)

    def flash(self, c, s, x, y, t, t0):
        """蹴った瞬間の合図"""
        d = t - t0
        if not 0 <= d < .9: return
        k = pop(d, 0, .16); a = clamp((.9 - d) / .2); self.text(c, s, x, y, 96 * (.6 + .4 * k), YEL, a, align=.5, stroke=(INK, 26))

    def feet(self, cam, s, side=None):
        """足もとの画面上の中心と半径。side=None なら両足"""
        F = s["feet"]; q = [F[k] for k in ("l", "r")] if side is None else [F[side]]
        p = np.array([project(cam, (x, y, z + .25))[:2] for x, h, e, z in q for y in (h, e)]); m = (p.min(0) + p.max(0)) / 2
        return float(m[0]), float(m[1]), float(max(np.hypot(*(p - m).T)))

    def chip(self, c, ok, s, x, y, k):
        """判定の一覧（1マス）"""
        if k <= .01: return
        c.save(); c.translate(x, y); c.scale(k, k); c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-232, -52, 232, 52), 24, 24), paint(WHITE, .97)); c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-232, -52, 232, 52), 24, 24), paint(GRN if ok else RED, 1, 7))
        self.text(c, s, -132, 0, 46, INK); c.restore(); self.mark(c, ok, x - 180, y, k, 30)

    def quote(self, c, k, y=1330):
        """条文の引用と出典"""
        if k <= .01: return
        c.save(); c.translate(W / 2, y); q = .94 + .06 * k; c.scale(q, q); a = clamp(k)
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-500, -205, 500, 205), 30, 30), paint(WHITE, .97 * a)); c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-500, -205, -482, 205), 8, 8), paint(GRN, a))
        self.text(c, "競技規則の要点", -448, -156, 34, GRN, a)
        for i, r in enumerate(([("少なくとも", INK), ("片足の一部", RED), ("が", INK)], [("ゴールライン", INK), ("に触れているか、", INK)], [("その真上か後方", INK)])):
            x = -448
            for s, cl in r: x += self.text(c, s, x, -88 + 76 * i, 62, cl, a)
        c.drawLine(-440, 124, 452, 124, paint("#C9CCC6", a, 3))
        self.text(c, "出典：JFAサッカー競技規則2026/27 第14条『ペナルティーキック』", -448, 165, 29, "#46514F", a, "Bold"); c.restore()

    def mark(self, c, ok, x, y, k, r=46):
        """○ と ×"""
        if k <= .01: return
        c.save(); c.translate(x, y); c.scale(k, k); c.drawCircle(0, 0, r + 6, paint(WHITE)); c.drawCircle(0, 0, r, paint(GRN if ok else RED)); q = r * .42; p = paint(WHITE, 1, r * .24)
        if ok: c.drawCircle(0, 0, r * .5, p)
        else: c.drawLine(-q, -q, q, q, p); c.drawLine(-q, q, q, -q, p)
        c.restore()

    def arrow(self, c, cam, pts, color, k, wd=13, z=.05, dash=False):
        """ピッチの上の矢印。pts=[(x, y)]、k=どこまで伸びたか"""
        if k <= .02: return
        p = np.array(pts, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = np.linspace(0, d[-1] * min(1, k), 40)
        q = [project(cam, (np.interp(v, d, p[:, 0]), np.interp(v, d, p[:, 1]), z))[:2] for v in u]
        path = skia.Path(); path.moveTo(*q[0]); [path.lineTo(*v) for v in q[1:]]
        (x1, y1), (x2, y2) = q[-4], q[-1]; g = math.atan2(y2 - y1, x2 - x1); r = wd * 2.5; h = skia.Path()
        h.moveTo(x2 + r * 1.1 * math.cos(g), y2 + r * 1.1 * math.sin(g))
        for w in (2.3, -2.3): h.lineTo(x2 + r * math.cos(g + w), y2 + r * math.sin(g + w))
        h.close()
        c.drawPath(path, paint(WHITE, 1, wd + 11)); c.drawPath(h, paint(WHITE, 1, 12)); a = paint(color, 1, wd)
        if dash: a.setPathEffect(skia.DashPathEffect.Make([wd * 1.6, wd * 1.8], 0))
        c.drawPath(path, a); c.drawPath(h, paint(color))

    # ------------------------------------------------ 1コマ
    def draw(self, c, f):
        s = film.frame(f); n, t, cam, A = s["shot"], s["t"], s["cam"], s["actors"]
        P = lambda p: project(cam, p)
        head = lambda k, z=3.3: P((*A[k]["pos"][:2], z * A[k]["scale"]))
        rad = lambda p, r=film.BR: r * H / 2 / math.tan(math.radians(cam["vfov"]) / 2) / P(p)[2]           # 画面上の半径
        bx, by, _ = P(s["ball"]); br = rad(s["ball"])
        if n == "watch":
            self.tag(c, "コーチの目線（横から）", 300, 470, "#4A4E52", pop(t, .15), 46)
            x, y, _ = head("gk"); self.tag(c, "キーパー", x, y - 46, "#A87E0C", pop(t, .3), 42, tail="down")
            if t > 1.0:
                x, y, r = self.feet(cam, s); self.pointer(c, x, y, r + 34, RED, t, 1.0); self.tag(c, "両足とも ラインの前", x + 60, y + r + 118, RED, pop(t, 1.35), 46, tail="up")
            self.top(c, s, pop(t, .95), Y=1330, bad=t > 1.0)
        if n == "eye":
            self.dark(c, W / 2, 960, 1500 - 820 * smooth(t / .4), 1900 - 960 * smooth(t / .4), .9 * smooth(t / .4), .55)
            self.tag(c, "キーパーの目線", 235, 470, "#A87E0C", pop(t, .12), 46)
            x, y, _ = head("hero"); self.tag(c, "蹴る子", x, y - 46, GRN, pop(t, .3), 42, tail="down")
            self.pointer(c, bx, by, br + 30, YEL, t, .5)
            self.tag(c, "足もとのラインは 見ていない", W / 2, 1480 + 8 * math.sin(t * 6), RED, pop(t, 1.1), 50, tail="down")
        if n == "kick":
            x, y, r = self.feet(cam, s)
            if t > .8: self.pointer(c, x, y, r + 34, RED, t, .8); self.tag(c, "蹴られる前に 前へ", x, y + r + 116, RED, pop(t, .95) * (t < film.TK), 48, tail="up")
            self.flash(c, "蹴った！", 760, 1590, t, film.TK)
        if n == "save":
            x, y, _ = head("ref", 0); self.tag(c, "審判", x, y + 64, "#38627E", pop(t, .3), 42)
            if t > 1.45: x, y, _ = head("ref"); self.bubble(c, LINES["r1"]["sub"][0], 700, 480, x, y - 8, pop(t, 1.5), 58, WHITE, INK, "#38627E")
            if t > 2.7: x, y, _ = head("gk"); self.bubble(c, LINES["g1"]["sub"][0], 330, 640, x, y - 8, pop(t, 2.75), 54, "#FFF6D8", INK, "#A87E0C")
            if t > 1.9: x, y, r = self.feet(cam, s); self.pointer(c, x, y, r + 34, RED, t, 1.9); self.tag(c, "両足とも ラインの前", x + 60, y + r + 122, RED, pop(t, 2.15), 46, tail="up")
        if n == "rule":
            if 1.2 < t: x, y, r = self.feet(cam, s, "r"); self.pointer(c, x, y, r + 30, YEL, t, 1.6); self.tag(c, "蹴られる瞬間の 足", x + 190, y + r + 104, YEL, pop(t, 1.75) * (t < 2.9), 52, INK, tail="up")
            self.quote(c, smooth((t - 2.95) / .3), 1370)
        if n == "judge":
            self.tag(c, "蹴る瞬間の足", W - 205 if 6.0 < t < 8.1 else 205, 470, INK, pop(t, .15), 46)
            i = sum(t >= q for q in film.CASE) - 1; t0 = film.CASE[i] + (.45 if i else .3); ok = i < 3
            x, y, r = self.feet(cam, s, (None, "r")[i < 2]) if t > t0 else (0, 0, 0)
            if t > t0:
                self.pointer(c, x, y, r + 32, GRN if ok else RED, t, t0)
                a = [1.9, 1.75, 1.0, 1.55][i] + film.CASE[i]; q = ("ラインに触れている", "ラインの真上", "ラインの後ろ", "両足とも ラインの前")[i]
                self.tag(c, q, x + (0, -30, 60, 0)[i], y + r + 108, GRN if ok else RED, pop(t, t0 + .25), 46, tail="up"); self.mark(c, ok, x + r + 96, y - r - 30, pop(t, a), 62)
            for j, (q, b, a) in enumerate((("触れている", True, 2.5), ("真上", True, 5.3), ("後ろ", True, 7.3), ("両足とも前", False, 10.3))): self.chip(c, b, q, 296 + 488 * (j % 2), 1400 + 124 * (j // 2), pop(t, a))
        if n == "after":
            self.top(c, s, pop(t, .3), Y=1330); self.flash(c, "蹴られた！", 680, 1600, t, film.TA)
            if t < film.TA: x, y, r = self.feet(cam, s, "r"); self.pointer(c, x, y, r + 28, YEL, t, .5); self.tag(c, "片足は ラインに", x + 90, y + r + 110, YEL, pop(t, .75), 50, INK, tail="up", tx=-90)
            if film.TA + .3 < t < 4.35: self.arrow(c, cam, [(-1.9, -3.9), (-1.9, -6.9)], YEL, smooth((t - film.TA - .35) / .6), 17)
            x, y, _ = head("gk", 0); self.tag(c, "前に出て OK", x + 40, y + 130, GRN, pop(t, 4.4), 62, tail="up"); self.mark(c, True, *head("gk", 3.7)[:2], pop(t, 5.6), 58)
        if n == "home":
            for q, s_, cl in (("coach", "コーチ", "#4A4E52"), ("parent", "保護者", "#8A6530")): x, y, _ = head(q, 0); self.tag(c, s_, x - (50 if q == "parent" else 0), y + 62, cl, pop(t, .4), 40)
            if t < 4.4:
                self.tag(c, "止めたかどうか", 250, 520, "#5A6780", pop(t, .4), 44); self.text(c, "より", 510, 520, 44, INK, pop(t, 1.2), align=.5, stroke=(WHITE, 12)); self.tag(c, "蹴る瞬間の足", 780, 520, YEL, pop(t, 1.6), 60, INK)
            else:
                x, y, _ = head("coach", 3.2); self.bubble(c, LINES["c1"]["sub"][0], 640, 450, x - 20, y - 8, pop(t, 4.5), 54, WHITE, INK, "#4A4E52")
                if t > 6.5: x, y, _ = head("gk"); self.bubble(c, LINES["g2"]["sub"][0], 380, 620, x, y - 6, pop(t, 6.6), 54, "#FFF6D8", INK, "#A87E0C")
        self.steps(c, film.STEP[n])
        T = film.START[n] + t; say = [(k, film.START[m] + a) for m, _, l in film.SHOTS for k, a in l]     # 台詞は場面をまたいでよい
        for i_, (k, a) in enumerate(say):
            L = LINES[k]; d = self.V[k]
            if "who" in L: continue                                          # 会話は吹き出しで出す
            cut = [a + d["brk"][q] for q in L.get("cut", [])]
            end = min(a + d["d"] + .3, say[i_ + 1][1] if i_ + 1 < len(say) else film.TOTAL)
            if not a - .05 <= T < end: continue
            i = sum(T >= q for q in cut); k0 = cut[i - 1] if i else a - .05
            self.caption(c, L["sub"][i], smooth((T - k0) / .12) * .999 + .001, size=64)

    def thumb(self, png):
        """サムネイル: 両足とも前に出て止めたキーパー"""
        surf = skia.Surface(W, H); c = surf.getCanvas(); im = skia.Image.open(png); S = film.thumb(); cam = S["cam"]
        c.drawImageRect(im, skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.CubicResampler.CatmullRom()))
        x, y, r = self.feet(cam, S)
        for cl, w_ in ((WHITE, 34), (RED, 20)): c.drawOval(skia.Rect.MakeLTRB(x - r - 62, y - r * .62 - 34, x + r + 62, y + r * .62 + 92), paint(cl, 1, w_))
        self.mark(c, False, x + r + 190, y + 100, 1, 92)
        for s, y, sz, cl in (("PK、前に出たら", 235, 134, WHITE), ("蹴り直し！", 435, 204, YEL)):
            self.text(c, s, W / 2 + (24 if cl == YEL else 0), y, sz, cl, align=.5, stroke=(INK, 34))
        return surf.makeImageSnapshot()

    def compose(self, png, f):
        """拡大した3Dコマ＋重ね描き。戻り値は RGBA の配列"""
        surf = skia.Surface(W, H); c = surf.getCanvas(); im = skia.Image.open(png)
        c.drawImageRect(im, skia.Rect.MakeWH(im.width(), im.height()), skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.CubicResampler.CatmullRom()))
        self.draw(c, f)
        return surf.makeImageSnapshot()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--work", required=True); ap.add_argument("--fonts", required=True)
    ap.add_argument("--stills"); ap.add_argument("--thumb"); ap.add_argument("--src", default="frames"); ap.add_argument("--out"); ap.add_argument("--part", default="0/1")
    a = ap.parse_args()
    o = Overlay(a.fonts, json.load(open(f"{a.work}/voice/voice.json"))); src = f"{a.work}/{a.src}"
    if a.thumb:
        o.thumb(f"{a.work}/thumb.png").save(a.thumb, skia.kPNG); return
    if a.stills:
        os.makedirs(a.out, exist_ok=True)
        for f in map(int, a.stills.split(",")):
            o.compose(f"{src}/f{f:04d}.png", f).save(f"{a.out}/f{f:04d}.png", skia.kPNG)
        return
    i, n = map(int, a.part.split("/")); fr = range(film.N * i // n, film.N * (i + 1) // n)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-threads", "2", "-vf", "unsharp=5:5:0.35:3:3:0,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
                           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", f"{a.work}/part{i}.mp4"], stdin=subprocess.PIPE)
    for f in fr:
        ff.stdin.write(o.compose(f"{src}/f{f:04d}.png", f).toarray(colorType=skia.kRGBA_8888_ColorType).tobytes())
    ff.stdin.close(); assert ff.wait() == 0


if __name__ == "__main__":
    main()
