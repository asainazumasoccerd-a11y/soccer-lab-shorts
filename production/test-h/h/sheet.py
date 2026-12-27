import sys,os,glob,json;S=__import__('os').environ.get('TESTH_WORK','/tmp/test-h/')
o=sys.argv[1];a=[]
for s in sys.argv[2:]:a+=[f'{s}:{int(f[-8:-4])}' for f in sorted(glob.glob(os.environ['XD']+s+'_*.exr'))]
os.execv(S+'venv/bin/python',[S+'venv/bin/python',S+'h/post.py','png',o]+a)
