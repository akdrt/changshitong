# 离线语音探索性测试

在 Linux 运行 sherpa-onnx 1.12.26，使用与 APK 一致的 WenetSpeech Zipformer2 权重、单线程 CPU、modified_beam_search 和数字热词权重 1.5，尾部补 0.6 秒静音。未使用真实人员、场站或安卓麦克风录音。结果仅描述这组测试样本。

取 [sherpa-onnx TTS 模型](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) 中的中文 Piper medium 模型 chaowen、huayan、xiao_ya，速度为 0.92。每种音色分别合成 20 条数字及 20 条带“测量结果是……，结束”的数字。重采样至 16 kHz 单声道，前补 0.2 秒静音，量化至 16 位。每段分别在无附加噪声、叠加信噪比 10 dB 的高斯白噪声下解码。噪声随机种子为 123。合成音色自身的发音缺陷也会影响结果。测试没有模拟现场风噪、混响、方言或多人说话。

verify.jsonl 和 context.jsonl 每行依次记录音色、期望数字、数字读法、无附加噪声的转写、加噪转写。运行 `node tests/speech/results.js` 可使用应用中的解析函数重新统计。整条读数逐字匹配，包括符号、零和小数点。未解析为数字也计入失败。探索过程中尝试了多种模型和说法，不能从单组结果推断生产环境的性能。
