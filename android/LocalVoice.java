package cn.changshitong.fieldbook;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import com.k2fsa.sherpa.onnx.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** One foreground, explicitly requested utterance. No audio files or network fallback. */
final class LocalVoice {
    interface Listener { void finish(String id, String text, String error); }
    private static final int MIC = 26, RATE = 16000, MAX = RATE * 12;
    private static final String WORDS = "零/一/二/三/四/五/六/七/八/九/点/负/十/百/千/万";
    private final Activity activity;
    private final Listener listener;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private OnlineRecognizer engine;
    private Session current;
    private static final class Session {
        String id;
        AlertDialog dialog;
        volatile boolean stop, cancelled;
    }
    LocalVoice(Activity a, Listener result) { activity=a; listener=result; }
    void start(String id) {
        if (current!=null || activity.isFinishing() || activity.isDestroyed()) return;
        Session s = new Session();
        current=s;
        s.id=id;
        if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED) {
            activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
        } else show(s);
    }
    void permission(int request,int[] grants) {
        if (request!=MIC || current==null) return;
        if (grants.length>0 && grants[0]==PackageManager.PERMISSION_GRANTED) show(current);
        else finish(current,"","未授权麦克风，可在系统设置中开启录音权限。");
    }
    private void show(Session s) {
        s.dialog=new AlertDialog.Builder(activity).setTitle("离线语音输入")
            .setMessage("正在加载中文模型，请稍候…")
            .setCancelable(true).setOnCancelListener(d -> cancel())
            .setNegativeButton("取消",(d,w) -> cancel()).setPositiveButton("说完了",null).create();
        s.dialog.show();
        s.dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
        s.dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            s.stop=true;
            s.dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
            s.dialog.setMessage("正在本机识别…");
        });
        worker.execute(() -> record(s));
    }
    private void load() {
        if (engine!=null) return;
        OnlineRecognizerConfig cfg=new OnlineRecognizerConfig();
        OnlineModelConfig m=cfg.getModelConfig();
        m.setTransducer(new OnlineTransducerModelConfig("voice/encoder.onnx","voice/decoder.onnx","voice/joiner.onnx"));
        m.setTokens("voice/tokens.txt");
        m.setModelType("zipformer2");
        m.setModelingUnit("cjkchar");
        m.setNumThreads(1);
        cfg.setEnableEndpoint(false);
        cfg.setDecodingMethod("modified_beam_search");
        cfg.setHotwordsScore(1.5f);
        engine=new OnlineRecognizer(activity.getAssets(),cfg);
    }
    private void record(Session s) {
        AudioRecord mic=null;
        OnlineStream stream=null;
        try {
            load();
            if (s.cancelled) return;
            stream=engine.createStream(WORDS);
            int min=AudioRecord.getMinBufferSize(RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
            if (min<=0) throw new IllegalStateException();
            mic=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,RATE,
                AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min,16000));
            if (s.cancelled) return;
            mic.startRecording();
            if (mic.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING) throw new IllegalStateException();
            activity.runOnUiThread(() -> {
                if (current!=s) return;
                s.dialog.setMessage("正在录音，最多 12 秒。请说一个读数，例如“测量结果是二十五点四，结束”，然后点“说完了”。");
                s.dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);
            });
            float[] data=new float[MAX];
            int n=0;
            short[] chunk=new short[800];
            while (!s.stop && !s.cancelled && n<MAX) {
                int size=mic.read(chunk,0,Math.min(MAX-n,chunk.length));
                if (size<=0) throw new IllegalStateException();
                for(int i=0;i<size;i++) data[n++]=chunk[i]/32768f;
            }
            mic.stop();
            mic.release();
            mic=null;
            if (s.cancelled) return;
            if (n==MAX) { post(s,"","录音超过 12 秒，请分开录入，避免截断读数。"); return; }
            stream.acceptWaveform(java.util.Arrays.copyOf(data,n+9600), RATE);
            stream.inputFinished();
            while (!s.cancelled && engine.isReady(stream)) engine.decode(stream);
            if (!s.cancelled) post(s,engine.getResult(stream).getText().trim(),"");
        } catch (Exception | LinkageError | OutOfMemoryError e) {
            post(s,"","本机识别失败，请检查麦克风占用、权限与可用内存。");
        } finally {
            if (mic!=null) mic.release();
            if (stream!=null) stream.release();
        }
    }
    private void post(Session s,String text,String error) {
        activity.runOnUiThread(() -> finish(s,text,error));
    }
    private void finish(Session s,String text,String error) {
        if (current!=s) return;
        current=null;
        if (s.dialog!=null) s.dialog.dismiss();
        if (!activity.isDestroyed()) listener.finish(s.id,text,error);
    }
    void cancel() {
        if (current==null || current.dialog==null) return;
        current.cancelled=true;
        finish(current,"","已取消语音输入。");
    }
    void close() {
        cancel();
        worker.execute(() -> { if(engine!=null) engine.release(); });
        worker.shutdown();
    }
}
