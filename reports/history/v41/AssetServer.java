package app.boardline.local;

import android.content.Context;
import android.content.res.AssetManager;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

// Android WebView does not consistently intercept requests issued inside workers.
// Serve only immutable packaged assets. There are no game, camera or upload endpoints.
final class AssetServer implements Closeable {
    private final ServerSocket socket;
    private final AssetManager assets;
    private final ExecutorService pool=Executors.newFixedThreadPool(4);
    final String origin;

    AssetServer(Context app) throws IOException {
        assets=app.getAssets();
        int port=app.getSharedPreferences("local",0).getInt("port",0);
        socket=new ServerSocket();
        socket.setReuseAddress(true);
        socket.bind(new InetSocketAddress("127.0.0.1",port));
        app.getSharedPreferences("local",0).edit().putInt("port",socket.getLocalPort()).apply();
        origin="http://127.0.0.1:"+socket.getLocalPort()+"/";
        new Thread(()->{
            while(!socket.isClosed()){
                try{
                    Socket client=socket.accept();
                    pool.execute(()->serve(client));
                }catch(IOException closed){break;}
            }
        },"boardline-assets").start();
    }

    private void serve(Socket client){
        try(Socket s=client){
            s.setSoTimeout(3000);
            BufferedReader in=new BufferedReader(new InputStreamReader(s.getInputStream(),StandardCharsets.US_ASCII));
            OutputStream out=s.getOutputStream();
            String first=in.readLine();
            if(first==null)return;
            String[] args=first.split(" ");
            if(args.length!=3||!args[0].matches("GET|HEAD"))return;
            boolean host=false;
            for(int i=0;i<80;i++){
                String header=in.readLine();
                if(header==null||header.isEmpty())break;
                if(header.equalsIgnoreCase("Host: 127.0.0.1:"+socket.getLocalPort()))host=true;
            }
            String name=args[1].split("[?#]",2)[0];
            if(!host||!name.matches("/((models|vendor)/)?[a-zA-Z0-9_.-]*")||name.contains(".."))return;
            name=name.equals("/")?"index.html":name.substring(1);
            String type=name.endsWith(".html")?"text/html":name.endsWith(".css")?"text/css":
                name.endsWith(".wasm")?"application/wasm":name.endsWith(".js")||name.endsWith(".mjs")?
                "text/javascript":name.endsWith(".json")?"application/json":"application/octet-stream";
            try(InputStream file=assets.open(name)){
                String headers="HTTP/1.1 200 OK\r\nContent-Type: "+type+"\r\nCache-Control: no-store\r\n"+
                    "Cross-Origin-Resource-Policy: same-origin\r\nConnection: close\r\n\r\n";
                out.write(headers.getBytes(StandardCharsets.US_ASCII));
                if(args[0].equals("GET")){
                    byte[] buf=new byte[32768];
                    for(int n;(n=file.read(buf))>0;)out.write(buf,0,n);
                }
            }catch(FileNotFoundException e){
                out.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
            }
        }catch(IOException ignored){}
    }
    public void close() throws IOException {socket.close();pool.shutdownNow();}
}
