using System;
using System.IO;
using System.Net;
using System.Text;
using System.Reflection;
using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace ShiyeStudio
{
    internal static class PaperFiles
    {
        static readonly Lazy<Dictionary<string,string>> materials = new Lazy<Dictionary<string,string>>(ReadTable);
        static Dictionary<string,string> ReadTable()
        {
            var result = new Dictionary<string,string>(StringComparer.Ordinal);
            using (var file = Assembly.GetExecutingAssembly().GetManifestResourceStream("PaperFiles"))
            using (var r = new StreamReader(file,Encoding.UTF8))
            {
                string line;
                while((line=r.ReadLine())!=null)
                {
                    string[] a=line.Split('\t');
                    if(a.Length==3)result[a[0]+"|"+a[1]]=a[2];
                }
            }
            return result;
        }
        internal static byte[] CachedText(string id)
        {
            if(id==null || !materials.Value.ContainsKey(id+"|audio")) return null;
            var file=new FileInfo(Path.Combine(Path.GetDirectoryName(typeof(PaperFiles).Assembly.Location),"paper-cache",id+".json"));
            if(!file.Exists || file.Length>2*1024*1024) return null;
            return File.ReadAllBytes(file.FullName);
        }
        internal static FileStream OpenRecording(string id)
        {
            if(id==null || !materials.Value.ContainsKey(id+"|audio"))return null;
            var file=Path.Combine(Path.GetDirectoryName(typeof(PaperFiles).Assembly.Location),"audio",id+".m4a");
            try{return new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete);}
            catch(FileNotFoundException){return null;}
            catch(DirectoryNotFoundException){return null;}
        }
        static bool AllowedHost(string host)
        {
            switch(host)
            {
                case "eol.nju.edu.cn": case "downloads.lazynote.cn": case "wyxy.jxufe.edu.cn":
                case "www.cettong.cn": case "cettong.cn": case "raw.githubusercontent.com":
                case "media.githubusercontent.com": case "objects.githubusercontent.com": return true;
                default: return false;
            }
        }
        internal static byte[] Get(string id,string kind)
        {
            string value;
            if(kind=="word" && id!=null && materials.Value.ContainsKey(id+"|audio"))
            {
                var m=Regex.Match(id,@"^cet6-(201[78])-(06|12)-([1-3])$");
                if(!m.Success)throw new InvalidDataException();
                string year=m.Groups[1].Value,month=m.Groups[2].Value;
                string file=year+"年"+month+"月六级真题（第"+m.Groups[3].Value+"套）.docx";
                value="https://raw.githubusercontent.com/OyamaMeek/CET-question-bank/main/CET/6/"+year+"/"+month+"/"+Uri.EscapeDataString(file);
            }
            else if((kind!="pdf" && kind!="audio")|| id==null || !materials.Value.TryGetValue(id+"|"+kind,out value))throw new InvalidDataException();
            var url = new Uri(value); int limit = kind=="word"?2*1024*1024:kind=="pdf"?36*1024*1024:96*1024*1024;
            for(int i=0;i<5;i++)
            {
                if(url.Scheme!="https"||url.UserInfo.Length!=0||!url.IsDefaultPort||!AllowedHost(url.Host))throw new IOException();
                var request=(HttpWebRequest)WebRequest.Create(url);request.AllowAutoRedirect=false;request.Timeout=35000;request.ReadWriteTimeout=35000;
                request.AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate;
                request.UserAgent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) Shiye-CET6-Study/1.0";
                using(var response=(HttpWebResponse)request.GetResponse())
                {
                    var code=(int)response.StatusCode;
                    if(code>=300&&code<400){url=new Uri(url,response.Headers["Location"]);continue;}
                    if(code!=200||response.ContentLength>limit||response.ContentType.IndexOf("text/html",StringComparison.OrdinalIgnoreCase)>=0)throw new IOException();
                    using(var stream=response.GetResponseStream())using(var data=new MemoryStream())
                    {
                        byte[] buffer=new byte[65536];int n;
                        while((n=stream.Read(buffer,0,buffer.Length))>0){if(data.Length+n>limit)throw new IOException();data.Write(buffer,0,n);}
                        return data.ToArray();
                    }
                }
            }
            throw new IOException();
        }
    }
}
