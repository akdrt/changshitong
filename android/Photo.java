package cn.changshitong.fieldbook;
import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
public class Photo extends ContentProvider {
 public static final Uri URI=Uri.parse("content://cn.changshitong.fieldbook.photo/plate.jpg");
 static File path(Context c){return new File(c.getCacheDir(),"plate.jpg");}
 @Override public boolean onCreate(){return true;}
 @Override public String getType(Uri u){return "image/jpeg";}
 @Override public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException{
  if(!URI.equals(u))throw new FileNotFoundException();
  return ParcelFileDescriptor.open(path(getContext()),ParcelFileDescriptor.parseMode(mode));
 }
 @Override public Cursor query(Uri u,String[] columns,String selection,String[] args,String order){
  if(!URI.equals(u))return null;
  MatrixCursor cursor=new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE});
  cursor.addRow(new Object[]{"plate.jpg",path(getContext()).length()});return cursor;
 }
 @Override public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
 @Override public int delete(Uri u,String w,String[] a){throw new UnsupportedOperationException();}
 @Override public int update(Uri u,ContentValues v,String w,String[] a){throw new UnsupportedOperationException();}
}
