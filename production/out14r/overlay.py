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

    def tag(self, c, s, x, y, bg, k=1., size=44, fg=WHITE, tail=None):
        if k <= 0.01: return
        f = self.font(size); w = f.measureText(s) / 2 + 26; h = size * .82
        x = min(W - 40 - w, max(40 + w, x))
        c.save(); c.translate(x, y); c.scale(k, k)
        if tail:                                                     # 指し示す三角
            d = 1 if tail == "down" else -1
            p = skia.Path(); p.moveTo(-18, d * (h - 3)); p.lineTo(18, d * (h - 3)); p.lineTo(0, d * (h + 24)); p.close(); c.drawPath(p, paint(bg))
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

    def corner(self, c, s, k, balls, X=236, Y=1330, bad=False, fill=.9):
        """上から見た図: コーナーエリアとボールを、実際の座標のまま縮めて描く。balls=[(x, y)]"""
        if k <= .01: return
        RR, q = 182, 62.; to = lambda p: ((p[0] - 1.75) * q, -(p[1] + 1.95) * q)
        c.save(); c.translate(X, Y); c.scale(k, k); c.drawCircle(0, 0, RR + 8, paint(WHITE, .97))
        clip = skia.Path(); clip.addCircle(0, 0, RR); c.save(); c.clipPath(clip, True); c.drawPaint(paint("#A3BD9F"))
        x, y = to((0, 0)); r = film.R * q; hw = film.LINE * q
        c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), 0, 90, True, paint(YEL, fill))
        ln = paint(WHITE, 1, hw); c.drawLine(x, y, x + 900, y, ln); c.drawLine(x, y, x, y + 900, ln)
        ln.setStrokeCap(skia.Paint.kButt_Cap); r -= hw / 2; c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), 0, 90, False, ln)
        c.drawCircle(x, y, 9, paint("#DE7B3C"))
        for p in balls: u, v = to(p); c.drawCircle(u, v, film.BR * q, paint(WHITE)); c.drawCircle(u, v, film.BR * q, paint(RED if bad else INK, 1, 6))
        c.restore(); c.restore(); self.tag(c, "上から見た図", X, Y + RR + 44, INK, k, 32)

    def far(self, c, s, k):
        """上から見た図（広い範囲）: アークから9.15mの線と、相手3人"""
        X, Y, RR = 236, 1330, 182; q = 8.1; to = lambda p: ((p[0] - 15.5) * q, -(p[1] + 15.5) * q)
        c.save(); c.translate(X, Y); c.scale(k, k); c.drawCircle(0, 0, RR + 8, paint(WHITE, .97))
        clip = skia.Path(); clip.addCircle(0, 0, RR); c.save(); c.clipPath(clip, True); c.drawPaint(paint("#A3BD9F")); x, y = to((0, 0))
        r = film.FAR * q; c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), 0, 90, True, paint("#C9463A", .22))
        p = paint(YEL, 1, 7); p.setPathEffect(skia.DashPathEffect.Make([16, 14], 0)); c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), 0, 90, False, p)
        ln = paint(WHITE, 1, 5); c.drawLine(x, y, x + 900, y, ln); c.drawLine(x, y, x, y + 900, ln); r = film.R * q
        c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), 0, 90, True, paint(YEL)); c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), 0, 90, False, ln)
        for n in film._OPP: u, v = to(s["actors"][n]["pos"]); c.drawCircle(u, v, 15, paint(WHITE)); c.drawCircle(u, v, 11.5, paint(RED))
        c.restore(); c.restore(); self.tag(c, "上から見た図", X, Y + RR + 44, INK, k, 32)

    def quote(self, c, k, y=1330):
        """条文の引用と出典"""
        if k <= .01: return
        c.save(); c.translate(W / 2, y); q = .94 + .06 * k; c.scale(q, q); a = clamp(k)
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-500, -170, 500, 170), 30, 30), paint(WHITE, .97 * a)); c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-500, -170, -482, 170), 8, 8), paint(GRN, a))
        self.text(c, "「コーナーエリアの中に", -448, -100, 66, INK, a); self.text(c, "置かなければならない」", -448, -8, 66, INK, a)
        c.drawLine(-440, 62, 452, 62, paint("#C9CCC6", a, 3))
        self.text(c, "出典：JFAサッカー競技規則2026/27 第17条「コーナーキック」", -448, 112, 30, "#46514F", a, "Bold"); c.restore()

    def mark(self, c, ok, x, y, k, r=46):
        """○ と ×"""
        if k <= .01: return
        c.save(); c.translate(x, y); c.scale(k, k); c.drawCircle(0, 0, r + 6, paint(WHITE)); c.drawCircle(0, 0, r, paint(GRN if ok else RED)); q = r * .42; p = paint(WHITE, 1, r * .24)
        if ok: c.drawCircle(0, 0, r * .5, p)
        else: c.drawLine(-q, -q, q, q, p); c.drawLine(-q, q, q, -q, p)
        c.restore()

    def gap(self, c, cam, b, k):
        """アークの縁からボールの縁までのすき間を、両矢印で示す"""
        if k <= .02: return
        d = float(np.hypot(*b)); u = np.array(b) / d; p, q = (np.array(project(cam, (*(u * v), 0))[:2]) for v in (film.R + .03, film.R + .03 + (d - film.BR - film.R - .06) * min(1, k)))
        g = math.atan2(*(q - p)[::-1]); path = skia.Path()
        for (x, y), s in ((p, 1), (q, -1)):
            for w in (.6, -.6): path.moveTo(x, y); path.lineTo(x + s * 26 * math.cos(g + w), y + s * 26 * math.sin(g + w))
        path.moveTo(*map(float, p)); path.lineTo(*map(float, q)); c.drawPath(path, paint(WHITE, 1, 20)); c.drawPath(path, paint(RED, 1, 10))
        return (p + q) / 2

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
        bx, by, _ = P((*s["ball"], film.BR)); br = rad((*s["ball"], film.BR))
        if n == "watch":
            self.tag(c, "コーチの目線", 215, 470, "#4A4E52", pop(t, .15), 46)
            x, y, _ = head("hero", 3.3); self.tag(c, "蹴る子", x - 60, y - 46, GRN, pop(t, .3), 42, tail="down")
            self.pointer(c, bx, by, br + 34, RED, t, .75); self.tag(c, "アークの外", bx + 130, by + br + 104, RED, pop(t, 1.15), 48, tail="up")
            self.corner(c, s, pop(t, .5), [s["ball"]], Y=1390, bad=True)
        if n == "eye":
            self.dark(c, W / 2, 960, 1500 - 820 * smooth(t / .4), 1900 - 960 * smooth(t / .4), .9 * smooth(t / .4), .55)
            self.tag(c, "蹴る子の目線", 215, 470, GRN, pop(t, .12), 46)
            self.tag(c, "ゴール前の味方", 700, 720, BLUE, pop(t, .5), 46, tail="down")
            self.tag(c, "足もとの置き場所は 見ていない", W / 2, 1500 + 8 * math.sin(t * 6), RED, pop(t, 1.25), 50, tail="down")
        if n == "stop":
            x, y, _ = head("hero", 3.9); k = pop(t, 1.75, .2) * (t < 3.3)
            if k: self.text(c, "!", x - 10, y + 50 - 20 * k, 118 * k + 1, RED, align=.5, stroke=(WHITE, 18))
            x, y, _ = head("ref", 0); self.tag(c, "審判", x, y + 60, "#7A6718", pop(t, .3), 42)
            if t > 1.65: x, y, _ = head("ref", 3.3); self.bubble(c, LINES["r1"]["sub"][0], 640, 500, x, y - 8, pop(t, 1.68), 58, WHITE, INK, "#A08A2C")
            if t > 2.4: self.pointer(c, bx, by, br + 30, RED, t, 2.4); self.tag(c, "アークの外", bx + 60, by + br + 104, RED, pop(t, 2.6), 48, tail="up")
        if n == "place":
            if t < 1.5: self.arrow(c, cam, [film.B_NG + [-.55, .4], film.B_OK + [.12, -.5]], YEL, smooth((t - .1) / .4) * (t < 1.0), 15)
            k = pop(t, 1.35); x, y, _ = P((1.35, -1.35, 0)); self.tag(c, "コーナーエリア", x + 130, y + 210, YEL, k, 52, INK, tail="up")
            self.quote(c, smooth((t - 2.45) / .3), 1400)
            x, y, _ = P((0, 0, 2.6)); self.tag(c, "旗は 動かさない", x + 220, y - 70, "#B4602A", pop(t, 6.2), 42)
        if n == "look":
            J = film.JUDGE; pr = [P((*b, film.BR)) for b in J]; rr = [rad((*b, film.BR)) for b in J]
            if t < 2.6:
                x, y, _ = P((*J[1], .1)); self.pointer(c, x, y, 120, YEL, t, .9); self.tag(c, "ここを見る", x + 215, y + 180, YEL, pop(t, 1.1), 52, INK, tail="up")
            self.tag(c, "真上から見ると", 225, 1560, INK, pop(t, 2.45), 42)
            (x, y, _), r = pr[0], rr[0]
            if t > 2.95: self.pointer(c, x, y, r + 26, GRN, t, 2.95) if t < 4.5 else None; self.mark(c, True, x + r + 80, y - 14, pop(t, 3.2)); self.tag(c, "中", x + r + 190, y - 14, GRN, pop(t, 3.3), 52)
            (x, y, _), r = pr[1], rr[1]
            if t > 4.55:
                k = smooth((t - 5.2) / .3)                                   # ボールと線が重なる部分を光らせる
                a_ = np.radians(np.linspace(20, 80, 60)); pt = [P((q * math.cos(u), -q * math.sin(u), .0))[:2] for q, us in ((film.R, a_), (film.R - film.LINE, a_[::-1])) for u in us]
                band = skia.Path(); band.addPoly([skia.Point(*map(float, q)) for q in pt], True); disc = skia.Path(); disc.addCircle(x, y, r); lens = skia.Op(band, disc, skia.PathOp.kIntersect_PathOp)
                if lens: c.drawPath(lens, paint(YEL, .92 * k)); c.drawPath(lens, paint(INK, k, 5))
                if t < 7.5: self.pointer(c, x, y, r + 26, GRN, t, 4.55)
                self.mark(c, True, x + r + 84, y - 62, pop(t, 6.6)); self.tag(c, "一部がライン", x + r + 212, y + 44, GRN, pop(t, 5.2), 48)
                self.tag(c, "ラインも エリアの一部", x + r + 200, y + 142, INK, pop(t, 5.7) * (t < 7.6), 38)
            (x, y, _), r = pr[2], rr[2]
            if t > 7.65:
                self.pointer(c, x, y, r + 26, RED, t, 7.65); m = self.gap(c, cam, J[2], smooth((t - 7.85) / .3))
                if m is not None: self.tag(c, "すき間", m[0] - 190, m[1] + 6, RED, pop(t, 8.0), 50)
                self.mark(c, False, x + r + 84, y + 6, pop(t, 8.7)); self.tag(c, "置き直し", x + r + 262, y + 6, RED, pop(t, 8.75), 52)
        if n == "dist":
            k = smooth((t - 1.7) / .7); arc = [P((*film.pol(film.FAR, a), .04))[:2] for a in np.linspace(14, 76, 60)]; path = skia.Path(); path.moveTo(*arc[0]); [path.lineTo(*q) for q in arc[1:]]
            for cl, w_ in ((WHITE, 15), (YEL, 9)): p = paint(cl, k, w_); p.setPathEffect(skia.DashPathEffect.Make([30, 24], 0)); c.drawPath(path, p)
            self.arrow(c, cam, [film.pol(film.R + .3, 45), film.pol(film.FAR - 1.8, 45)], YEL, smooth((t - 1.9) / .8), 17)
            x, y, _ = P((*film.pol(15, 45), 0)); self.tag(c, "9.15m以上", x + 20, y + 10, YEL, pop(t, 2.45), 70, INK)
            x, y, _ = head("opp2", 3.3); self.tag(c, "相手", x, y - 46, RED, pop(t, .3) * (t < 2.3), 44, tail="down")
            self.far(c, s, pop(t, .4))
        if n == "start":
            if t > film.T_KICK + .1:
                x, y, _ = P((*film.B_OK, film.BR)); p = paint(WHITE, .95 * smooth((t - film.T_KICK - .1) / .3), 7); p.setPathEffect(skia.DashPathEffect.Make([16, 14], 0)); c.drawCircle(x, y, rad((*film.B_OK, film.BR)), p)
            self.tag(c, "明らかに動いた", bx, by + br + 200, YEL, pop(t, 1.75) * (t < 3.2), 50, INK, tail="up")
            self.tag(c, "インプレー！", bx, by + br + 310, GRN, pop(t, 2.15) * (t < 3.2), 64)
            self.tag(c, "エリアの中のままでも 開始", W / 2 + 40, by + br + 240, YEL, pop(t, 3.45), 52, INK, tail="up")
        if n == "home":
            for q, s_, cl in (("coach", "コーチ", "#4A4E52"), ("parent", "保護者", "#8A6530")): x, y, _ = head(q, 0); self.tag(c, s_, x - (50 if q == "parent" else 0), y + 62, cl, pop(t, .4), 40)
            if t < 4.6:
                self.tag(c, "失敗", 200, 530, "#5A6780", pop(t, .7), 54)
                if t > 1.15: e = smooth((t - 1.15) / .25); [c.drawLine(120, 530, 120 + 160 * e, 530, paint(cl, 1, w_)) for cl, w_ in ((WHITE, 18), (RED, 10))]
                self.tag(c, "感覚を 覚える機会", 660, 530, YEL, pop(t, 2.3), 58, INK)
            else:
                x, y, _ = head("coach", 3.2); self.bubble(c, LINES["c1"]["sub"][0], 640, 450, x - 20, y - 8, pop(t, 4.7), 56, WHITE, INK, "#4A4E52")
                if t > 6.7: x, y, _ = head("hero", 3.3); self.bubble(c, LINES["s1"]["sub"][0], 380, 620, x, y - 6, pop(t, 6.75), 54, "#E9FFF6", INK, GRN)
        self.steps(c, film.STEP[n])
        T = film.START[n] + t; say = [(k, film.START[m] + a) for m, _, l in film.SHOTS for k, a in l]     # 台詞は場面をまたいでよい
        for i_, (k, a) in enumerate(say):
            L = LINES[k]; d = self.V[k]
            if "who" in L: continue                                          # 会話は吹き出しで出す
            cut = [a + d["brk"][q] for q in L.get("cut", [])]
            end = min(a + d["d"] + (.4 if n != "home" else .15), say[i_ + 1][1] if i_ + 1 < len(say) else film.TOTAL)
            if not a - .05 <= T < end: continue
            i = sum(T >= q for q in cut); k0 = cut[i - 1] if i else a - .05
            self.caption(c, L["sub"][i], smooth((T - k0) / .12) * .999 + .001, size=64)

    def thumb(self, png):
        """サムネイル: アークの外に置いて、止められる場面"""
        surf = skia.Surface(W, H); c = surf.getCanvas(); im = skia.Image.open(png); S = film.thumb(); cam = S["cam"]
        c.drawImageRect(im, skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.CubicResampler.CatmullRom()))
        x, y, z = project(cam, (*S["ball"], film.BR)); r = film.BR * H / 2 / math.tan(math.radians(cam["vfov"]) / 2) / z
        for cl, w_ in ((WHITE, 34), (RED, 20)): c.drawCircle(x, y, r + 34, paint(cl, 1, w_))
        self.mark(c, False, x + r + 130, y + 40, 1, 84)
        for s, y, sz, cl in (("コーナーキック", 240, 134, WHITE), ("置き直し！", 440, 204, YEL)):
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
