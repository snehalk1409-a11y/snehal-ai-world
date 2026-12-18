package world.snehal.studio;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.WebViewCompat;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.io.OutputStream;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.util.Base64;

public class MainActivity extends ComponentActivity {
    private WebView web;
    private ProgressBar progress;
    private TextView error;
    private ValueCallback<Uri[]> chooser;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private Uri pendingUri;
    private OutputStream stream;
    private long expected, written;
    private String mime;
    private static final int PICK = 301;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(16,16,34));
        getWindow().setNavigationBarColor(Color.rgb(16,16,34));
        LinearLayout root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(Color.rgb(16,16,34));
        if(android.os.Build.VERSION.SDK_INT>=30)root.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(i.left,i.top,i.right,i.bottom);return insets;
        });
        // WindowInsets.Type is API 30; API 29 uses standard fitsSystemWindows instead.
        else root.setFitsSystemWindows(true);
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.setPadding(dp(10),dp(8),dp(10),dp(8));
        ImageView logo=new ImageView(this);logo.setImageResource(R.drawable.saw_icon);bar.addView(logo,new LinearLayout.LayoutParams(dp(34),dp(34)));
        TextView brand=new TextView(this);brand.setText("Snehal AI World");brand.setTextColor(Color.WHITE);brand.setTextSize(16);brand.setTypeface(null,android.graphics.Typeface.BOLD);brand.setPadding(dp(8),0,0,0);bar.addView(brand,new LinearLayout.LayoutParams(0,-2,1));
        Button menu=new Button(this);menu.setText("Menu");menu.setContentDescription("Open navigation menu");menu.setOnClickListener(v-> {
            PopupMenu popup=new PopupMenu(this,menu);
            String[] labels={"Home","Talking Objects Studio","My Account","Founder Console","Open in browser","Refresh page"};
            for(int i=0;i<labels.length;i++)popup.getMenu().add(0,i,0,labels[i]);
            popup.setOnMenuItemClickListener(item->{switch(item.getItemId()){case 0:navigate("");break;case 1:navigate("talking-objects.html");break;case 2:navigate("account.html");break;case 3:navigate("admin.html");break;case 4:external(Uri.parse(Policy.trusted(web.getUrl())?web.getUrl():Policy.ROOT));break;case 5:web.reload();break;}return true;});popup.show();
        });bar.addView(menu);root.addView(bar);
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);root.addView(progress,new LinearLayout.LayoutParams(-1,dp(3)));
        error=new TextView(this);error.setTextColor(Color.WHITE);error.setPadding(dp(12),dp(12),dp(12),dp(12));error.setVisibility(View.GONE);error.setText("Unable to load the studio. Tap to retry.");error.setOnClickListener(v->web.reload());root.addView(error);
        web=new WebView(this);web.setBackgroundColor(Color.rgb(16,16,34));root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                if(!req.isForMainFrame())return false;
                if(Policy.trusted(req.getUrl().toString()))return false;
                external(req.getUrl());return true;
            }
            @Override public void onReceivedSslError(WebView view,SslErrorHandler handler,android.net.http.SslError ssl){handler.cancel();error.setVisibility(View.VISIBLE);}
            @Override public void onReceivedError(WebView view,WebResourceRequest req,WebResourceError e){if(req.isForMainFrame())error.setVisibility(View.VISIBLE);}
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon){error.setVisibility(View.GONE);super.onPageStarted(view,url,icon);}
            @Override public void onPageFinished(WebView view,String url){CookieManager.getInstance().flush();}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView view,int p){progress.setProgress(p);progress.setVisibility(p==100?View.GONE:View.VISIBLE);}
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(!Policy.trusted(view.getUrl()))return false;
                if(chooser!=null)chooser.onReceiveValue(null);
                chooser=callback;
                try {startActivityForResult(params.createIntent(),PICK);return true;}catch(Exception e){chooser.onReceiveValue(null);chooser=null;return true;}
            }
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
        });
        if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
            WebViewCompat.addWebMessageListener(web,"SawAndroid",Collections.singleton(Policy.ORIGIN),(view,message,origin,main,reply)->{
                if(!main||!Policy.ORIGIN.equals(origin.toString())||!Policy.studio(view.getUrl()))return;
                String data=message.getData();if(data==null||data.length()>400000)return;
                writer.execute(()->handleExport(data,reply));
            });
        }
        web.setDownloadListener((url,ua,disposition,type,size)->{
            if(url.startsWith("blob:")&&Policy.studio(web.getUrl())){Toast.makeText(this,"Use Save video to device in the studio.",Toast.LENGTH_LONG).show();}
            else if(url.startsWith("https://"))external(Uri.parse(url));
        });
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){
            @Override public void handleOnBackPressed(){if(web.canGoBack())web.goBack();else {setEnabled(false);getOnBackPressedDispatcher().onBackPressed();}}
        });
        if(state==null||web.restoreState(state)==null)navigate("");
    }
    private void handleExport(String data,androidx.webkit.JavaScriptReplyProxy reply){
        JSONObject response=new JSONObject();
        try{
            JSONObject m=new JSONObject(data);String action=m.getString("action");
            switch(action){
                case "start":
                    discard();String requested=m.getString("mime");long size=m.getLong("size");
                    if(!Policy.validExport(requested,size))throw new IllegalArgumentException("Unsupported size or file format");
                    mime=requested;expected=size;written=0;
                    ContentValues values=new ContentValues();values.put(MediaStore.Video.Media.DISPLAY_NAME,"Snehal-"+System.currentTimeMillis()+("video/mp4".equals(mime)?".mp4":".webm"));values.put(MediaStore.Video.Media.MIME_TYPE,mime);values.put(MediaStore.Video.Media.RELATIVE_PATH,"Movies/Snehal AI World");values.put(MediaStore.Video.Media.IS_PENDING,1);
                    pendingUri=getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI,values);
                    if(pendingUri==null)throw new IllegalStateException("Could not create video");
                    stream=getContentResolver().openOutputStream(pendingUri,"w");
                    if(stream==null)throw new IllegalStateException("Could not open video");
                    break;
                case "chunk":
                    if(stream==null)throw new IllegalStateException("No active export");
                    byte[] bytes=Base64.decode(m.getString("data"),Base64.DEFAULT);
                    if(bytes.length>262144||written+bytes.length>expected)throw new IllegalArgumentException("Invalid video chunk");
                    stream.write(bytes);written+=bytes.length;break;
                case "finish":
                    if(stream==null||written!=expected)throw new IllegalStateException("Incomplete video");
                    stream.close();stream=null;ContentValues done=new ContentValues();done.put(MediaStore.Video.Media.IS_PENDING,0);
                    if(getContentResolver().update(pendingUri,done,null,null)!=1)throw new IllegalStateException("Could not finish video");
                    Uri saved=pendingUri;pendingUri=null;String savedMime=mime;
                    runOnUiThread(()->new AlertDialog.Builder(this).setTitle("Video saved").setMessage("Find your export in Movies / Snehal AI World.").setPositiveButton("Share",(d,w)->{
                        Intent send=new Intent(Intent.ACTION_SEND);send.setType(savedMime);send.putExtra(Intent.EXTRA_STREAM,saved);send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivity(Intent.createChooser(send,"Share video"));
                    }).setNegativeButton("Done",null).show());
                    break;
                case "cancel":discard();break;
                default:throw new IllegalArgumentException("Unknown export action");
            }
            response.put("ok",true);
        }catch(Exception e){discard();try{response.put("ok",false);response.put("error","Unable to save video. Check available storage and try again.");}catch(Exception ignored){}}
        String result=response.toString();runOnUiThread(()->{try{if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))reply.postMessage(result);}catch(Exception ignored){}});
    }
    private void discard(){
        try{if(stream!=null)stream.close();}catch(Exception ignored){}stream=null;
        try{if(pendingUri!=null)getContentResolver().delete(pendingUri,null,null);}catch(Exception ignored){}pendingUri=null;written=0;expected=0;
    }
    private void navigate(String path){web.loadUrl(Policy.ROOT+path);}
    private void external(Uri uri){if(!"https".equals(uri.getScheme())&&!"mailto".equals(uri.getScheme()))return;try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception e){Toast.makeText(this,"No app can open this link.",Toast.LENGTH_SHORT).show();}}
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==PICK&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}}
    @Override protected void onSaveInstanceState(Bundle out){super.onSaveInstanceState(out);web.saveState(out);}
    @Override protected void onDestroy(){writer.execute(this::discard);writer.shutdown();if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}web.destroy();super.onDestroy();}
}
