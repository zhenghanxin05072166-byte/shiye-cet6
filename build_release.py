from __future__ import annotations
import base64
import gzip
import json
import math
import re
import subprocess
from array import array
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT

def waveforms(pairs):
    out = {}
    for name, path in pairs:
        raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", str(DIST/path), "-ac", "1", "-ar", "2000", "-f", "s16le", "-"])
        samples = array("h"); samples.frombytes(raw)
        bars = []
        for i in range(150):
            part = samples[i*len(samples)//150:(i+1)*len(samples)//150]
            bars.append(math.sqrt(sum(s*s for s in part) / max(1,len(part))))
        peak = max(bars) or 1
        out[name] = [round((x/peak)**0.8, 3) for x in bars]
    (DIST/"waves.js").write_text("window.CET_WAVES = "+json.dumps(out,separators=(",",":"))+";\n",encoding="utf-8")

def standalone(pairs):
    audio = {}
    for _, path in pairs:
        audio[path]="data:audio/mpeg;base64,"+base64.b64encode((DIST/path).read_bytes()).decode("ascii")
    def script(tag):
        path=tag[1]; js=(DIST/path).read_text(encoding="utf-8-sig")
        if path=="pdf-import.js":
            pkg={k:base64.b64encode((DIST/v).read_bytes()).decode("ascii") for k,v in [("main","pdf.min.mjs"),("worker","pdf.worker.min.mjs")]}
            license_text=(DIST/"PDFJS-LICENSE.txt").read_text(encoding="utf-8")
            js="/* PDF.js · Mozilla Foundation. "+license_text.replace("*/","* /")+" */\nwindow.CET_PDF_EMBED="+json.dumps(pkg,separators=(",",":"))+";\n"+js
        if path=="content.js":
            for key, value in audio.items(): js=js.replace(key,value)
        return "<script>\n"+re.sub(r"</script",r"<\\/script",js,flags=re.I)+"\n</script>"
    html=(DIST/"index.html").read_text(encoding="utf-8")
    html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:"<style>\n"+(DIST/m[1]).read_text(encoding="utf-8")+"\n</style>",html)
    html=re.sub(r'<script src="([^"]+)"></script>',script,html)
    return html

if __name__=="__main__":
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument("--waves",action="store_true")
    parser.add_argument("--out",type=Path)
    args=parser.parse_args()
    tracks=[(f.stem, f.name) for f in sorted(DIST.glob("listen-*.mp3"))]
    if args.waves: waveforms(tracks)
    if not args.waves and args.out:
        args.out.mkdir(parents=True,exist_ok=True)
        text=standalone(tracks)
        (args.out/"CET6-Studio.html").write_text(text,encoding="utf-8")
        (args.out/"study-page.gz").write_bytes(gzip.compress(text.encode("utf-8"),compresslevel=8,mtime=0))
