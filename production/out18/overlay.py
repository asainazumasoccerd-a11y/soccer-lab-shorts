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

    def radar(self, c, s, seen, t, k):
        """上から見た図。上が主役の正面。扇＝今見えている範囲"""
        X, Y, R = 232, 1330, 178
        c.save(); c.translate(X, Y); c.scale(k, k)
        c.drawCircle(0, 0, R + 8, paint(WHITE, .95)); c.drawCircle(0, 0, R, paint("#1B2740"))
        clip = skia.Path(); clip.addCircle(0, 0, R); c.save(); c.clipPath(clip, True)
        to = lambda p: (-p[0] * R / 11.5, p[1] * R / 11.5)                    # 主役の左手側(+X)が図の左
        for lo, hi in seen["arc"]:
            c.drawArc(skia.Rect.MakeLTRB(-R, -R, R, R), -90 - hi, hi - lo, True, paint("#5E7F78", .75))
        a = s["eye"]; hw = seen["half"]
        c.drawArc(skia.Rect.MakeLTRB(-R, -R, R, R), -90 - a - hw, 2 * hw, True, paint("#FFF1A8", .92))
        c.restore()
        if seen.get("space"):
            x, y = to(film.SPACE); q = seen["space"]; c.drawCircle(x, y, 34 * q, paint(YEL, .95))
        for n, cl in (("opp", RED), ("mate", BLUE)):
            if n in s["actors"]:
                x, y = to(s["actors"][n]["pos"]); q = seen.get(n, 0); d = math.hypot(x, y)
                if d > R - 26: x, y = x * (R - 26) / d, y * (R - 26) / d
                if q < 1:                                                # まだ見ていない相手
                    r = 27 + 5 * math.sin(t * 9); c.drawCircle(x, y, r, paint("#E8968A", 1 - q)); self.text(c, "?", x, y, 34, "#1B2740", 1 - q, align=.5)
                if q > 0:
                    c.drawCircle(x, y, 25 * q, paint(WHITE)); c.drawCircle(x, y, 20 * q, paint(cl))
        b = to(s["ball"]); d = math.hypot(*b)
        if d < R - 6: c.drawCircle(*b, 9, paint(WHITE)); c.drawCircle(*b, 9, paint(INK, 1, 3))
        c.drawCircle(0, 0, 24, paint(WHITE)); c.drawCircle(0, 0, 19, paint(GRN))
        c.restore()
        self.tag(c, "上から見た図", X, Y + R + 44, INK, k, 30)

    # ------------------------------------------------ 1コマ
    def draw(self, c, f):
        s = film.frame(f); n, t, cam, A = s["shot"], s["t"], s["cam"], s["actors"]
        P = lambda p: project(cam, p)
        head = lambda k, z=3.3: P((*A[k]["pos"][:2], z * A[k]["scale"]))
        if n == "fail":
            x, y, _ = head("hero", 3.9); k = pop(t, 1.86, .2)
            if k: self.text(c, "!", x - 60, y + 92 - 20 * k, 118 * k + 1, RED, align=.5, stroke=(WHITE, 18))
        if n == "dark":
            x, y, _ = P((*s["ball"], .33)); k = smooth((t - .1) / .5)
            if t > 5.0: x, y = [q + (u - q) * smooth((t - 5.0) / .3) for q, u in zip(P((*film._d_ball(5.0), .33))[:2], (W / 2, 960))]
            size = 1500 - 1190 * k + 330 * smooth((t - 4.85) / .35)
            self.dark(c, x, y, size, size * 1.05, .93 * k)
            r = P((*(s["ball"] + [.33, 0]), .33))[0] - P((*s["ball"], .33))[0]
            if t < 4.6: self.pointer(c, x, y, max(62, abs(r) + 26), YEL, t, .55)
            self.tag(c, "見えているのは ボールだけ", W / 2, 470, YEL, pop(t, .8) * (t < 2.75), 42, INK)
            self.tag(c, "うしろは 見えていない", W / 2, 470, "#5A6780", pop(t, 3.1) * (t < 4.7), 42)
            self.radar(c, s, dict(arc=[], half=17, opp=smooth((t - 4.75) / .15)), t, pop(t, .35))
            if t > 4.75: self.tag(c, "気づいた時には 遅い", W / 2, 470, RED, pop(t, 4.8), 48)
        if n == "scan":
            w = smooth((t - .12) / .42)                                     # 首を振ると、見える範囲が広がる
            self.dark(c, W / 2, 1010 - 40 * w, 330 + 520 * w, 340 + 900 * w, .93, .55 + .2 * w)
            az = [float(film.keys(q, film.SCAN)) for q in np.arange(0, t + .01, .05)]
            seen = dict(arc=[(min(az) - 24, max(az) + 24)], half=24, opp=smooth((t - .45) / .2), mate=smooth((t - 1.85) / .2), space=smooth((t - 2.75) / .3))
            if .4 < t < 1.6:
                x, y, _ = head("opp", 2.55); self.pointer(c, x, y, 178, RED, t, .5); self.tag(c, "相手", x, y - 262, RED, pop(t, .62), 56, tail="down")
            if t > 1.85:
                x, y, _ = head("mate", 2.55); self.pointer(c, x, y, 112, BLUE, t, 1.95); self.tag(c, "味方", x, y - 186, BLUE, pop(t, 2.05), 56, tail="down")
            if t > 2.8:
                x, y, _ = P((*film.SPACE, 0)); self.tag(c, "空いている場所", x + 40, y - 175 + 7 * math.sin(t * 7), YEL, pop(t, 3.0), 50, INK, tail="down")
            self.radar(c, s, seen, t, 1)
        if n == "turn":
            hd = math.degrees(A["hero"]["head_tw"])                          # 首の動きを弧の矢印で
            if abs(hd) > 14 and t > .85:
                a = np.linspace(0, hd, 30); q = [P((*(film.direction(v) * 1.45), 3.45))[:2] for v in a]
                p = skia.Path(); p.moveTo(*q[0]); [p.lineTo(*v) for v in q[1:]]
                for wd, cl in ((24, WHITE), (13, YEL)): c.drawPath(p, paint(cl, 1, wd))
                (x1, y1), (x2, y2) = q[-4], q[-1]; g = math.atan2(y2 - y1, x2 - x1); h = skia.Path()
                h.moveTo(x2 + 34 * math.cos(g), y2 + 34 * math.sin(g)); h.lineTo(x2 + 32 * math.cos(g + 2.2), y2 + 32 * math.sin(g + 2.2)); h.lineTo(x2 + 32 * math.cos(g - 2.2), y2 + 32 * math.sin(g - 2.2)); h.close()
                c.drawPath(h, paint(WHITE, 1, 12)); c.drawPath(h, paint(YEL))
            self.tag(c, "明るい所＝見える範囲", W / 2, 1560, INK, pop(t, .5), 38)
        if n == "time":
            self.timing(c, t)
            if t > 2.1:
                x, y, _ = head("opp", 2.3); self.pointer(c, x, y, 74, RED, t, 2.15) if t < 5 else None; self.tag(c, "相手", x, y + 178, RED, pop(t, 2.25), 40)
            if t > 3.4:
                x, y, _ = head("mate", 2.3); self.pointer(c, x, y, 74, BLUE, t, 3.45) if t < 5 else None; self.tag(c, "味方", x + 128, y - 20, BLUE, pop(t, 3.55), 40)
                x, y, _ = P((*s["space_at"], 0)); self.tag(c, "空いている", x, y + 84, YEL, pop(t, 3.8), 36, INK)
        if n == "go":
            x, y, _ = P((*film.SPACE, 0))
            if 1.0 < t: self.tag(c, "空いている場所", max(x, 250), y + 150, YEL, pop(t, 1.1), 46, INK, tail="up")
            x, y, _ = head("opp", 3.3)
            if t < 1.5: self.tag(c, "相手", x, y - 60, RED, pop(t, .15), 44, tail="down")
        if n == "drill":
            x, y, _ = head("coach", 0); self.tag(c, "コーチ", x, y + 62, "#4A4E52", pop(t, .5), 40)
            if t > 3.1:
                x, y, _ = P((film.COACH[0] - 1.8, film.COACH[1] - .3, 3.55))
                k = 1 if 3.2 < t < 4.3 or t > 4.6 else 0
                if k and t < 5.9: self.pointer(c, x, y, 128, YEL if t < 4.6 else GRN, t, 3.2 if t < 4.6 else 4.6)
            if 4.62 < t < 5.6: x, y, _ = head("hero", 3.3); self.tag(c, "見た！", x - 60, y - 70, GRN, pop(t, 4.7), 46, tail="down")
            if t > 5.93: x, y, _ = head("hero", 3.35); self.bubble(c, "青！", x - 40, y - 135, x, y - 6, pop(t, 5.95, .22), 78, WHITE, "#2F7BE0")
            self.tag(c, "さわる前に言えた", 470, 1560, GRN, pop(t, 6.6), 44)
        if n == "coach":
            x, y, _ = head("coach", 0); self.tag(c, "コーチの目線", 215, 1500, "#4A4E52", pop(t, .25), 42)
            if t > 1.8:
                x, y, _ = head("hero", 2.55); self.pointer(c, x, y, 165, YEL, t, 1.85) if t < 3.15 else None
                self.tag(c, "ここを見る", x + 70, y - 228, YEL, pop(t, 1.95), 50, INK, tail="down")
            if 2.2 < t < 3.05: x, y, _ = P((*s["ball"], .33)); self.pointer(c, x, y, 74, GRN, t, 2.2)
            if 1.95 < t: self.tag(c, "ボールは まだ転がっている", 690, 1500, GRN, pop(t, 2.3), 42)
        if n == "home":
            x, y, _ = head("parent", 3.2); self.tag(c, "保護者", head("parent", 0)[0], head("parent", 0)[1] + 62, "#8A6530", pop(t, .4), 40)
            if t > 2.6: self.bubble(c, "受ける前に、何が見えた？", 640, 500, x - 20, y - 8, pop(t, 2.7), 56, WHITE, INK, "#8A6530")
            if t > 4.85: x, y, _ = head("hero", 3.3); self.bubble(c, "後ろに、相手がいた！", 420, 668, x, y - 6, pop(t, 4.95), 52, "#E9FFF6", INK, GRN)
        self.steps(c, film.STEP[n])
        for k, a in next(l for m, _, l in film.SHOTS if m == n):
            L = LINES[k]; d = self.V[k]
            if "who" in L: continue                                          # 会話は吹き出しで出す
            cut = a + d["brk"][L.get("cut", 0)] if len(L["sub"]) > 1 else None
            nxt = [q for m, q in next(l for m, _, l in film.SHOTS if m == n) if q > a]
            end = min(a + d["d"] + (.5 if n != "home" else .15), nxt[0] if nxt else film.DUR[n])
            if not a - .05 <= t < end: continue
            i = int(cut is not None and t >= cut); k0 = cut if i else a - .05
            self.caption(c, L["sub"][i], smooth((t - k0) / .12) * .999 + .001, size=76 if n == "fail" else 60)

    def timing(self, c, t):
        """パスが出てからさわるまでの時間の帯。ボールが今どこかを示す"""
        X0, X1, Y = 150, 930, 462; a, b = film.E_PASS, film.E_RECV; u = clamp((t - a) / (b - a)); k = pop(t, .1)
        x = lambda q: X0 + (X1 - X0) * (q - a) / (b - a)
        c.save(); c.translate(W / 2, Y); c.scale(k, k); c.translate(-W / 2, -Y)
        c.drawLine(X0, Y, X1, Y, paint(WHITE, 1, 40)); c.drawLine(X0, Y, X1, Y, paint("#93A79A", 1, 26))
        g = clamp((t - 1.0) / .5)
        if g: c.drawLine(x(1.7), Y, x(1.7) + (x(4.6) - x(1.7)) * g, Y, paint(YEL, 1, 26)); self.text(c, "この間に見る", x(3.15), Y, 27, INK, g, align=.5) if g == 1 else None
        for q, s, al in ((a, "パスが出る", .3), (b, "さわる", .5)):
            c.drawCircle(x(q), Y, 22, paint(WHITE)); c.drawCircle(x(q), Y, 13, paint(INK)); self.text(c, s, x(q), Y + 56, 34, INK, 1, align=al, stroke=(WHITE, 8))
        bx = X0 + (X1 - X0) * u; c.drawCircle(bx, Y, 27, paint(INK)); c.drawCircle(bx, Y, 22, paint(WHITE)); c.drawCircle(bx, Y, 8, paint(INK)); c.restore()

    def thumb(self, png):
        """サムネイル: 主役の周りだけ明るく、後ろの相手は暗がりの中"""
        surf = skia.Surface(W, H); c = surf.getCanvas(); im = skia.Image.open(png)
        c.drawImageRect(im, skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.CubicResampler.CatmullRom()))
        cam = film.thumb()["cam"]; x, y, _ = project(cam, (-.75, -.2, 1.35))
        self.dark(c, x, y + 40, 520, 900, .66, .62)
        x, y, _ = project(cam, (1.5, 3.0, 2.5)); self.pointer(c, x, y, 196, RED, .3, 0)
        for s, y, sz, cl in (("受ける前、", 250, 150, WHITE), ("何を見た？", 455, 196, YEL)):
            self.text(c, s, W / 2 + (30 if sz == 150 else 12), y, sz, cl, align=.5, stroke=(INK, 34))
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
