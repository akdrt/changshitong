"""Fetch data only. Use a separate local folder, verify each input before use."""
from pathlib import Path
import os,hashlib,urllib.request
from prepare import src
raw='https://raw.githubusercontent.com/'
archive='https://codeload.github.com/'
records='streamer-AP/Multimeter_ocr/1d7988045a4d199ff64a2cc74cfad2bf6bc6c1fe/data/input/record_'
urls={
 'A.avi':raw+records+'A.avi',
 'B.avi':raw+records+'B.avi',
 'C.avi':raw+records+'C.avi',
 'meter.mp4':raw+'prenone/MultimeterReader/1a619cc1e2dc0b41413649b45afa5a3002889c71/tests/video1/coincell_led.mp4',
 'renjithsasidharan--seven-segment-ocr.zip':archive+'renjithsasidharan/seven-segment-ocr/zip/1e8a42e4f8bed8934220c312c9b682c77ba01d9b',
 'Fzkuji--Labeled_ORAND-CAR-A.zip':archive+'Fzkuji/Labeled_ORAND-CAR-A/zip/ffb6268437de5d18d94bc111f83458ff43a267ef',
 'optdigits.gz':raw+'scikit-learn/scikit-learn/1.6.1/sklearn/datasets/data/digits.csv.gz',
}
for suffix in ('images-idx3-ubyte','labels-idx1-ubyte'):
 f='t10k-'+suffix+'.gz'
 urls[f]='https://storage.googleapis.com/cvdf-datasets/mnist/'+f
checksums={
 'B.avi':'90a84b5d5195c941bb4b6b0e76874cc195b8dd3f0ee1df5e366d61d108e09e64',
 'C.avi':'b20c92a9f93e29c6a98a142c3d29a33ea97aaa89bc74aa761bac01f0c3985ff2',
 'A.avi':'0419940b764ceafedf08332a24499bb2f0aaf8f77201d94073db91cac301656f',
 'meter.mp4':'e79f431b2d218d7f3e8f5dd22f783156599af5ffa1f992b021bad300808ca456',
 'Fzkuji--Labeled_ORAND-CAR-A.zip':'009c7029c9a44f4f9204c5b9d691ec028c2913d1cd12385f3e37aa468e308823',
 'renjithsasidharan--seven-segment-ocr.zip':'e2b1ca311583940f8efa7c4c1a1e41af317c16611f8ec33381d6a4aa066d3e72',
 'optdigits.gz':'09f66e6debdee2cd2b5ae59e0d6abbb73fc2b0e0185d2e1957e9ebb51e23aa22',
 't10k-images-idx3-ubyte.gz':'8d422c7b0a1c1c79245a5bcf07fe86e33eeafee792b84584aec276f5a2dbc4e6',
 't10k-labels-idx1-ubyte.gz':'f7ae60f92e00ec6debd23a6088c31dbd2371eca3ffa0defaefb259924204aec6',
}
if __name__=='__main__':
 for name,url in urls.items():
  folder=Path(os.getenv('MNIST','../scratch/mnist')) if name.startswith('t10k-') else src
  folder.mkdir(exist_ok=True,parents=True)
  path=folder/name
  if not path.exists():
   with urllib.request.urlopen(url,timeout=120) as f:
    data=f.read(300_000_000)
   assert hashlib.sha256(data).hexdigest()==checksums[name],name
   path.write_bytes(data)
  assert hashlib.sha256(path.read_bytes()).hexdigest()==checksums[name],name
  print('Verified',name)
