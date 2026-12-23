using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Diagnostics;
using System.Reflection;
using System.Drawing;
using System.Windows.Forms;

namespace ShiyeStudio
{
    internal static class Desktop
    {
        const int Port = 18626;
        const string Origin = "http://127.0.0.1:18626";
        const string Marker = "shiye-cet6-desktop-v3";
        static TcpListener listener;
        static byte[] page;
        static volatile bool stopping;

        [STAThread]
        static void Main(string[] args)
        {
            bool test = Array.IndexOf(args, "--test-server") >= 0;
            try
            {
                using (Stream file = Assembly.GetExecutingAssembly().GetManifestResourceStream("StudyPage"))
                using (var gzip = new GZipStream(file, CompressionMode.Decompress))
                using (var dest = new MemoryStream()) { gzip.CopyTo(dest); page = dest.ToArray(); }
                ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072;
                listener = new TcpListener(IPAddress.Loopback, Port);
                try { listener.Start(); }
                catch (SocketException) {
                    if (test || RunningVersion()!="shiye-cet6-desktop-v1" || !ClosePreviousWindow()) throw;
                    listener = new TcpListener(IPAddress.Loopback, Port);
                    listener.Start();
                }
            }
            catch (SocketException)
            {
                if (RunningVersion()==Marker) { if (!test) Open(); return; }
                if (RunningVersion()=="shiye-cet6-desktop-v1") {
                    if (!test) MessageBox.Show("请在旧版「拾页 · 六级研习室」启动窗口点「退出」，再双击桌面图标打开新版。", "拾页六级研习室");
                    return;
                }
                if (!test) MessageBox.Show("端口 18626 正被其他程序使用。可直接打开同目录下的 CET6-Studio.html 练习。", "拾页六级研习室");
                return;
            }
            catch (Exception ex)
            {
                if (!test) MessageBox.Show(ex.Message, "拾页六级研习室");
                return;
            }
            var server = new Thread(Serve); server.IsBackground = true; server.Start();
            if (test) { server.Join(); return; }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            var form = new Form { Text = "拾页 · 六级研习室", StartPosition = FormStartPosition.CenterScreen, ClientSize = new Size(379, 148), FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, BackColor = Color.FromArgb(246,248,243), Font = new Font("Microsoft YaHei UI", 9F) };
            var label = new Label { Text = "研习室已在本机运行", AutoSize = true, Location = new Point(22,17), Font = new Font("Microsoft YaHei UI", 13F, FontStyle.Bold), ForeColor = Color.FromArgb(28,79,58) };
            var note = new Label { Text = "保持此窗口打开，即可在浏览器中学习。", AutoSize = true, Location = new Point(23,52) };
            var open = new Button { Text = "打开研习室", Location = new Point(23,93), Size = new Size(110,33), BackColor = Color.FromArgb(28,89,71), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
            var quit = new Button { Text = "退出", Location = new Point(145,93), Size = new Size(83,33) };
            open.Click += delegate { Open(); }; quit.Click += delegate { form.Close(); };
            form.Controls.AddRange(new Control[] {label,note,open,quit});
            form.Shown += delegate { Open(); };
            form.FormClosed += delegate { stopping = true; listener.Stop(); };
            Application.Run(form);
        }
        static string RunningVersion()
        {
            try { var r = (HttpWebRequest)WebRequest.Create(Origin + "/api/status"); r.Proxy = null; r.Timeout = 1200; using (var resp = r.GetResponse()) using (var stream = new StreamReader(resp.GetResponseStream())) return stream.ReadToEnd(); } catch { return ""; }
        }
        static bool ClosePreviousWindow()
        {
            using (var self=Process.GetCurrentProcess()) {
                string folder=Path.GetDirectoryName(self.MainModule.FileName);
                foreach (var other in Process.GetProcessesByName(self.ProcessName)) using(other) {
                    try {
                        if(other.Id==self.Id || other.SessionId!=self.SessionId || other.MainWindowTitle!="拾页 · 六级研习室") continue;
                        if(!String.Equals(Path.GetDirectoryName(other.MainModule.FileName),folder,StringComparison.OrdinalIgnoreCase)) continue;
                        if(other.CloseMainWindow() && other.WaitForExit(4000)) return true;
                    } catch (InvalidOperationException) {} catch (System.ComponentModel.Win32Exception) {}
                }
            }
            return false;
        }
        static void Open()
        {
            try { Process.Start(new ProcessStartInfo(Origin + "/") {UseShellExecute=true}); }
            catch { MessageBox.Show("请在浏览器中打开 " + Origin + "/", "拾页六级研习室"); }
        }
        static void Serve()
        {
            while (!stopping) { try { TcpClient c = listener.AcceptTcpClient(); ThreadPool.QueueUserWorkItem(delegate { Handle(c); }); } catch (SocketException) { if(stopping)return; } catch (ObjectDisposedException) { return; } }
        }
        static string ReadLine(Stream stream, int limit)
        {
            var s = new StringBuilder(); int c;
            while (s.Length < limit && (c = stream.ReadByte()) >= 0) { if(c == 10)return s.ToString().TrimEnd('\r'); s.Append((char)c); }
            throw new InvalidDataException("请求头无效");
        }
        static void Handle(TcpClient client)
        {
            using (client)
            {
                try
                {
                    client.ReceiveTimeout=12000; client.SendTimeout=20000; var stream=client.GetStream();
                    var first=ReadLine(stream,11000).Split(' '); if(first.Length != 3)return;
                    string host="", origin="", fetchSite="", range=""; int n=0;
                    for (int i=0;i<80;i++) { string h=ReadLine(stream,8000); if(h.Length==0)break; n+=h.Length; if(n>20000)return; int split=h.IndexOf(':'); if(split<=0)return; string k=h.Substring(0,split).Trim().ToLowerInvariant(), v=h.Substring(split+1).Trim(); if(k=="host")host=v; if(k=="origin")origin=v; if(k=="sec-fetch-site")fetchSite=v; if(k=="range")range=v; }
                    if (host!="127.0.0.1:"+Port || (first[0]!="GET"&&first[0]!="HEAD") || !first[1].StartsWith("/") || first[1].StartsWith("//")) { Send(stream,403,"text/plain; charset=utf-8",Bytes("只接受本机学习请求"),false);return; }
                    var uri=new Uri(Origin+first[1]); bool head=first[0]=="HEAD";
                    if(uri.AbsolutePath=="/"||uri.AbsolutePath=="/index.html"){Send(stream,200,"text/html; charset=utf-8",page,head);return;}
                    if(uri.AbsolutePath=="/api/status"){Send(stream,200,"text/plain",Bytes(Marker),head);return;}
                    if((origin.Length>0&&origin!=Origin)||fetchSite.Equals("cross-site",StringComparison.OrdinalIgnoreCase)){Send(stream,403,"text/plain",Bytes("Forbidden"),head);return;}
                    var recording=Regex.Match(uri.AbsolutePath,@"^/audio/(cet6-[0-9]{4}-[0-9]{2}-[1-3])\.m4a$");
                    if(recording.Success){SendRecording(stream,recording.Groups[1].Value,range,head);return;}
                    if(uri.AbsolutePath!="/api/source" && uri.AbsolutePath!="/api/material" && uri.AbsolutePath!="/api/paper-text"){Send(stream,404,"text/plain",Bytes("Not found"),head);return;}
                    if(uri.AbsolutePath=="/api/paper-text")
                    {
                        string id=System.Web.HttpUtility.ParseQueryString(uri.Query).Get("id");
                        byte[] cached=PaperFiles.CachedText(id);
                        if(cached==null)Send(stream,404,"text/plain",Bytes("Paper text not cached"),head);
                        else Send(stream,200,"application/json; charset=utf-8",cached,head);
                        return;
                    }
                    if(uri.AbsolutePath=="/api/material")
                    {
                        var args=System.Web.HttpUtility.ParseQueryString(uri.Query); string kind=args.Get("kind");
                        try { var bytes=PaperFiles.Get(args.Get("id"),kind); Send(stream,200,kind=="word"?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":kind=="pdf"?"application/pdf":"audio/mpeg",bytes,head); }
                        catch(InvalidDataException){Send(stream,404,"text/plain",Bytes("Material not indexed"),head);}
                        catch{Send(stream,502,"text/plain; charset=utf-8",Bytes("材料来源暂时无法连接"),head);}
                        return;
                    }
                    Uri target; string url=System.Web.HttpUtility.ParseQueryString(uri.Query).Get("url");
                    if(!Uri.TryCreate(url,UriKind.Absolute,out target)||!Allowed(target)){Send(stream,403,"text/plain; charset=utf-8",Bytes("仅可读取题库已收录的来源"),head);return;}
                    try { var text=ReadSource(target); Send(stream,200,"text/plain; charset=utf-8",Bytes(text),head); }
                    catch { Send(stream,502,"text/plain; charset=utf-8",Bytes("原卷来源暂时无法连接，可打开来源页或导入保存的文件。"),head); }
                }
                catch (IOException) {} catch (SocketException) {} catch (FormatException) {} catch (ArgumentException) {} catch (InvalidOperationException) {}
            }
        }
        static bool Allowed(Uri u)
        {
            if(u.Scheme!="https" || !u.IsDefaultPort || u.UserInfo.Length!=0 || u.Query.Length>512)return false;
            var p=u.AbsolutePath;
            if(u.Host=="eol.nju.edu.cn")return p.StartsWith("/cet6/",StringComparison.OrdinalIgnoreCase);
            if(u.Host=="english-exam.lazynote.cn")return p.StartsWith("/cet6/",StringComparison.OrdinalIgnoreCase);
            if(u.Host=="jlshdsdk.github.io")return Regex.IsMatch(p,@"^/cet6/exam/[0-9]{6}/set[1-3]\.html$");
            if(u.Host=="raw.githubusercontent.com")return Regex.IsMatch(p,@"^/jlshdsdk/cet6/main/exam/[0-9]{6}/set[1-3]\.html$");
            if(u.Host=="zhenti.burningvocabulary.cn")return Regex.IsMatch(p,@"^/cet6/[0-9]{4}-[0-9]{2}/0[1-3]$");
            return false;
        }
        static string ReadSource(Uri url)
        {
            for(int i=0;i<4;i++)
            {
                if(!Allowed(url))throw new IOException();
                var req=(HttpWebRequest)WebRequest.Create(url); req.Method="GET"; req.AllowAutoRedirect=false; req.Timeout=15000;req.ReadWriteTimeout=15000;
                req.AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate; req.UserAgent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) Shiye-CET6-Study/1.0"; req.Accept="text/html,application/xhtml+xml";
                using(var res=(HttpWebResponse)req.GetResponse())
                {
                    int code=(int)res.StatusCode;
                    if(code>=300&&code<400){url=new Uri(url,res.Headers["Location"]);continue;}
                    if(code!=200 || res.ContentLength>6000000 || (res.ContentType.IndexOf("html",StringComparison.OrdinalIgnoreCase)<0 && res.ContentType.IndexOf("text/plain",StringComparison.OrdinalIgnoreCase)<0))throw new IOException();
                    using(var input=res.GetResponseStream()) using(var ms=new MemoryStream())
                    {
                        var b=new byte[16384];int count;
                        while((count=input.Read(b,0,b.Length))>0){if(ms.Length+count>6000000)throw new IOException();ms.Write(b,0,count);}
                        var enc=Encoding.UTF8; var m=Regex.Match(res.ContentType,"charset\\s*=\\s*[\"']?([A-Za-z0-9_-]+)",RegexOptions.IgnoreCase);
                        if(m.Success)try{enc=Encoding.GetEncoding(m.Groups[1].Value);}catch(ArgumentException){}
                        return enc.GetString(ms.ToArray());
                    }
                }
            }
            throw new IOException();
        }
        static void SendRecording(Stream stream,string id,string range,bool head)
        {
            using(var file=PaperFiles.OpenRecording(id)){
                if(file==null){Send(stream,404,"text/plain",Bytes("Recording not installed"),head);return;}
                long length=file.Length,start=0,end=length-1;
                bool partial=!String.IsNullOrEmpty(range);
                if(partial){
                    var match=Regex.Match(range,@"^bytes=(\d*)-(\d*)$",RegexOptions.IgnoreCase);
                    string from=match.Groups[1].Value,to=match.Groups[2].Value;
                    long value;
                    bool valid=match.Success && (from.Length>0 || to.Length>0);
                    if(valid && from.Length==0){
                        valid=Int64.TryParse(to,out value) && value>0;
                        if(valid)start=Math.Max(0,length-value);
                    }else if(valid){
                        valid=Int64.TryParse(from,out start);
                        if(valid && to.Length>0){valid=Int64.TryParse(to,out value);if(valid)end=Math.Min(end,value);}
                    }
                    if(!valid || start>=length || end<start){
                        var invalid=Bytes("HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */"+length+"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                        stream.Write(invalid,0,invalid.Length);return;
                    }
                }
                long count=end-start+1;
                var header=Bytes("HTTP/1.1 "+(partial?"206 Partial Content":"200 OK")+"\r\nContent-Type: audio/mp4\r\nAccept-Ranges: bytes\r\nContent-Length: "+count+"\r\n"+
                    (partial?"Content-Range: bytes "+start+"-"+end+"/"+length+"\r\n":"")+"X-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
                stream.Write(header,0,header.Length);
                if(head)return;
                file.Position=start; byte[] buffer=new byte[65536];int read;
                while(count>0 && (read=file.Read(buffer,0,(int)Math.Min(count,buffer.Length)))>0){stream.Write(buffer,0,read);count-=read;}
            }
        }
        static byte[] Bytes(string s){return Encoding.UTF8.GetBytes(s);}
        static void Send(Stream s,int status,string type,byte[] bytes,bool head)
        {
            string reason=status==200?"OK":status==403?"Forbidden":status==404?"Not Found":"Bad Gateway";
            byte[] header=Encoding.ASCII.GetBytes("HTTP/1.1 "+status+" "+reason+"\r\nContent-Type: "+type+"\r\nContent-Length: "+bytes.Length+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: strict-origin-when-cross-origin\r\nConnection: close\r\n\r\n");
            s.Write(header,0,header.Length);if(!head)s.Write(bytes,0,bytes.Length);
        }
    }
}
