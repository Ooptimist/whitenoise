"""Execute the production cache macro in an isolated NSIS harness, without installing the app."""
import hashlib
import os
import pathlib
import subprocess
import tempfile
import uuid

ROOT = pathlib.Path(__file__).resolve().parents[1]


def main():
    bundle = 'com.ooptimist.whitenoise.cache-test-' + uuid.uuid4().hex
    cache = pathlib.Path(os.environ['LOCALAPPDATA']) / bundle / 'updater/installers'
    macro = ROOT / 'src-tauri/windows/updater-cache.nsh'
    compiler = pathlib.Path(os.environ['LOCALAPPDATA']) / 'tauri/NSIS/makensis.exe'
    cache.mkdir(parents=True)
    old, preserved, current = (cache / name for name in ['0.2.9.exe', 'keep.txt', '0.3.0.exe'])
    old.write_bytes(b'old installer')
    preserved.write_text('unrelated data', encoding='utf-8')
    try:
        with tempfile.TemporaryDirectory(prefix='whitenoise-nsis-test-') as folder:
            folder = pathlib.Path(folder)
            installer = folder / 'cache-test.exe'
            script = folder / 'cache-test.nsi'
            script.write_text(f'''Unicode true
!include "LogicLib.nsh"
!define BUNDLEID "{bundle}"
!define VERSION "0.3.0"
!include "{macro}"
Name "Isolated installer cache test"
OutFile "{installer}"
RequestExecutionLevel user
SilentInstall silent
Section
  !insertmacro CacheCurrentInstaller
SectionEnd
''', encoding='utf-8')
            subprocess.run([str(compiler), '/INPUTCHARSET', 'UTF8', '/V1', str(script)], check=True)
            subprocess.run([str(installer), '/S'], check=True, creationflags=subprocess.CREATE_NO_WINDOW)
            digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
            assert current.is_file() and digest(current) == digest(installer)
            assert not old.exists()
            assert preserved.read_text(encoding='utf-8') == 'unrelated data'
            print('NSIS cache passed: exact installer retained; older installer removed; unrelated data preserved')
    finally:
        # Delete only the known files in this newly created, unique test namespace.
        for path in [old, preserved, current]:
            path.unlink(missing_ok=True)
        cache.rmdir(); cache.parent.rmdir(); cache.parent.parent.rmdir()


if __name__ == '__main__':
    main()
