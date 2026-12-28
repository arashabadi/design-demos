# Pack page.html, the styles, the scripts, the fonts and the icon into one file: 1-apadana.html. Needs esbuild (Quarto ships one).
import base64, os, pathlib, platform, re, shutil, subprocess
d = pathlib.Path(__file__).parent
arch = 'aarch64' if platform.machine() == 'arm64' else 'x86_64'
tool = os.environ.get('ESBUILD') or shutil.which('esbuild') or f'/Applications/quarto/bin/tools/{arch}/esbuild'
uri = lambda f, kind: f'data:{kind};base64,' + base64.b64encode((d / f).read_bytes()).decode()
small = lambda text, kind: subprocess.run([tool, '--minify', '--charset=utf8', f'--loader={kind}'], input=text, capture_output=True, text=True, check=True).stdout
def css(m):
    return '<style>' + small(re.sub(r'url\(([\w-]+\.woff2)\)', lambda u: 'url(' + uri(u[1], 'font/woff2') + ')', (d / m[1]).read_text()), 'css') + '</style>'
page = (d / 'page.html').read_text()
page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, page)
page = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>' + small((d / m[1]).read_text(), 'js').replace('</script', '<\\/script') + '</script>', page)
page = page.replace('href="favicon.svg"', 'href="' + uri('favicon.svg', 'image/svg+xml') + '"')
(d / '1-apadana.html').write_text(page)
