"""サッカーラボ ルール解説：オフサイドは、いつの位置を見る？（v001・ショート）
内容は試作 pilot_offside.py（原稿 scripts/2026-12-01_series-pilot.md）のまま。2026-12-02 マスター指示で、
見た目（上部の帯・進行バー・パート見出し・短い字幕・まとめカード）と説明欄を今の投稿フォーマットに合わせた。
使い方：VOICE_DIR=voice python movie_offside.py 出力名 [--preview|--length]
"""
import sys
import pilot_offside as po
from pilot import *
from movie_defend import stamp

SECTIONS = ["見るタイミング", "オフサイドの例", "ならない例", "反則になるとき", "まとめ"]
TITLE = "オフサイドは{いつの位置}を見る？"
MGRN = (0.12, 0.62, 0.32)


def boxed(f, num=None, name=None):
    """試作の作図を上部の帯（〜300px）と字幕（1560付近）を避けて縮めて描く"""
    def g(ctx, lt, sh):
        grass(ctx, 140)
        ctx.save()
        ctx.translate(540, 0); ctx.scale(0.86, 0.86); ctx.translate(-540, 0)
        ctx.translate(0, 470 - 310 * 1.0)
        f(ctx, lt, sh)
        ctx.restore()
        if num:
            title_card(ctx, lt, num, name, dur=0.8, col=MGRN)
    g.__name__ = f.__name__
    return g


def no_grass(f):
    def g(ctx, lt, sh):
        _gr = po.grass
        po.grass = lambda *a, **k: None
        try:
            f(ctx, lt, sh)
        finally:
            po.grass = _gr
    return g


def res1(ctx, lt, sh):
    po.shot_ex1_result(ctx, lt, sh)


def res2(ctx, lt, sh):
    po.shot_ex2_result(ctx, lt, sh)


def shot_summary(ctx, lt, sh):
    grass(ctx, 140)
    ctx.save(); ctx.translate(540, 0); ctx.scale(0.86, 0.86); ctx.translate(-540, 160)
    no_grass(po.shot_ex2_level)(ctx, 2.0, sh)
    ctx.restore()
    ctx.rectangle(0, 0, W, H); ctx.set_source_rgba(0.02, 0.03, 0.05, 0.62); ctx.fill()
    cards = [(sh.L(1), "見るとき", "味方がパスを\n{蹴った瞬間}の位置", YEL),
             (sh.L(2), "反則になるのは", "パスに触れる・\n{相手のプレーを妨げる}とき", (0.55, 0.8, 1.0))]
    for i, (t0, head, body, col) in enumerate(cards):
        if lt < t0:
            continue
        a = clamp((lt - t0) / 0.3)
        y = 440 + i * 360 + (1 - a) * 40
        panel(ctx, 60, y, 960, 300, 0.92 * a, 34, border=col)
        pill(ctx, head, 540, y, 36, shade(col, 0.8), INK, alpha=a)
        text(ctx, body, 540, y + 165, 54, WHT, True, None, alpha=a, maxw=880)
    title_card(ctx, lt, "05", "まとめ", dur=0.6, col=MGRN)


def shots():
    G = lambda f, n=None, nm=None: boxed(no_grass(f), n, nm)
    S_ = []
    S_.append(Shot("見るタイミング", [
        ("味方がパスを蹴った瞬間、受ける選手はどこにいたでしょう。", "パスを{蹴った瞬間}、どこにいた？", 0.5, po.TK + 1.2),
    ], G(po.shot_ex1_intro, "01", "見るタイミング"), lead=1.0))
    S_.append(Shot("見るタイミング", [
        ("オフサイドを見るときは、まずここで場面を止めます。", "まず{ここで止める}", 0.5),
    ], G(po.shot_ex1_stop), lead=0.3))
    S_.append(Shot("オフサイドの例", [
        ("この青い選手は相手の陣地にいて、ボールよりも、ゴールから数えて二人目の相手よりも、ゴールラインに近い位置にいます。", "ボールよりも、{二人目の相手}よりも前", 0.8, 7.0),
    ], G(po.shot_ex1_explain, "02", "オフサイドの例"), lead=0.9))
    S_.append(Shot("オフサイドの例", [
        ("この位置から味方のパスに触れたので、オフサイドです。", "パスに触れたので{オフサイド}", 0.8, 3.4),
    ], G(res1), lead=0.3, sfx=[(0.4 + po.TR, "whistle")]))
    S_.append(Shot("ならない例", [
        ("次は、青い選手が少し遅く走り出す場面です。", "少し{遅く}走り出す", 0.4, po.TK + 1.0),
    ], G(po.shot_ex2_intro, "03", "ならない例"), lead=0.9))
    S_.append(Shot("ならない例", [
        ("パスを蹴った瞬間は、二人目の相手と横並び。", "蹴った瞬間は{横並び}", 0.8),
    ], G(po.shot_ex2_level), lead=0.3))
    S_.append(Shot("ならない例", [
        ("そこから追い越して、さっきと同じ場所で受けても、オフサイドにはなりません。", "同じ場所で受けても{オフサイドではない}", 0.8, 4.2),
    ], G(res2), lead=0.3, sfx=[(0.4 + po.TR, "ding")]))
    S_.append(Shot("反則になるとき", [
        ("覚えておきたいのは、前に立っているだけでは反則にならないこと。", "立っているだけでは{反則にならない}", 0.6, 3.6),
    ], G(po.shot_stand, "04", "反則になるとき"), lead=0.9))
    S_.append(Shot("反則になるとき", [
        ("パスに触れたり、相手がボールをプレーするのを妨げたりしたときに、反則になります。", "触れる・妨げるときに{反則}", 0.8, 4.6),
    ], G(po.shot_involve), lead=0.3))
    S_.append(Shot("まとめ", [
        ("まとめです。", ""),
        ("見るのは、味方がパスを蹴った瞬間の位置。", "", 0.5),
        ("反則になるのは、パスに触れたり、相手のプレーを妨げたりしたときです。", "", 0.4, 4.2),
    ], shot_summary, lead=0.7, tail=1.0))
    return S_


if __name__ == "__main__":
    out = sys.argv[1]
    mv = Movie(TITLE, SECTIONS, shots(), out)
    mv.build()
    for i, s in enumerate(mv.shots):
        if i == 0 or s.sec != mv.shots[i - 1].sec:
            s.sfx = list(s.sfx) + [(0.0, "whoosh")]
    if "--length" in sys.argv:
        print(round(mv.total, 2)); sys.exit()
    if "--preview" in sys.argv:
        ts = []
        for s in mv.shots:
            ts += [s.start + s.T * k for k in (0.25, 0.6, 0.92)]
        print(mv.render(preview=ts))
    else:
        print(mv.render(), round(mv.total, 1))
