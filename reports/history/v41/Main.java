package app.boardline.local;
import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import java.io.*;
import java.util.*;

public final class Main extends Activity {
    private WebView web;
    private PermissionRequest camera;
    private ValueCallback<Uri[]> files;
    private AssetServer server;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        try{server=new AssetServer(this);}catch(IOException error){android.widget.Toast.makeText(this,"Local assets unavailable. Reopen Boardline.",1).show();finish();return;}
        web=new WebView(this);
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
        frame.addView(web);
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((v,insets)->{
            v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.addJavascriptInterface(new EventStore(), "BoardlineEvents");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return true;}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onConsoleMessage(ConsoleMessage msg){
                android.util.Log.d("Boardline", msg.sourceId()+":"+msg.lineNumber()+" "+msg.message());
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest req){
                if(!server.origin.equals(req.getOrigin().toString().replaceAll("/$","")+"/")||!Arrays.asList(req.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)){
                    req.deny();return;
                }
                if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)
                    req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                else{
                    if(camera!=null)camera.deny();
                    camera=req;requestPermissions(new String[]{Manifest.permission.CAMERA},1);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req){if(camera==req)camera=null;}
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(files!=null)files.onReceiveValue(null);
                files=callback;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/*","video/*"});
                try{startActivityForResult(pick,2);}catch(Exception ex){files=null;callback.onReceiveValue(null);}
                return true;
            }
        });
        web.loadUrl(server.origin+"?apk");
    }
    // Persist the same event stream before acknowledging a save. Exposes no general file access.
    public final class EventStore {
        @JavascriptInterface public String read(){
            return getSharedPreferences("history",0).getString("events",null);
        }
        @JavascriptInterface public boolean write(String events){
            if(events==null || events.length()>4000000 || !events.startsWith("["))return false;
            return getSharedPreferences("history",0).edit().putString("events",events).commit();
        }
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] result){
        if(code==1&&camera!=null){
            if(result.length>0&&result[0]==PackageManager.PERMISSION_GRANTED)
                camera.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else camera.deny();
            camera=null;
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent intent){
        if(code==2&&files!=null){
            files.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,intent));files=null;
        }
    }
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){if(web!=null)web.destroy();try{if(server!=null)server.close();}catch(IOException ignored){}super.onDestroy();}
}

