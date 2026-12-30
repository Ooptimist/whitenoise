"""Reproducible x64 ANGLE and QuickJS-NG inputs for the Windows native renderer."""
import hashlib
import pathlib
import tarfile
import urllib.request
import zipfile

root = pathlib.Path(__file__).resolve().parents[1]
cache = root / 'tools/out/gles'
cache.mkdir(parents=True, exist_ok=True)
runtime = root / 'dist/native'
runtime.mkdir(parents=True, exist_ok=True)


def get(name, url, sha):
    file = cache / name
    if file.exists() and hashlib.sha256(file.read_bytes()).hexdigest() == sha.lower():
        return file
    with urllib.request.urlopen(url, timeout=90) as response:
        payload = response.read()
    if hashlib.sha256(payload).hexdigest() != sha.lower():
        raise ValueError('Dependency digest mismatch: ' + name)
    file.parent.mkdir(exist_ok=True, parents=True)
    file.write_bytes(payload)
    return file


def write(file, data):
    if not file.is_file() or file.read_bytes() != data:
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)


angle = 'avalonia.angle.windows.natives'
version = '2.1.27548.20260419'
with zipfile.ZipFile(get('angle.zip',
        f'https://api.nuget.org/v3-flatcontainer/{angle}/{version}/{angle}.{version}.nupkg',
        '76D67901097E9173D155EFC4C2B7D2C8E3122F2C2E0415028EB0C88478A386F9')) as z:
    write(runtime / 'av_libglesv2.dll', z.read('runtimes/win-x64/native/av_libglesv2.dll'))
    write(runtime / 'ANGLE-LICENSE.txt', z.read('LICENSE'))

with tarfile.open(get('js.tgz',
        'https://static.crates.io/crates/rquickjs-sys/rquickjs-sys-0.15.0.crate',
        'A0204D8D85764C3E52C58764A91CFCD962D4F3EEB7CBA6F37F570E86D4C3A940')) as t:
    for item in t:
        path = pathlib.PurePosixPath(item.name)
        if item.isfile() and path.parent.name == 'quickjs' and (path.suffix in {'.c','.h'} or path.name == 'LICENSE'):
            write(cache / 'js' / path.name, t.extractfile(item).read())
write(runtime / 'QuickJS-LICENSE.txt', (cache / 'js/LICENSE').read_bytes())

for name, checksum in {
    'GLES3/gl3.h': 'A0E4880142BD059BD4D7446F257920B5020B8BBB0A86EB0149CBD1EA2FCF8CB0',
    'GLES3/gl3platform.h': 'A9E060DAE5A2B11C5A889B679692B7089A10A7E03EBFBB6CF28217F6E322FB08',
    'EGL/egl.h': 'A7C24C828BF2E1A4DFE6511B4F4812B948A285EB54787074015896976D4DA076',
    'EGL/eglplatform.h': '25B5391655EFFCF363A38FA00C3154F356A3EAB3D35DC067847875513CF1E441',
    'KHR/khrplatform.h': '7B1E01AAA7AD8F6FC34B5C7BDF79EBF5189BB09E2C4D2E79FC5D350623D11E83',
}.items():
    repo = 'OpenGL' if name.startswith('GLES') else 'EGL'
    get(name, f'https://raw.githubusercontent.com/KhronosGroup/{repo}-Registry/main/api/{name}', checksum)

# Enumerate constants from Khronos' ES3 header at build time.
import re
defines = dict(re.findall(r'^#define GL_(\w+)\s+(0x[\da-fA-F]+|\d+)\b',
                          (cache / 'GLES3/gl3.h').read_text(), re.M))
constants = {name: int(val, 0) for name,val in defines.items()}
import json
write(cache/'constants.js', ('Object.assign(gpu,'+json.dumps(constants)+');\n').encode())

fest = (root / 'src/55c_festivals.js').read_text('utf8')
write(cache/'festival.js', re.search(r'const sceneFestivalColors = \{[^}]*\};', fest).group().encode())
