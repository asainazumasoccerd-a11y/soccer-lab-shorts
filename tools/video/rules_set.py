import json
import subprocess
import sys
from pathlib import Path
import eng
from eng import ACC, BLU, GRN, INK, RED, WHT, YEL, Movie, Shot, cairo, clamp, eio, lerp, math, pill, text
from pilot import ball2, grass

def line(c,a,b,col=WHT,width=6,dash=()):
    c.save(); c.set_dash(dash); c.set_source_rgb(*col); c.set_line_width(width)
    c.move_to(*a); c.line_to(*b); c.stroke(); c.restore()

def box(c,x,y,w,h,col=WHT,fill=False):
    c.rectangle(x,y,w,h)
    if fill:
        c.set_source_rgba(*col,.32); c.fill_preserve()
    c.set_source_rgb(*col); c.set_line_width(6); c.stroke()

def player(c,x,y,team,num):
    c.arc(x,y,37,0,math.tau); c.set_source_rgb(*team); c.fill_preserve()
    c.set_line_width(5); c.set_source_rgb(*INK); c.stroke()
    text(c,str(num),x,y,35,WHT,True,INK)

def goal(c,highlight=None):
    box(c,70,530,940,820)
    box(c,467,482,146,48)
    box(c,205,530,670,320,ACC if highlight=='big' else WHT,highlight=='big')
    box(c,360,530,360,117,ACC if highlight=='small' else WHT,highlight=='small')
    c.arc(540,1350,130,math.pi,math.tau);c.set_source_rgb(*WHT);c.set_line_width(5);c.stroke()

def label(c,s,x=540,y=390):
    pill(c,s,x,y,37,(.09,.22,.16))

def scene(c,name,i,t,dur):
    grass(c,150)
    k=eio(clamp((t-.5)/2.4))
    if name=='offside':
        goal(c); player(c,540,590,BLU,1);player(c,430,900,BLU,4);player(c,290,1190,YEL,8)
        start=(720,820 if i>=3 else 900); end=(720,706)
        moving=i in (0,2,4); v=k if moving else 0
        line(c,(76,863),(1004,863),ACC,5,(20,11))
        r=lerp(start,end,v); player(c,*r,YEL,9)
        b=lerp((326,1168),(r[0]-30,r[1]+28),v);ball2(c,*b,22)
        label(c,['パスの行方に注目','停止｜パスを蹴る瞬間','横並びからスタート','停止｜一歩早い例','９番がパスに触れる'][i])
        if i in (0,2,4) and k>.98:label(c,['オフサイドかな？','','プレー続行','','オフサイド'][i],540,1100)
    elif name=='backpass':
        goal(c); keeper=(590,740); defender=(340,1000); nxt=(820,1030); shot=(820,1240)
        for p,team,num in [(keeper,BLU,1),(defender,BLU,4),(nxt,BLU,3),(shot,YEL,9)]:player(c,*p,team,num)
        a,b=(369,976),(566,766)
        if i==1:a,b=b,(790,1002)
        if i>=3:
            line(c,shot,(350,1000),ACC,5,(12,12))
            coords=lerp((795,1215),a,min(k*2,1)) if k<.5 else lerp(a,b,(k-.5)*2)
        else: coords=lerp(a,b,k)
        ball2(c,*coords,22)
        label(c,['味方がＧＫをねらってパス','ＧＫが足でパス','同じボールを手で拾うと…','相手のシュートが偶然当たる','偶然当たったボール'][i])
        if k>.98:label(c,['手で取れる？','プレー続行','相手の間接ＦＫ','手で取れる？','この例はキャッチＯＫ'][i],540,1140)
    elif name=='pitch':
        goal(c,'big' if i in (1,4) else 'small' if i==2 else None)
        label(c,['どちらの四角まで？','ペナルティーエリア','ゴールエリア','フィールドの境界線','相手のシュート'][i])
        if i in (0,1,4):
            player(c,610,754,BLU,1);ball2(c,*lerp((830,1060),(639,779),k),22)
        elif i==2:
            ball2(c,415,615,21);text(c,'ここからゴールキック',550,950,45)
        else:
            line(c,(72,530),(1008,530),ACC,12);text(c,'ゴールライン',770,475,37,ACC,True)
            line(c,(70,533),(70,1348),GRN,12);text(c,'タッチライン',238,1120,37,GRN,True)
    elif name=='substitution':
        box(c,74,600,932,505);line(c,(540,600),(540,1105))
        c.arc(540,850,82,0,math.tau);c.set_source_rgb(*WHT);c.stroke()
        line(c,(499,1105),(581,1105),ACC,15)
        for x in (499,581):line(c,(x,1085),(x,1129),ACC,6)
        text(c,'ベンチ側',286,1250,35,WHT,True)
        if i==1:
            label(c,'３ｍ ＋ ３ｍ',540,1364)
        if i<4:
            a=lerp((510,972),(510,1200),min(1,k*2)) if i in (2,3) else (510,972)
            b=lerp((571,1250),(571,970),max(0,k*2-1)) if i in (2,3) else (571,1250)
            player(c,*a,YEL,7);player(c,*b,YEL,8)
        else:
            player(c,143,850,BLU,1);ball2(c,930,1155,19)
        label(c,['８人制｜フィールド選手の交代','黄色の区間が交代ゾーン','７番が出て、８番が入る','プレー中でも交代できる','ＧＫは主審の承認を受ける'][i])
    else:
        line(c,(616,500),(616,1370),WHT,34)
        text(c,'ピッチ内',310,596,46,WHT,True);text(c,'外',826,596,46,WHT,True)
        if i==3:
            player(c,400,878,YEL,7);player(c,798,990,BLU,3)
            x=lerp(448,685,k);ball2(c,x,926,40)
        else:
            a,b=(520,675) if i in (0,1) else (675,754)
            ball2(c,lerp(a,b,k),936,56)
        label(c,['真上から判定','ボールのふちに注目','全部が線の外へ','タッチラインを越えた場所','空中でも同じ判定'][i])
        if i in (1,2) and k>.98:label(c,'まだイン' if i==1 else 'アウト',540,1215)

def render(name,title,lines,out,voice):
    if not eng._has_font(eng.FK, eng.FK_W):
        eng.FK, eng.FK_W = eng.FB, cairo.FONT_WEIGHT_BOLD
    eng.VOICE_DIR=str(voice); eng._vfiles=None
    sections=['場面','判定','確認']; order=[0,1,1,2,2]
    shots=[Shot(sections[order[i]],[row],lambda c,t,s,i=i:scene(c,name,i,t,s.T),lead=.16,tail=.20,sfx=[(.1,'pop')]) for i,row in enumerate(lines)]
    movie=Movie(title,sections,shots,str(out));movie.build()
    surf=cairo.ImageSurface(cairo.FORMAT_ARGB32,720,1280)
    ctx=cairo.Context(surf);ctx.scale(2/3,2/3)
    cmd=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgra','-s','720x1280','-r','15','-i','-','-i',movie.wav,'-vf','scale=1080:1920:flags=bicubic,fps=30','-filter_threads','2','-threads','3','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',str(out)+'.mp4']
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for f in range(math.ceil(movie.total*15)):
            movie.frame(ctx,f/15);surf.flush();proc.stdin.write(surf.get_data())
        proc.stdin.close()
        if proc.wait():raise RuntimeError('ffmpeg')
    Path(movie.wav).unlink()
if __name__=='__main__':
    data=json.loads(Path(sys.argv[1]).read_text())
    for name,title,lines in data:
        render(name,title,lines,Path(sys.argv[3])/name,Path(sys.argv[2])/name)
        print(name,flush=True)
