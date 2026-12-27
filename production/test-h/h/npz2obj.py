# MakeHuman 1.1.1 の圧縮メッシュ(npz)を obj に戻す
import numpy as np,glob,os,shutil,sys
src,dst=sys.argv[1:3]
for d in('clothes','eyes','eyebrows','eyelashes','teeth','hair'):
    for f in glob.glob(f'{src}/{d}/*/*.npz'):
        o=f'{dst}/{d}/'+f.split('/')[-2];os.makedirs(o,exist_ok=True)
        z=np.load(f,allow_pickle=True)
        for g in glob.glob(os.path.dirname(f)+'/*'):
            if not g.endswith('.npz') and os.path.isfile(g):shutil.copy(g,o)
        with open(o+'/'+os.path.basename(f)[:-4]+'.obj','w') as w:
            for v in z['coord']:w.write('v %f %f %f\n'%tuple(v))
            for v in z['texco']:w.write('vt %f %f\n'%tuple(v))
            for a,b in zip(z['fvert'],z['fuvs'] if 'fuvs' in z.files else z['fvert']):
                n=3 if a[3]==a[0] else 4;w.write('f '+' '.join(f'{a[i]+1}/{b[i]+1}' for i in range(n))+'\n')
for d in('skins','eyes/materials'):shutil.copytree(f'{src}/{d}',f'{dst}/{d}',dirs_exist_ok=True)
