"""Stage verified, pinned Android offline speech dependencies for the APK only."""
from pathlib import Path
from urllib.request import urlopen
import hashlib, sys, shutil, tarfile, zipfile

mirror = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/'
cache, build = map(Path, sys.argv[1:])
cache.mkdir(parents=True, exist_ok=True)
assets = build/'assets'/'voice'
assets.mkdir(parents=True, exist_ok=True)

def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def dependency(url, sha256):
    path = cache/url.split('/')[-1]
    if not path.is_file():
        with urlopen(url, timeout=140) as r, path.with_suffix('.part').open('wb') as w:
            shutil.copyfileobj(r, w)
        path.with_suffix('.part').replace(path)
    if digest(path) != sha256:
        raise ValueError(f'Unexpected download, check {path}')
    return path

d8 = dependency('https://dl.google.com/dl/android/maven2/com/android/tools/r8/8.10.21/r8-8.10.21.jar',
                'bbdf3f6431af895d72a5f4bed6fbdde2b43241ec98b36992c554ce4a6dd7892b')
shutil.copyfile(d8, build/'r8.jar')
runtime = dependency(mirror+'v1.12.26/sherpa-onnx-static-link-onnxruntime-1.12.26.aar',
                     'd835c20bd17823a36a60ecb7ccca0d6c98b9e3a4d3e55e9ae6a1f36657e9ccd0')
stdlib = dependency('https://repo.maven.apache.org/maven2/org/jetbrains/kotlin/kotlin-stdlib/2.1.21/kotlin-stdlib-2.1.21.jar',
                    '263bdc679e1f62012db7b091796279b6d71cf36f4797a98ff1ace05835f201c8')
model = dependency(mirror+'asr-models/icefall-asr-zipformer-streaming-wenetspeech-20230615.tar.bz2',
                   '35df87fe03604035fd685cf3a244bd7e28d4d0ee99490321e21ffdeebf4fcf9d')
with zipfile.ZipFile(runtime) as z:
    (build/'asr.jar').write_bytes(z.read('classes.jar'))
    for file in z.namelist():
        if file.startswith('jni/') and file.endswith('.so'):
            name = build/'dex'/'lib'/file.split('/')[1]/Path(file).name
            name.parent.mkdir(exist_ok=True,parents=True)
            name.write_bytes(z.read(file))
shutil.copyfile(stdlib, build/'stdlib.jar')
files = {'tokens.txt':'tokens.txt', 'README.md':'LICENSE-model.md'}
for part in ('encoder','decoder','joiner'):
    suffix = '.int8' if part == 'encoder' else ''
    files[f'{part}-epoch-12-avg-4-chunk-16-left-128{suffix}.onnx'] = part+'.onnx'
output = cache/'voice-2.2'
output.mkdir(exist_ok=True)
checks = {
    'encoder.onnx':'e56efb02f33c6b050dacace54d262ffe40487fc18b4e8139a5c5a52baa12d8a9',
    'decoder.onnx':'3e666f0938879bb931dfb8216942270f8148a24ce23e8b555915e16d5139255a',
    'joiner.onnx':'550e4f1de04cbfaa2ae003711437f5383ea48976a7ea571352bbeaf938571ae8',
    'tokens.txt':'8b294db9045d6e5f94647f4c1eec1af4da143a75053c399611444b378ff966ac',
    'LICENSE-model.md':'98b45ea81164d1e1a1dd82255207053b15cd6c69d922a1c5cf3387ce604d4b74',
}
if not all((output/f).exists() and digest(output/f) == checks[f] for f in files.values()):
    with tarfile.open(model,'r|bz2') as arc:
        for entry in arc:
            name = Path(entry.name).name
            if entry.isfile() and name in files:
                tmp=output/(files[name]+'.part')
                with arc.extractfile(entry) as src, tmp.open('wb') as dst:
                    shutil.copyfileobj(src,dst)
                tmp.replace(output/files[name])
for name in files.values():
    if digest(output/name) != checks[name]:
        raise ValueError('Unexpected model file ' + name)
    shutil.copyfile(output/name, assets/name)
for name in ('VOICE-NOTICE.txt','Apache-2.0.txt','ONNX-MIT.txt'):
    shutil.copyfile(Path('android')/name,assets/name)
