# SQLite (Windows yerleşik winsqlite3) ve Kimlik Bilgisi Yöneticisi
function Initialize-Sqlite([string]$Kutuphane = 'winsqlite3') {
    if ('TemizlikSqlite' -as [type]) { return }
    $kod = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class TemizlikSqlite {
    const string L = "__LIB__";
    [DllImport(L)] static extern int sqlite3_open_v2(byte[] file, out IntPtr db, int flags, IntPtr vfs);
    [DllImport(L)] static extern int sqlite3_close(IntPtr db);
    [DllImport(L)] static extern int sqlite3_busy_timeout(IntPtr db, int ms);
    [DllImport(L)] static extern int sqlite3_prepare_v2(IntPtr db, byte[] sql, int n, out IntPtr st, IntPtr tail);
    [DllImport(L)] static extern int sqlite3_bind_text(IntPtr st, int i, byte[] v, int n, IntPtr d);
    [DllImport(L)] static extern int sqlite3_step(IntPtr st);
    [DllImport(L)] static extern int sqlite3_column_count(IntPtr st);
    [DllImport(L)] static extern IntPtr sqlite3_column_text(IntPtr st, int i);
    [DllImport(L)] static extern int sqlite3_column_bytes(IntPtr st, int i);
    [DllImport(L)] static extern int sqlite3_finalize(IntPtr st);
    [DllImport(L)] static extern IntPtr sqlite3_errmsg(IntPtr db);

    static byte[] U(string s) { return Encoding.UTF8.GetBytes(s + "\0"); }
    static string Err(IntPtr db) {
        IntPtr p = sqlite3_errmsg(db); int n = 0;
        while (Marshal.ReadByte(p, n) != 0) n++;
        byte[] b = new byte[n]; Marshal.Copy(p, b, 0, n);
        return Encoding.UTF8.GetString(b);
    }
    static List<string[]> Run(IntPtr db, string sql, string[] args) {
        IntPtr st;
        if (sqlite3_prepare_v2(db, U(sql), -1, out st, IntPtr.Zero) != 0) throw new Exception(Err(db));
        try {
            for (int i = 0; args != null && i < args.Length; i++)
                if (sqlite3_bind_text(st, i + 1, U(args[i]), -1, new IntPtr(-1)) != 0) throw new Exception(Err(db));
            var rows = new List<string[]>();
            int rc;
            while ((rc = sqlite3_step(st)) == 100) {
                var row = new string[sqlite3_column_count(st)];
                for (int c = 0; c < row.Length; c++) {
                    IntPtr p = sqlite3_column_text(st, c);
                    byte[] b = new byte[p == IntPtr.Zero ? 0 : sqlite3_column_bytes(st, c)];
                    if (b.Length > 0) Marshal.Copy(p, b, 0, b.Length);
                    row[c] = Encoding.UTF8.GetString(b);
                }
                rows.Add(row);
            }
            if (rc != 101) throw new Exception(Err(db));
            return rows;
        } finally { sqlite3_finalize(st); }
    }
    static IntPtr Open(string file) {
        IntPtr db;
        int rc = sqlite3_open_v2(U(file), out db, 2, IntPtr.Zero); // okuma-yazma, yeni dosya yok
        if (rc != 0) { sqlite3_close(db); throw new Exception("Veritabanı açılamadı: " + rc); }
        sqlite3_busy_timeout(db, 3000);
        return db;
    }
    public static string[][] Query(string file, string sql, string[] args) {
        IntPtr db = Open(file);
        try { return Run(db, sql, args).ToArray(); } finally { sqlite3_close(db); }
    }
    // Tek işlem; güvenli silme
    public static void Delete(string file, string[] sqls, string[] args) {
        IntPtr db = Open(file);
        try {
            Run(db, "PRAGMA secure_delete=ON", null);
            Run(db, "BEGIN IMMEDIATE", null);
            try {
                for (int i = 0; i < sqls.Length; i++) Run(db, sqls[i], new string[] { args[i] });
                Run(db, "COMMIT", null);
            } catch { Run(db, "ROLLBACK", null); throw; }
            Run(db, "PRAGMA wal_checkpoint(TRUNCATE)", null);
        } finally { sqlite3_close(db); }
    }
}
'@
    Add-Type -TypeDefinition $kod.Replace('__LIB__', $Kutuphane)
}

function Initialize-Kimlik {
    if ('TemizlikKimlik' -as [type]) { return }
    Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;

public static class TemizlikKimlik {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct CREDENTIAL {
        public int Flags; public int Type; public IntPtr TargetName; public IntPtr Comment;
        public long LastWritten; public int CredentialBlobSize; public IntPtr CredentialBlob;
        public int Persist; public int AttributeCount; public IntPtr Attributes;
        public IntPtr TargetAlias; public IntPtr UserName;
    }
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredEnumerateW(string filter, int flags, out int count, out IntPtr creds);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredDeleteW(string target, int type, int flags);
    [DllImport("advapi32.dll")] static extern void CredFree(IntPtr p);

    // Parolalar okunmaz: yalnızca hedef, tür, kullanıcı
    public static string[][] List() {
        int n; IntPtr p;
        if (!CredEnumerateW(null, 0, out n, out p)) {
            int e = Marshal.GetLastWin32Error();
            if (e == 1168) return new string[0][];
            throw new Win32Exception(e);
        }
        try {
            var list = new List<string[]>();
            for (int i = 0; i < n; i++) {
                var c = (CREDENTIAL)Marshal.PtrToStructure(Marshal.ReadIntPtr(p, i * IntPtr.Size), typeof(CREDENTIAL));
                list.Add(new string[] { Marshal.PtrToStringUni(c.TargetName), c.Type.ToString(), Marshal.PtrToStringUni(c.UserName) });
            }
            return list.ToArray();
        } finally { CredFree(p); }
    }
    public static void Delete(string target, int type) {
        if (!CredDeleteW(target, type, 0)) throw new Win32Exception(Marshal.GetLastWin32Error());
    }
}
'@
}
