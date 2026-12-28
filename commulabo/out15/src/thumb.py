"""サムネイル：完成した動画の1コマをそのまま書き出す（描き起こしなし）。 python thumb.py 動画.mp4 出力.png [コマ番号]"""
import sys,subprocess
v,o=sys.argv[1:3]; n=int(sys.argv[3]) if len(sys.argv)>3 else 48
subprocess.run(['ffmpeg','-y','-v','error','-i',v,'-vf',f'select=eq(n\\,{n})','-frames:v','1','-update','1',o],check=True)
