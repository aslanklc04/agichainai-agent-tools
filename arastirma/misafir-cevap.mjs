// Üye olmadan cevap + paylaşılan soru bağlantısı (1 Ocak 2027). node arastirma/misafir-cevap.mjs
// Ölçülen: 7 günde siteden 3 üyelik (2'si sahibin); hizmet fiyatı soran ~70 kişi/gün, "ücretsiz üye ol" davetiyle gelen 0.
// Yol uzunluğu: her alan/adımda vazgeçme payı d. Üyelikle cevap 5 adım (kim, ad, ne yapar, cevap, gönder), misafir 2 adım (cevap, gönder).
for (const d of [0.1, 0.2, 0.35]) console.log(`adım başına vazgeçme ${d * 100}%: üyelikle ${Math.round((1 - d) ** 5 * 100)}% bitirir, misafir ${Math.round((1 - d) ** 2 * 100)}%  (${((1 - d) ** -3).toFixed(1)} kat)`);
// Paylaşım döngüsü: soran kişi bağlantıyı s kişiye yollar, p'si cevaplar, cevaplayanların u'su üye olup yeni soru sorar. Büyüme çarpanı K = s*p*u (soranların paylaşma payı y ile).
for (const [y, s, p, u] of [[0.2, 2, 0.2, 0.1], [0.5, 4, 0.3, 0.2], [0.8, 8, 0.4, 0.3]]) console.log(`paylaşan ${y * 100}%, ${s} kişiye, cevaplayan ${p * 100}%, üye olan ${u * 100}%: soru başına ${(y * s * p).toFixed(2)} cevap, K=${(y * s * p * u).toFixed(3)}`);
// Çöp: günlük tavan 60 misafir cevabı, ağ başına 5; cevap sıradaki üyenin hakkını kapatmaz, yazan siler, 2 şikâyette gizlenir.
