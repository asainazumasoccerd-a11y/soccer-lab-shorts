"""描いた3Dコマに、視野の暗がり・ポインター・図・字幕を重ねて動画にする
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
        c.save(); c.translate(W / 2, y); q = .94 + .06 * k; c.scale(q, q)
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-tw / 2 - 34, -56, tw / 2 + 34, 56), 26, 26), paint(INK, .92 * clamp(k)))
        x = -tw / 2
        for cl, t in seg:
            x += self.text(c, t, x, 0, size, {"": WHITE, "r": "#FF9A8B", "b": "#9CC4FF", "y": YEL}[cl], clamp(k))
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
        """今どの段にいるか（問題→原因→原則→手順→練習→まとめ）"""
        y, w, g = 196, 148, 12; x0 = (W - (6 * w + 5 * g)) / 2
        for j, s in enumerate(film.STEPS):
            x = x0 + j * (w + g); on = j == i
            c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y - 28, w, 56), 28, 28),
                        paint(YEL if on else INK, 1 if on else (.72 if j < i else .42)))
            self.text(c, s, x + w / 2, y, 34 if on else 29, INK if on else WHITE, 1 if on else (.95 if j < i else .75), align=.5)

    def dark(self, c, x, y, rx, ry, a, soft=.55):
        """見えていない範囲を暗くする。(x,y) を中心に楕円だけ明るい"""
        c.saveLayer(None, None)
        c.drawColor(col("#101A2B", a))
        m = skia.Matrix(); m.setScale(1, ry / rx, x, y)
        g = skia.GradientShader.MakeRadial(skia.Point(x, y), rx, [col("#000000", 1), col("#000000", 1), col("#000000", 0)], [0, soft, 1], skia.TileMode.kClamp, 0, m)
        c.drawPaint(skia.Paint(Shader=g, BlendMode=skia.BlendMode.kDstOut)); c.restore()

    def lit(self, c, pts, a):
        """見えている範囲（pts を囲む形）だけ明るく残し、ほかを暗くする"""
        from scipy.spatial import ConvexHull
        p = np.array([q[:2] for q in pts]); p = p[ConvexHull(p).vertices]; path = skia.Path(); path.addPoly([skia.Point(*map(float, q)) for q in p], True)
        c.saveLayer(None, None); c.drawColor(col("#101A2B", a)); m = skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 34)
        for st in (0, 60): q = paint("#000000", 1, st); q.setMaskFilter(m); q.setBlendMode(skia.BlendMode.kDstOut); c.drawPath(path, q)
        c.restore()

    def radar(self, c, s, me, seen, t, k, color=GRN):
        """上から見た図。上が目線の主の正面。扇＝今見えている範囲。seen=[(名前, 色, 見えている度合い 0-1)]"""
        X, Y, R = 232, 1330, 178; o = np.array(s["actors"][me]["pos"][:2]); a0 = math.radians(s["base"])
        def to(p):
            d = np.asarray(p[:2], float) - o; r = float(np.hypot(*d)) * R / s.get("range", 13.5 if me == "hero" else 9.); a = math.atan2(d[0], -d[1]) - a0; return -r * math.sin(a), -r * math.cos(a)
        c.save(); c.translate(X, Y); c.scale(k, k)
        c.drawCircle(0, 0, R + 8, paint(WHITE, .95)); c.drawCircle(0, 0, R, paint("#1B2740"))
        clip = skia.Path(); clip.addCircle(0, 0, R); c.save(); c.clipPath(clip, True)
        c.drawArc(skia.Rect.MakeLTRB(-R, -R, R, R), -90 - (s["eye"] - s["base"]) - s["half"], 2 * s["half"], True, paint("#FFF1A8", .92))
        if s.get("shade"):                                                  # 相手のうしろは見えない
            x, y = to(s["actors"]["opp"]["pos"]); d = math.hypot(x, y); q = (R + d) / 2; p = paint("#1B2740", s["shade"], R - d); p.setStrokeCap(skia.Paint.kButt_Cap)
            c.drawArc(skia.Rect.MakeLTRB(-q, -q, q, q), math.degrees(math.atan2(y, x)) - 9, 18, False, p)
        if s.get("space_k"): c.drawCircle(*to(s["space_at"]), 34 * s["space_k"], paint(YEL, .95))
        if s.get("block"):                                                  # 味方への道が、相手でふさがっている
            x, y = to(s["actors"]["mate"]["pos"]); p = paint(WHITE, s["block"], 6); p.setPathEffect(skia.DashPathEffect.Make([12, 12], 0)); c.drawLine(0, -24, x, y, p)
        c.restore()
        for n, cl, q in seen:
            x, y = to(s["actors"][n]["pos"]); d = math.hypot(x, y)
            if d > R - 26: x, y = x * (R - 26) / d, y * (R - 26) / d
            if q < 1: r = 27 + 5 * math.sin(t * 9); c.drawCircle(x, y, r, paint(WHITE, 1 - q)); c.drawCircle(x, y, r - 5, paint(cl, 1 - q)); self.text(c, "?", x, y, 34, WHITE, 1 - q, align=.5)
            if q > 0: c.drawCircle(x, y, 25 * q, paint(WHITE)); c.drawCircle(x, y, 20 * q, paint(cl))
        b = to(s["ball"])
        if math.hypot(*b) < R - 6: c.drawCircle(*b, 9, paint(WHITE)); c.drawCircle(*b, 9, paint(INK, 1, 3))
        c.drawCircle(0, 0, 24, paint(WHITE)); c.drawCircle(0, 0, 19, paint(color)); c.restore()
        self.tag(c, "上から見た図", X, Y + R + 44, INK, k, 30)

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

    def badge(self, c, s, x, y, bg, k, fg=WHITE, r=40):
        """手順の番号"""
        if k <= .01: return
        c.save(); c.translate(x, y); c.scale(k, k); c.drawCircle(0, 0, r + 6, paint(WHITE)); c.drawCircle(0, 0, r, paint(bg)); self.text(c, s, 0, 0, r * 1.3, fg, align=.5); c.restore()

    def drill(self, c, s, t):
        """練習の段階"""
        self.badge(c, s[0], 110, 470, YEL, pop(t, .15), INK, 34); f = self.font(42); k = pop(t, .2)
        self.tag(c, s[1], 172 + f.measureText(s[1]) / 2, 470, INK, k, 42)

    # ------------------------------------------------ 1コマ
    def draw(self, c, f):
        s = film.frame(f); n, t, cam, A = s["shot"], s["t"], s["cam"], s["actors"]
        P = lambda p: project(cam, p)
        head = lambda k, z=3.3: P((*A[k]["pos"][:2], z * A[k]["scale"]))
        G = lambda k, z=0.: np.array(A[k]["pos"][:2])
        if n == "watch":
            k = s["wedge"]; hx, hy, _ = head("opp"); mx, my, mz = head("mate", 1.9)
            if k > 0: self.lit(c, [P((*(G(q) + [dx, dy]), z)) for q in ("hero", "opp") for dx in (-1.5, 1.5) for dy in (-.6, .6) for z in (0, 3.7)], .8 * k)
            self.tag(c, "コーチの目線", 215, 470, "#4A4E52", pop(t, .15), 46)
            x, y, _ = head("hero", 0); self.tag(c, "ボールを持つ子", x + 40, y + 56, GRN, pop(t, .3), 38)
            self.tag(c, "寄せてくる", hx - 62, hy - 44, RED, pop(t, .45), 44, tail="down")
            r = 960 / math.tan(math.radians(22)) * 1.75 / mz
            if t < film.T_HIDE + .1:
                if t > 1.55: self.pointer(c, mx, my, r, BLUE, t, 1.6)
                self.tag(c, "空いている味方", mx + 90, my + r + 66, BLUE, pop(t, 1.7), 46, tail="up")
            else:
                q = smooth((t - film.T_HIDE - .1) / .3); pp = paint("#8DBBFF", .95 * q, 8); pp.setPathEffect(skia.DashPathEffect.Make([22, 18], t * 30)); c.drawCircle(mx, my, r, pp)
                self.text(c, "?", mx, my, 92, "#CFE2FF", q, align=.5); self.tag(c, "見えない", mx + 20, my + r + 66, BLUE, pop(t, film.T_HIDE + .3), 44, tail="up")
            s.update(eye=180., base=180., half=180 - 160 * k, block=k, shade=k, range=22.); self.radar(c, s, "hero", [("coach", "#8C9298", 1), ("mate", BLUE, 1 - k), ("opp", RED, 1)], t, pop(t, .3))
            d = (G("coach") - G("hero")) * 178 / 22; self.text(c, "コーチ", 232 + d[0], 1330 - d[1] - 40, 28, WHITE if k > .5 else INK, smooth((t - .6) / .2), align=.5)
            self.tag(c, "黄色＝この子に見えている範囲" if k > 0 else "コーチには ぜんぶ見えている", 330, 1640, YEL if k > 0 else INK, pop(t, film.T_HIDE + .2) if k > 0 else pop(t, .6), 38, INK if k > 0 else WHITE)
        if n == "fail":
            x, y, _ = head("hero", 3.9); k = pop(t, 1.72, .2)
            if k: self.text(c, "!", x - 40, y + 60 - 20 * k, 118 * k + 1, RED, align=.5, stroke=(WHITE, 18))
            if t < 1.6: self.arrow(c, cam, [G("hero") + [0, 1.9], [0, 2.2]], RED, smooth((t - .35) / .4) if G("hero")[1] < -1.2 else 0)
        if n == "dark":
            x, y, z = P((*G("opp"), 1.7)); k = smooth((t - .1) / .5); r = 960 * 2.6 / math.tan(math.radians(42)) / z      # 相手の大きさに合わせた明るい範囲
            q = max(330, r * .82); self.dark(c, W / 2, 900, 1500 - (1500 - q) * k, 1900 - (1900 - max(560, q * 1.35)) * k, .92 * k)
            hx, hy, _ = head("opp", 2.55); rr = r * .37
            if .5 < t < 3.5: self.pointer(c, hx, hy, max(70, rr), RED, t, .55)
            self.tag(c, "寄せてくる", hx, hy - max(70, rr) * 1.25 - 62, RED, pop(t, .9) * (t < 3.5), 48, tail="down")
            s.update(base=180., half=20, block=smooth((t - 4.2) / .3))
            if t > 3.75:                                                    # 相手の陰にいる味方
                x, y, _ = P((*G("mate"), 2.0)); pp = paint("#8DBBFF", .95 * smooth((t - 3.9) / .3), 8); pp.setPathEffect(skia.DashPathEffect.Make([22, 18], t * 30)); qx = 74 + 4 * math.sin(t * 6)
                c.drawCircle(x, y, qx, pp); self.text(c, "?", x, y, 76, "#CFE2FF", smooth((t - 3.9) / .3), align=.5)
                self.tag(c, "味方は 相手のかげ", W / 2, 470, BLUE, pop(t, 4.2), 48)
            self.radar(c, s, "hero", [("mate", BLUE, 0), ("opp", RED, 1)], t, pop(t, .35))
        if n == "back":
            self.arrow(c, cam, [G("opp") + [0, 3.2], G("opp") + [0, 1.3]], RED, smooth((t - .3) / .3) * (t < 1.5))
            x, y, _ = head("opp", 3.3); self.tag(c, "相手", x, y - 58, RED, pop(t, .2), 46, tail="down")
            x, y, _ = P((*s["space_at"], 0)); self.tag(c, "空いている背中", x + 60, y + 118 + 6 * math.sin(t * 7), YEL, pop(t, 1.6), 50, INK, tail="up")
        if n == "blind":
            k = smooth((t - .1) / .45); self.dark(c, W / 2, 1010, 1500 - 860 * k, 1900 - 950 * k, .93 * k, .6)
            tau = s["tau"]; az = lambda p: abs((math.degrees(film.azimuth(G("opp"), p)) - s["eye"] + 180) % 360 - 180); a = az(G("hero")); see = 1 - smooth((a - 20) / 14)
            s.update(base=0., half=27, space_k=s["space"]); self.radar(c, s, "opp", [("mate", BLUE, 1), ("hero", GRN, see)], t, pop(t, .2), RED)
            self.tag(c, "相手の目線", 215, 470, RED, pop(t, .15), 42)
            x, y, z = P((*s["ball"], .33))
            if 1.25 < t < 4.0 and z > .6: self.pointer(c, x, y, 960 / math.tan(math.radians(42)) * .33 / z + 34, YEL, t, 1.25)
            self.tag(c, "走る人は 見えていない", 690, 470, GRN, pop(t, 2.3) * (t < 3.95), 46)
            self.tag(c, "気づいた時には うしろ", 690, 470, YEL, pop(t, 4.25), 46, INK)
        if n == "step":
            b0 = film.p_ball(film.T_PASS); hs = [film.p_hero(v)["pos"][:2] for v in np.linspace(1.3, 2.62, 14)]
            self.arrow(c, cam, [b0 + (film._touch - b0) * .06, b0 + (film._touch - b0) * .92], BLUE, smooth((t - .75) / .45))
            self.arrow(c, cam, hs, YEL, smooth((t - 2.1) / 1.0), 15)
            x, y, _ = P((*(b0 + (film._touch - b0) * .45), 0)); self.badge(c, "1", x - 30, y + 74, BLUE, pop(t, .8))
            x, y, _ = P((3.1, 3.0, 0)); self.badge(c, "2", x + 62, y + 24, YEL, pop(t, 2.2), INK)
            x, y, _ = P((*s["space_at"], 0)); self.tag(c, "背中側", x + 40, y - 96, YEL, pop(t, 2.7) * (t < 3.9), 44, INK, tail="down")
            x, y, _ = head("mate", 0); self.tag(c, "味方＝壁", x + 10, y + 60, BLUE, pop(t, .5), 40)
            x, y, _ = head("opp", 3.3); self.tag(c, "相手", x, y - 48, RED, pop(t, .3) * (t < 2.7), 38, tail="down")
            self.tag(c, "明るい所＝相手が見ている範囲", W / 2, 1560, INK, pop(t, 1.9), 36)
        if n == "go":
            self.badge(c, "3", 110, 1560, GRN, pop(t, .15), r=46); self.tag(c, "受けて 前へ", 330, 1560, GRN, pop(t, .25), 46)
            if t > 1.1: g = np.array(s["ball"]) + [.1, .7]; self.arrow(c, cam, [g, g + [.5, 2.3]], YEL, smooth((t - 1.15) / .4), 18)
            x, y, _ = head("opp", 3.3); self.tag(c, "相手", x, y - 48, RED, pop(t, 1.25), 38, tail="down") if t > 1.2 else None
        if n == "d1":
            self.drill(c, ("1", "2人組＋コーン"), t)
            x, y, _ = P((*film.CONE, 1.6)); self.tag(c, "相手役", x, y - 60, RED, pop(t, 1.95), 42, tail="down")
            x, y, _ = head("mate", 3.3); self.tag(c, "壁役", x, y - 56, BLUE, pop(t, .5), 42, tail="down")
            hs = [film.p_hero(v)["pos"][:2] for v in np.linspace(1.3, 2.62, 14)]; self.arrow(c, cam, hs, YEL, smooth((t - 2.1) / 1.2), 12, dash=True)
        if n == "d2":
            self.drill(c, ("2", "ディフェンス1人"), t)
            x, y, _ = head("opp", 3.3); self.tag(c, "相手", x, y - 52, RED, pop(t, .8), 42, tail="down")
            x, y, _ = head("coach", 0); self.tag(c, "コーチ", x, y + 56, "#4A4E52", pop(t, .3), 40)
            x, y, _ = head("coach", 3.3); self.bubble(c, LINES["c1"]["sub"][0], 640, 618, x, y - 6, pop(t, 2.35), 54, WHITE, INK, "#4A4E52") if t > 2.3 else None
        if n == "coach":
            self.tag(c, "コーチの目線", 215, 470, "#4A4E52", pop(t, .2), 42)
            if t > 1.0:
                p = np.array(film.p_hero(1.2)["pos"][:2]); self.arrow(c, cam, [p + [.9, -.3], p + [1.5, .6], p + [2.3, 2.3]], YEL, smooth((t - 1.15) / .7) * (t < 2.5), 17)
                x, y, _ = head("hero", .35); self.pointer(c, x, y, 118, YEL, t, 1.1)
                self.tag(c, "ここを見る", x - 120, y + 190, YEL, pop(t, 1.25), 50, INK, tail="up")
        if n == "home":
            for q, s_, cl in (("coach", "コーチ", "#4A4E52"), ("parent", "保護者", "#8A6530")): x, y, _ = head(q, 0); self.tag(c, s_, x, y + 62, cl, pop(t, .4), 40)
            if t < 4.0:
                k = pop(t, 1.0); self.tag(c, "抜けなかった", 300, 530, "#5A6780", k, 50)
                if t > 1.75:
                    e = smooth((t - 1.75) / .25); c.drawLine(130, 530, 130 + 340 * e, 530, paint(WHITE, 1, 18)); c.drawLine(130, 530, 130 + 340 * e, 530, paint(RED, 1, 10))
                self.tag(c, "壁を使えた？", 770, 530, YEL, pop(t, 2.65), 56, INK)
            else:
                x, y, _ = head("parent", 3.2); self.bubble(c, LINES["p1"]["sub"][0], 640, 470, x - 20, y - 8, pop(t, 4.0), 56, WHITE, INK, "#8A6530")
                if t > 6: x, y, _ = head("hero", 3.3); self.bubble(c, LINES["s1"]["sub"][0], 420, 640, x, y - 6, pop(t, 6.05), 54, "#E9FFF6", INK, GRN)
        self.steps(c, film.STEP[n])
        for k, a in next(l for m, _, l in film.SHOTS if m == n):
            L = LINES[k]; d = self.V[k]
            if "who" in L: continue                                          # 会話は吹き出しで出す
            cut = [a + d["brk"][q] for q in L.get("cut", [])]
            nxt = [q for m, q in next(l for m, _, l in film.SHOTS if m == n) if q > a]
            end = min(a + d["d"] + (.5 if n != "home" else .15), nxt[0] if nxt else film.DUR[n])
            if not a - .05 <= t < end: continue
            i = sum(t >= q for q in cut); k0 = cut[i - 1] if i else a - .05
            self.caption(c, L["sub"][i], smooth((t - k0) / .12) * .999 + .001, size=76 if n == "fail" else 60)

    def thumb(self, png):
        """サムネイル: 相手の背中へ抜け出した主役"""
        surf = skia.Surface(W, H); c = surf.getCanvas(); im = skia.Image.open(png); S = film.thumb(); cam = S["cam"]
        c.drawImageRect(im, skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.CubicResampler.CatmullRom()))
        self.arrow(c, cam, [(1.75, -.35), (-.15, -2.2)], YEL, 1, 26)
        for s, y, sz, cl in (("抜けない時は", 250, 142, WHITE), ("ワンツー！", 450, 200, YEL)):
            self.text(c, s, W / 2 + (30 if cl == YEL else 0), y, sz, cl, align=.5, stroke=(INK, 34))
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
