import sys, os, subprocess, re
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import pool
codes = sys.argv[1].split(',') if len(sys.argv) > 1 else list(pool.NAME)
body = "\n".join(r"\worldflag[width=4cm,framewidth=0pt,emblem]{%s}\newpage" % c for c in codes)
# standalone: each tikzpicture becomes its own page with a tight box
doc = r"""\documentclass[tikz,border=0pt]{standalone}
\usepackage{worldflags}
\begin{document}
%s
\end{document}""" % "\n".join(r"\worldflag[width=4cm,framewidth=0pt,emblem]{%s}" % c for c in codes)
open('all.tex', 'w').write(doc)
r = subprocess.run(['pdflatex', '-interaction=nonstopmode', 'all.tex'], capture_output=True, text=True)
if r.returncode: print(r.stdout[-3000:]); sys.exit(1)
for i, c in enumerate(codes):
    subprocess.run(['pdftocairo', '-png', '-singlefile', '-f', str(i+1), '-l', str(i+1), '-scale-to-x', '-1', '-scale-to-y', '240', 'all.pdf', f'../png/{c}'], check=True)
print('ok', len(codes))
