# 场试通 2.6 拍照读数复测

2.5 和 2.6 使用相同的 2167 个互不重复的图片文件，2.4 仅对比 667 个公开样本。用断网 Chromium 加载各版 HTML，图片直接送入离线识别函数。按整串核对符号、小数位、前导零、末尾零和次序，不剔除未读出的样本。连续视频帧有高度相关性，不能按独立设备计数。尚未验证安卓真机拍摄、现场光照及真实电气试验手抄表。

## 公开数据

|样本|张数|2.5 正确|2.6 正确|2.6 错误候选|2.6 无候选|
|---|---:|---:|---:|---:|---:|
|万用表 A|58|0|0|0|58|
|万用表 B|14|0|0|0|14|
|万用表 C|23|0|0|0|23|
|万用表 D|92|6|88|0|4|
|低清七段屏|319|0|0|2|317|
|手写票据数字串|128|3|3|2|123|

- [万用表 A/B/C](https://github.com/streamer-AP/Multimeter_ocr/tree/1d7988045a4d199ff64a2cc74cfad2bf6bc6c1fe/data/input) 每秒取一帧，[万用表 D](https://github.com/prenone/MultimeterReader/blob/1a619cc1e2dc0b41413649b45afa5a3002889c71/tests/video1/coincell_led.mp4) 每五秒一帧。共 226 帧，事先排除 6 帧不稳定画面，33 帧空屏或 OL 单独检查，2.6 均无数字返回。187 帧数字中 2.6 读对 88 帧，其余 99 帧没有结果。D 用于排查 2.75 被读为 275 的问题，调整后原图复测，不能作为独立泛化测试。
- 视频采用人工转录，未做独立双人标注。放大复查 D015、D016 后将初标 2.77 更正为 2.71，末位上横段未亮。使用相同的原始识别结果重新评分，D 组 2.5 由 5 调整为 6，2.6 由 86 调整为 88。
- [七段屏](https://github.com/renjithsasidharan/seven-segment-ocr/tree/1e8a42e4f8bed8934220c312c9b682c77ba01d9b/data/ocr_training_data) 用全部 gt.txt 原标签。[ORAND-CAR-A](https://github.com/Fzkuji/Labeled_ORAND-CAR-A/tree/ffb6268437de5d18d94bc111f83458ff43a267ef/ORAND-CAR-2014-coco) 用验证集，按标注框中心横坐标排序还原手写数字串。票据笔迹与电气原始记录有差异。

## 模拟数据和写入检查

- 400 行由 [UCI 手写数字](https://archive.ics.uci.edu/dataset/80/optical+recognition+of+handwritten+digits) 字形重组。单格、三格、六格各 100 张，整行正确 42、11、0 张，错误候选 13、3、1 张。另有中间缺测 100 张，识别器给出 12 个不完整候选。手动指定三格之后，100 张都未进入核对区。漏读与多读恰好相抵时仍可能发生错位。
- 另生成 1100 张模拟图，涵盖 11 种场景，包括印刷、倾斜、暗光、反光、七段屏和 MNIST 手写字形组合。每组 100 张。2.6 暗光组从 97 张正确降到 96 张，新增 1 张误读。模拟液晶 99 张正确，反光仅 58 张。
- guard.py 将每张图片的 2.6 识别原文在真实弹窗内回放，按已知格数设定，检查确认前记录未更改。此阶段用固定图片承载已保存的识别结果。modes.py 另测实际选图、识别、手工录入、跳过 B 相、拒绝覆盖、切换模式与 320 至 420 像素宽布局。无自动写入。识别出的单个数也可能错误，请人工核对，关键数值建议复输。

## 复现

从项目根目录执行。需 Python、Playwright、Chromium、FFmpeg、Pillow、NumPy、openpyxl、Liberation 和 DejaVu 字体。将各版构建的 FieldTest-2.4.html、FieldTest-2.5.html 和 FieldTest-2.6.html 置于 dist 中。单独终端运行 `python -m http.server 8296 --bind 127.0.0.1 --directory dist`。下载脚本会访问公开数据源并校验 SHA-256。请遵守原始数据集的使用条件。

```bash
python tests/expanded/fetch.py
python tests/expanded/prepare.py
python tests/expanded/video.py
python tests/expanded/scenes.py
python tests/expanded/run.py 2.4 frames meter hand
for v in 2.5 2.6; do
  python tests/expanded/run.py "$v" frames meter hand sheets generated
done
python tests/expanded/guard.py
python tests/expanded/modes.py
python tests/expanded/score.py
```

默认外部数据目录为 ../scratch/fieldweb 和 ../scratch/mnist。输出在 dist/expanded，含逐图 Excel 与模拟图压缩包。run.py 按版本与样本编号续跑。改动同版本识别代码后请使用新的输出目录重新生成样本并测试，以免沿用旧结果。
