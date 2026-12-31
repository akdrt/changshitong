package cn.changshitong.fieldbook;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.*;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.*;

public class Main extends Activity {
 private WebView browser;
 private ValueCallback<Uri[]> picker;
 private final Bridge bridge=new Bridge();
 private static final int DOCUMENT=11, CAMERA=12, OUTPUT=13;
 private static final int GRANT=Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
 private void message(final String s){runOnUiThread(()->Toast.makeText(Main.this,s,Toast.LENGTH_LONG).show());}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().setStatusBarColor(0xfff5f8fc);
  getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
  browser=new WebView(this);setContentView(browser);
  WebSettings opts=browser.getSettings();
  opts.setJavaScriptEnabled(true);opts.setDomStorageEnabled(true);
  opts.setAllowFileAccess(false);opts.setAllowContentAccess(false);
  opts.setAllowUniversalAccessFromFileURLs(false);opts.setAllowFileAccessFromFileURLs(false);
  browser.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return true;}
   @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
    if(view==browser)showRecovery(view,detail.didCrash());
    return true;
   }
  });
  browser.addJavascriptInterface(bridge,"Native");
  browser.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
    if(picker!=null)picker.onReceiveValue(null);
    picker=cb;
    try{
     if(params.isCaptureEnabled()){
      Photo.path(Main.this).delete();
      Intent i=new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT,Photo.URI);
      i.setClipData(ClipData.newRawUri("plate",Photo.URI));i.addFlags(GRANT);
      startActivityForResult(i,CAMERA);
     }else{
      String[] accept=params.getAcceptTypes();
      String mime=accept.length>0&&accept[0].startsWith("image/")?"image/*":"*/*";
      Intent open=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
      if(params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE)open.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
      startActivityForResult(open,DOCUMENT);
     }
    }catch(Exception e){picker.onReceiveValue(null);picker=null;message("无法打开相机或文件，请从相册选择。");}
    return true;
   }
  });
  browser.loadUrl("file:///android_asset/index.html");
 }
 private void showRecovery(WebView failed,boolean crashed){
  // Never call into the dead renderer or automatically repeat a failing launch.
  browser=null;
  picker=null;
  bridge.cancelIncomplete();
  ScrollView scroll=new ScrollView(this);
  LinearLayout panel=new LinearLayout(this);
  panel.setOrientation(LinearLayout.VERTICAL);
  int gap=Math.round(24*getResources().getDisplayMetrics().density);
  panel.setPadding(gap,2*gap,gap,gap);
  TextView title=new TextView(this);
  title.setText(crashed?"页面意外关闭":"系统已释放页面");
  title.setTextSize(22);
  panel.addView(title);
  TextView hint=new TextView(this);
  hint.setText("已保存在本机的记录会保留。重新打开后，请核对最后一次输入，未保存的内容可能丢失。\n\n如果反复出现，请更新 Android 系统 WebView 后再试。请勿清除应用数据。");
  hint.setTextSize(16);
  hint.setPadding(0,gap,0,gap);
  panel.addView(hint);
  Button retry=new Button(this);
  retry.setText("重新打开场试通");
  retry.setOnClickListener(v->{v.setEnabled(false);recreate();});
  panel.addView(retry);
  scroll.addView(panel);
  setContentView(scroll);
  failed.destroy();
 }
 @Override public void onBackPressed(){
  if(browser==null){finish();return;}
  browser.evaluateJavascript("if(typeof back==='function')back();else Native.home()",null);
 }
 @Override protected void onActivityResult(int request,int status,Intent data){
  super.onActivityResult(request,status,data);
  Uri selected=status==RESULT_OK&&data!=null?data.getData():null;
  if(request==OUTPUT){bridge.write(selected);return;}
  if(request==CAMERA){
   revokeUriPermission(Photo.URI,GRANT);
   selected=status==RESULT_OK&&Photo.path(this).length()>0?Photo.URI:null;
  }
  if(picker!=null){
   if(request==DOCUMENT && status==RESULT_OK && data!=null && data.getClipData()!=null){
    ClipData files=data.getClipData();
    java.util.ArrayList<Uri> items=new java.util.ArrayList<>();
    for(int i=0;i<files.getItemCount();i++){
     Uri uri=files.getItemAt(i).getUri();
     if(uri!=null && "content".equals(uri.getScheme()))items.add(uri);
    }
    picker.onReceiveValue(items.isEmpty()?null:items.toArray(new Uri[0]));
   }else picker.onReceiveValue(selected==null?null:new Uri[]{selected});
   picker=null;
  }
 }
 @Override public void onDestroy(){if(browser!=null)browser.destroy();Photo.path(this).delete();super.onDestroy();}
 public final class Bridge{
  private File temp;
  private FileOutputStream stream;
  private String filename,mime;
  @JavascriptInterface public void keepScreenOn(boolean on){
   runOnUiThread(()->{if(browser!=null)browser.setKeepScreenOn(on);});
  }
  @JavascriptInterface public void home(){runOnUiThread(()->moveTaskToBack(true));}
  @JavascriptInterface public void clearPhoto(){Photo.path(Main.this).delete();}
  @JavascriptInterface public synchronized boolean begin(String name,String type){
   if(temp!=null||!("application/pdf".equals(type)||"application/json".equals(type)||"text/csv".equals(type)))return false;
   try{
    filename=name;mime=type;temp=File.createTempFile("report",".tmp",getCacheDir());
    stream=new FileOutputStream(temp);return true;
   }catch(Exception ex){discard();return false;}
  }
  @JavascriptInterface public synchronized boolean chunk(String blob){
   try{stream.write(Base64.decode(blob,Base64.NO_WRAP));return true;}
   catch(Exception e){discard();return false;}
  }
  @JavascriptInterface public synchronized void finish(){
   try{stream.close();stream=null;}catch(Exception e){discard();message("生成文件失败");return;}
   runOnUiThread(()->{
    try{
     startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,filename),OUTPUT);
    }catch(Exception e){discard();message("未找到系统文件管理器");}
   });
  }
  synchronized void cancelIncomplete(){if(stream!=null)discard();}
  synchronized void discard(){
   try{if(stream!=null)stream.close();}catch(Exception ignored){}
   stream=null;if(temp!=null)temp.delete();temp=null;
  }
  void write(final Uri to){
   if(to==null){discard();message("已取消保存");return;}
   if(temp==null){message("应用已重启，请重新导出");return;}
   new Thread(()->{
    try{
     try(InputStream s=new FileInputStream(temp);OutputStream out=getContentResolver().openOutputStream(to,"wt")){
      byte[] data=new byte[65536];int n;
      while((n=s.read(data))!=-1)out.write(data,0,n);
     }
     message("文件已保存");
    }catch(Exception ex){message("写入失败，请重新选择保存位置");}finally{discard();}
   }).start();
  }
 }
}
