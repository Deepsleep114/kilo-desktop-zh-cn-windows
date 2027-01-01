using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Text;

namespace KiloIntl
{
    internal static class Strings
    {
        private static readonly Dictionary<string, string[]> rows = new Dictionary<string, string[]>(StringComparer.Ordinal);
        private static int index;
        internal static readonly string[] Codes;
        internal static readonly string SystemId;
        internal static string Selected {get; private set;}
        static Strings() {
            using(var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("strings.txt"))
            using(var reader = new StreamReader(stream,Encoding.UTF8)) {
                string line;
                while((line=reader.ReadLine())!=null) {
                    if(line.Length==0) continue;
                    string[] cells=line.Split('|');
                    if(cells.Length!=11 || Array.Exists(cells, String.IsNullOrWhiteSpace))
                        throw new InvalidDataException("Invalid installer locale row");
                    rows.Add(cells[0],cells);
                }
            }
            Codes=(string[])rows["id"].Clone();
            Codes[0]="auto";
            SystemId=Match(CultureInfo.CurrentUICulture.Name);
            Select("auto");
        }
        internal static string Match(string tag) {
            string s=tag.ToLowerInvariant().Replace('_','-');
            if (s=="zh" || s.StartsWith("zh-",StringComparison.Ordinal)) {
                if(s.Contains("-hans"))return "zh-CN";
                return s.Contains("-hant") || s.Contains("-tw") || s.Contains("-hk") || s.Contains("-mo") ? "zh-TW" : "zh-CN";
            }
            for(int i=1;i<Codes.Length;i++) if(Codes[i].Split('-')[0]==s.Split('-')[0]) return Codes[i];
            return "en-US";
        }
        internal static void Select(string id) {
            int n=Array.IndexOf(Codes,id);
            if(n<0)throw new ArgumentException("Unsupported locale");
            index=n==0?Array.IndexOf(Codes,SystemId):n;
            Selected=id;
        }
        internal static string Label(int i) {return i==0?Get("auto"):rows["name"][i];}
        internal static string Get(string key) {return rows[key][index];}
    }
}
