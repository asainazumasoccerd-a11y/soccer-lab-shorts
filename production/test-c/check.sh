#!/bin/bash
# 書き出したmp4の検査: check.sh 動画  （尺・解像度・音量・無音・黒コマ・点滅）
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,sample_rate -of csv=p=0 "$1"
ffmpeg -hide_banner -nostats -i "$1" -vn -af ebur128=peak=true,silencedetect=n=-45dB:d=0.4 -f null - 2>&1 | grep -E 'silence_|^ +I:|Peak:' &
ffmpeg -v error -i "$1" -an -vf scale=27:48,format=gray -f rawvideo - | python3 -c "
import sys,numpy as np
a=np.frombuffer(sys.stdin.buffer.read(),'u1').reshape(-1,48*27).astype(float);m=a.mean(1);print('黒いコマ',(m<4).nonzero()[0].tolist())
d=np.diff(m);b=np.abs(d)>20;f=b.nonzero()[0];print('急な明暗変化のコマ',[(int(i+1),round(float(d[i]))) for i in f]);print('1秒間の最大回数',max(int(b[i:i+30].sum()) for i in range(len(b))))"
wait
