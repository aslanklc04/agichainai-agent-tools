// Depolama okuma ölçümü (28 Aralık 2026). Cloudflare'in ücretsiz planı günde 5 milyon satır okuma verir; dolunca depolar hata döndürür.
// Yalnız işlem adı ve satır sayısı tutulur (bellekte); istek içeriği, anahtar ve kimlik tutulmaz.
export function olcekle(sql, simdi = Date.now()) {
  const o = { basla: simdi, is: "start", T: {}, B: [] };
  const topla = () => { for (const [is, c] of o.B) { const t = (o.T[is] ||= { calls: 0, rowsRead: 0, rowsWritten: 0 }); t.rowsRead += Number(c?.rowsRead) || 0; t.rowsWritten += Number(c?.rowsWritten) || 0; } o.B = []; };
  return {
    exec(q, ...a) { const c = sql.exec(q, ...a); o.B.push([o.is, c]); if (o.B.length > 200) { const son = o.B.pop(); topla(); o.B.push(son); } return c; },
    get databaseSize() { return sql.databaseSize; },
    basla(is) { topla(); o.is = String(is).slice(0, 30); (o.T[o.is] ||= { calls: 0, rowsRead: 0, rowsWritten: 0 }).calls++; },
    rapor() { topla(); const L = Object.entries(o.T).sort((a, b) => b[1].rowsRead - a[1].rowsRead).slice(0, 15); return { since: new Date(o.basla).toISOString(), rowsRead: Object.values(o.T).reduce((t, x) => t + x.rowsRead, 0), byWork: Object.fromEntries(L) }; },
  };
}
