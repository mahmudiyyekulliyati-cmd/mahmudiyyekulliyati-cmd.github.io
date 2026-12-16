/* =====================================================================
   YAZILAR VE MÜZÂKERE (yönetici yazıları + üye yorumları)
   ---------------------------------------------------------------------
   Çalışma şekilleri:
   - TOPLULUK_API doluysa → gerçek üyelik ve yorumlar (Cloudflare Worker + D1,
     sunucu kodu: cloudflare/topluluk-worker.js).
   - Boşsa ve site yerelde açılmışsa (localhost / dosya) → DENEME MODU:
     veriler sadece o tarayıcıda saklanır, tasarımı görmek içindir.
   - Boşsa ve site yayındaysa → bölüm gizlenir.
   Kurulum adımları: YAYIN-REHBERI.md → "Yazılar ve yorumlar bölümünü açmak".
   ===================================================================== */
// Sohbet odaları: yeni oda eklemek için bu listeye satır eklemeniz yeterlidir
// (kimlik küçük harf, rakam ve tire içermeli; örn. 'hatim').
const SOHBET_ODALARI = [
  {id:'genel', ad:'Genel Sohbet', aciklama:'Selâmlaşma ve hayırlı sohbetler'},
  {id:'dua', ad:'Duâ İstekleri', aciklama:'Duâ isteyin, kardeşleriniz için duâ edin'},
  {id:'vird', ad:'Vird Arkadaşlığı', aciklama:'Birlikte vird, hatim ve zikir takibi'},
  {id:'soru', ad:'Soru & Cevap', aciklama:'Site ve virdlerle ilgili sorular (fetvâ yerine geçmez)'},
];
// Sesli sohbet odaları (en fazla SES_AZAMI kişi). Yeni oda için satır eklemek yeterlidir.
const SESLI_ODALAR = [
  {id:'sesli-sohbet', ad:'Sesli Sohbet', aciklama:'Kardeşlerinizle sesli sohbet edin'},
  {id:'sesli-zikir', ad:'Sesli Zikir & Hatim', aciklama:'Birlikte zikir, tesbîhât ve hatim'},
  {id:'sesli-ders', ad:'Sesli Ders Halkası', aciklama:'Kitap okuma ve müzâkere'},
];
const Topluluk = (()=>{
  const SES_AZAMI = 8;
  const SES_AKTIF_MS = 60000;      // bu süre içinde nabız atmayan katılımcı odada sayılmaz
  let sesli = null;                // aktif sesli oda durumu
  const YORUM_AZAMI = 2000;
  const ETIKETLER = ['Yazı','Duyuru','Hatırlatma','Soru-Cevap'];

  let arka = null;          // seçili altyapı (bulut / demo)
  let hazirlaniyor = null;
  let kullanici = null;     // {uid, isim, eposta, yonetici, dogrulandi}
  let ayarlar = {yorumOnayi:false};
  let gorunum = null;       // {tur:'liste'} | {tur:'yazi', id}
  let dinleyiciler = [];
  const MESAJ_AZAMI = 500;
  let sonMesajZamani = 0;
  let gorulduZamanlayici = null;

  /* ---------------- yardımcılar ---------------- */
  function mod(){
    if(typeof TOPLULUK_API !== 'undefined' && TOPLULUK_API) return 'bulut';
    if(location.protocol==='file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return 'demo';
    return 'kapali';
  }
  function acikMi(){ return mod()!=='kapali'; }
  function temizle(){ dinleyiciler.forEach(f=>{ try{ f(); }catch(e){} }); dinleyiciler = []; sesliAyril(true); }
  function esc(s){ return escapeHtml(s==null ? '' : s); }
  function icerik(){ return document.getElementById('content'); }
  function hataMesaji(e){
    const k = (e && (e.code || e.message)) || '';
    const tablo = {
      'auth/invalid-email':'E-posta adresi geçersiz.',
      'auth/missing-password':'Lütfen şifrenizi yazın.',
      'auth/weak-password':'Şifre en az 8 karakter olmalı.',
      'auth/email-already-in-use':'Bu e-posta ile zaten bir hesap var. "Giriş yap" sekmesini kullanın.',
      'auth/invalid-credential':'E-posta veya şifre hatalı.',
      'auth/wrong-password':'E-posta veya şifre hatalı.',
      'auth/user-not-found':'Bu e-posta ile kayıtlı hesap bulunamadı.',
      'auth/too-many-requests':'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.',
      'auth/popup-closed-by-user':'Giriş penceresi kapatıldı.',
      'auth/popup-blocked':'Tarayıcı giriş penceresini engelledi. Açılır pencerelere izin verip tekrar deneyin.',
      'auth/requires-recent-login':'Güvenlik için önce çıkış yapıp tekrar giriş yapmanız, ardından bu işlemi tekrarlamanız gerekiyor.',
      'auth/network-request-failed':'İnternet bağlantısı kurulamadı.',
      'permission-denied':'Bu işlem için yetkiniz yok.',
      'cok-fazla':'Çok sık işlem yaptınız. Lütfen biraz bekleyip tekrar deneyin.',
      'robot-dogrulama':'Robot doğrulaması tamamlanamadı. Kutucuğu işaretleyip tekrar deneyin.',
      'kod-gecersiz':'Kod hatalı veya süresi dolmuş. Yeni kod isteyip tekrar deneyin.',
      'eposta-kapali':'E-posta gönderimi şu an kullanılamıyor. Lütfen İletişim sayfasından yönetime yazın.',
      'eposta-gonderilemedi':'E-posta gönderilemedi. Lütfen biraz sonra tekrar deneyin.',
      'isim-yasak':'Bu isim, yönetim ile karıştırılabileceği için kullanılamaz.',
      'isim-kisa':'Lütfen en az 2 harfli bir isim yazın.',
      'engelli':'Hesabınız kurallara aykırı kullanım nedeniyle durdurulmuştur.',
      'dogrulanmamis':'Önce e-posta adresinizi doğrulayın.',
      'giris-gerek':'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.',
      'oda-dolu':'Oda şu an dolu. Biraz sonra tekrar deneyin.',
      'odada-degil':'Odadan düşmüş görünüyorsunuz. Sayfayı yenileyip tekrar katılın.',
      'resim-gecersiz':'Resim yüklenemedi. Daha küçük bir resim deneyin.',
      'cok-buyuk':'Gönderilen veri çok büyük.',
      'bulunamadi':'Aradığınız içerik bulunamadı.',
      'sunucu':'Sunucuda bir hata oluştu. Lütfen biraz sonra tekrar deneyin.',
      'veritabani-yok':'Topluluk sunucusu henüz kurulmadı.',
      'yasakli-icerik':'Yazdığınız metin uygunsuz ifade içerdiği için gönderilmedi. Lütfen edebe uygun bir dil kullanın.',
      'baglanti-yasak':'Güvenlik için bağlantı, web adresi ve e-posta adresi paylaşılamaz.',
      'telefon-yasak':'Güvenliğiniz için telefon numarası paylaşılamaz.',
      'cok-hizli':'Form çok hızlı gönderildi. Lütfen birkaç saniye bekleyip tekrar deneyin.',
      'kvkk-onay':'Göndermek için Aydınlatma Metni onay kutusunu işaretleyin.',
    };
    for(const anahtar in tablo){ if(k.includes(anahtar)) return tablo[anahtar]; }
    return 'Bir hata oluştu. Lütfen tekrar deneyin.';
  }
  function tarihYaz(t){
    if(!t) return 'az önce';
    const d = t instanceof Date ? t : new Date(t);
    const fark = (Date.now() - d.getTime())/1000;
    if(fark < 60) return 'az önce';
    if(fark < 3600) return Math.floor(fark/60)+' dakika önce';
    if(fark < 86400) return Math.floor(fark/3600)+' saat önce';
    if(fark < 172800) return 'dün';
    if(fark < 604800) return Math.floor(fark/86400)+' gün önce';
    return `${d.getDate()} ${MILADI_AYLAR[d.getMonth()]} ${d.getFullYear()}`;
  }
  function tamTarih(t){
    if(!t) return '';
    const d = t instanceof Date ? t : new Date(t);
    return `${d.getDate()} ${MILADI_AYLAR[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  }
  // Yönetici yazıları: paragraflar, satır sonları, **kalın** ve bağlantılar desteklenir.
  function yaziBicimle(metin){
    return String(metin||'').split(/\n{2,}/).map(p=>{
      let h = esc(p.trim());
      h = h.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
      h = h.replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener nofollow">$1</a>');
      return h ? `<p>${h.replace(/\n/g,'<br>')}</p>` : '';
    }).join('');
  }
  // Üye yorumları: yalnızca düz metin ve satır sonları (bağlantı yok — istenmeyen reklamı önler).
  function yorumBicimle(metin){
    return String(metin||'').split(/\n{2,}/).map(p=>`<p>${esc(p.trim()).replace(/\n/g,'<br>')}</p>`).join('');
  }
  function ozet(metin, n){
    const t = String(metin||'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
    return t.length > n ? t.slice(0, n).replace(/\s\S*$/,'') + '…' : t;
  }
  // Veritabanı kurallarıyla aynı: üyeler yönetici izlenimi veren isim alamaz.
  function isimYasak(isim){ return !(kullanici && kullanici.yonetici) && /(y[oö]net|admin|moderat|site sahib)/.test(String(isim||'').toLocaleLowerCase('tr')); }
  const ISIM_YASAK_MESAJ = 'Bu isim, yönetim ile karıştırılabileceği için kullanılamaz.';
  const yetkili = ()=> !!(kullanici && (kullanici.yonetici || kullanici.moderator));
  function rolRozeti(u){ return u && u.yonetici ? ' <span class="tp-rozet tp-rozet-yonetici">Yönetici</span>' : u && u.moderator ? ' <span class="tp-rozet tp-rozet-moderator">Moderatör</span>' : ''; }
  function basHarf(isim){ return esc((String(isim||'?').trim()[0] || '?').toLocaleUpperCase('tr')); }

  /* ---------------- altyapı: BULUT (Cloudflare Worker + D1) ----------------
     Sunucu kodu: cloudflare/topluluk-worker.js. Canlı dinleme yerine aralıklı sorgu kullanılır;
     sekme arka plandayken sorgular durur (sesli odadayken hariç). */
  function bulutArka(){
    const API = String(TOPLULUK_API).replace(/\/+$/,'');
    const ANAHTAR = 'em_oturum';
    let token = hafizaOku(ANAHTAR, null);
    let oturumCb = null, durum = {};
    const tarih = (t)=> t ? new Date(t) : null;
    function tokenYaz(t){ token = t || null; hafizaYaz(ANAHTAR, token); }
    function yay(u){ if(oturumCb) oturumCb(u || null); }
    async function istek(yontem, yol, govde, secenek){
      const h = {};
      if(token) h.Authorization = 'Bearer ' + token;
      if(govde !== undefined) h['Content-Type'] = 'application/json';
      let r;
      try{ r = await fetch(API + yol, { method:yontem, headers:h, body: govde!==undefined ? JSON.stringify(govde) : undefined, keepalive: !!(secenek && secenek.keepalive) }); }
      catch(e){ throw {code:'auth/network-request-failed'}; }
      let d = {}; try{ d = await r.json(); }catch(e){}
      if(!r.ok){
        if(r.status===401 && token){ tokenYaz(null); yay(null); }
        throw {code: d.hata || ('http-'+r.status)};
      }
      return d;
    }
    // Aralıklı sorgu: kapatma fonksiyonu döner. «hemen(anahtar)» ile beklemeden yenilenir.
    const tetikler = new Map();
    function yokla(anahtar, getir, aralik, cb, hata, arkaPlanda){
      let kapali = false, zz = null, hataVar = false, calisiyor = false;
      const tur = async ()=>{
        clearTimeout(zz);
        if(kapali) return;
        if(!arkaPlanda && document.visibilityState==='hidden'){ zz = setTimeout(tur, 1500); return; }
        if(calisiyor){ zz = setTimeout(tur, 300); return; }
        calisiyor = true;
        try{ const v = await getir(); if(!kapali) cb(v); hataVar = false; }
        catch(e){ if(!hataVar && hata) hata(e); hataVar = true; }
        calisiyor = false;
        if(!kapali) zz = setTimeout(tur, typeof aralik==='function' ? aralik() : aralik);
      };
      if(!tetikler.has(anahtar)) tetikler.set(anahtar, new Set());
      tetikler.get(anahtar).add(tur);
      tur();
      return ()=>{ kapali = true; clearTimeout(zz); const s = tetikler.get(anahtar); if(s) s.delete(tur); };
    }
    function hemen(anahtar){ const s = tetikler.get(anahtar); if(s) s.forEach(f=> setTimeout(f, 0)); }
    // Kısa süreli paylaşılan sorgular (aynı anda gelen istekler tek istek olur)
    const onbellek = new Map();
    function paylasimli(anahtar, sure, getir){
      const o = onbellek.get(anahtar);
      if(o && Date.now() - o.zaman < sure) return o.soz;
      const soz = getir().catch(e=>{ onbellek.delete(anahtar); throw e; });
      onbellek.set(anahtar, {zaman:Date.now(), soz});
      return soz;
    }
    const yorumSayilari = {};
    const yaziCevir = (y)=> ({...y, tarih:tarih(y.tarih), duzenlendi:tarih(y.duzenlendi)});
    const kokYol = (kok, id)=> `/api/${kok}/${encodeURIComponent(id)}`;

    // Sesli oda: oda başına tek sorgu (katılımcılar + bana gelen sinyaller)
    const sesOdalari = new Map();   // odaId → {katilimciAbone:Set, sinyalAbone:Set, kapat, icerde}
    function sesOda(odaId){
      let o = sesOdalari.get(odaId);
      if(o) return o;
      o = { katilimciAbone:new Set(), sinyalAbone:new Set(), kapat:null, icerde:false, hataAbone:new Set() };
      sesOdalari.set(odaId, o);
      o.kapat = yokla('ses:'+odaId, ()=> istek('GET', '/api/ses/'+encodeURIComponent(odaId)), ()=> o.icerde ? 1500 : 5000, d=>{
        const k = (d.katilimcilar||[]).map(x=>({...x, giris:tarih(x.giris), sonGorulme:tarih(x.sonGorulme)}));
        o.katilimciAbone.forEach(f=> f(k));
        const s = (d.sinyaller||[]).map(x=>({...x, tarih:tarih(x.tarih)}));
        if(s.length) o.sinyalAbone.forEach(f=> f(s));
      }, e=> o.hataAbone.forEach(f=> f(e)), true);
      return o;
    }
    function sesOdaBirak(odaId){
      const o = sesOdalari.get(odaId);
      if(o && !o.katilimciAbone.size && !o.sinyalAbone.size){ o.kapat(); sesOdalari.delete(odaId); }
    }

    return {
      tur:'bulut',
      async ayarlarGetir(){
        durum = await istek('GET', '/api/durum');
        if(!durum.uye && token) tokenYaz(null);
        return durum.ayarlar || {yorumOnayi:false};
      },
      // Site anahtarı varsa kutu her zaman gösterilir; sunucuda gizli anahtar yoksa jeton yok sayılır
      robotKorumasi(){ return !!(typeof TURNSTILE_SITE_ANAHTARI!=='undefined' && TURNSTILE_SITE_ANAHTARI); },
      epostaAcik(){ return !!durum.eposta; },
      oturumDinle(cb){ oturumCb = cb; cb(durum.uye || null); },
      async girisEposta(e, p){ const d = await istek('POST', '/api/giris', {eposta:e, sifre:p}); tokenYaz(d.token); yay(d.uye); },
      async kayitEposta(isim, e, p, robot){ const d = await istek('POST', '/api/kayit', {isim, eposta:e, sifre:p, robot}); tokenYaz(d.token); yay(d.uye); return d.uye; },
      sifreSifirla(e, robot){ return istek('POST', '/api/sifre-sifirla', {eposta:e, robot}); },
      async sifreYenile(e, kod, sifre){ const d = await istek('POST', '/api/sifre-yenile', {eposta:e, kod, sifre}); tokenYaz(d.token); yay(d.uye); },
      dogrulamaGonder(){ return istek('POST', '/api/dogrulama-gonder', {}); },
      async dogrula(kod){ const d = await istek('POST', '/api/dogrula', {kod}); yay(d.uye); },
      async dogrulamaYenile(){ const d = await istek('GET', '/api/durum'); durum = d; yay(d.uye); },
      async isimDegistir(isim){ const d = await istek('PUT', '/api/profil', {isim}); yay(d.uye); },
      async cikis(){ try{ await istek('POST', '/api/cikis', {}); }catch(_){} tokenYaz(null); yay(null); },
      async hesabiSil(){ await istek('DELETE', '/api/hesap'); tokenYaz(null); yay(null); },
      ayarKaydet(o){ return istek('PUT', '/api/ayarlar', o); },
      yazilariDinle(cb, hata){
        return yokla('yazilar', ()=> istek('GET', '/api/yazilar'), 90000, d=>{
          d.yazilar.forEach(y=> yorumSayilari['yazilar|'+y.id] = y.yorumSayisi);
          cb(d.yazilar.map(yaziCevir));
        }, hata);
      },
      async sonYazi(){ const d = await paylasimli('sonyazi', 60000, ()=> istek('GET', '/api/yazilar?limit=1')); return d.yazilar[0] ? yaziCevir(d.yazilar[0]) : null; },
      async yaziGetir(id){ const d = await istek('GET', kokYol('yazilar', id)); return d.yazi ? yaziCevir(d.yazi) : null; },
      async yaziEkle(o){ const d = await istek('POST', '/api/yazilar', o); hemen('yazilar'); return d.id; },
      async yaziGuncelle(id, o){ await istek('PUT', kokYol('yazilar', id), o); hemen('yazilar'); },
      async yaziSil(id){ await istek('DELETE', kokYol('yazilar', id)); hemen('yazilar'); },
      async yaziPlani(){ return (await istek('GET', '/api/yazi-plani')).yazilar.map(y=>({...y, zaman:tarih(y.zaman)})); },
      yaziPlanla(l){ return istek('POST', '/api/yazi-plani', {yazilar:l}); },
      yaziPlaniSil(id){ return istek('DELETE', '/api/yazi-plani/'+encodeURIComponent(id)); },
      yorumlariDinle(yaziId, cb, hata, kok='yazilar'){
        return yokla('yorum:'+kok+'|'+yaziId, ()=> istek('GET', kokYol(kok, yaziId)+'/yorumlar'), 30000,
          d=> cb(d.yorumlar.map(c=>({...c, tarih:tarih(c.tarih)}))), hata);
      },
      async yorumSayisi(yaziId, kok='yazilar'){ const n = yorumSayilari[kok+'|'+yaziId]; return n==null ? null : n; },
      async yorumEkle(yaziId, metin, kok='yazilar'){ await istek('POST', kokYol(kok, yaziId)+'/yorumlar', {metin}); hemen('yorum:'+kok+'|'+yaziId); },
      async yorumDurum(yaziId, yorumId, d, kok='yazilar'){ await istek('PATCH', kokYol(kok, yaziId)+'/yorumlar/'+encodeURIComponent(yorumId), {durum:d}); hemen('yorum:'+kok+'|'+yaziId); },
      async yorumSil(yaziId, yorumId, kok='yazilar'){ await istek('DELETE', kokYol(kok, yaziId)+'/yorumlar/'+encodeURIComponent(yorumId)); hemen('yorum:'+kok+'|'+yaziId); },
      yorumBildir(yaziId, yorumId, neden, kok='yazilar'){ return istek('POST', kokYol(kok, yaziId)+'/yorumlar/'+encodeURIComponent(yorumId)+'/bildir', {neden}); },
      async tesekkurDurumu(yaziId, kok='yazilar'){ try{ return await istek('GET', kokYol(kok, yaziId)+'/tesekkur'); }catch(e){ return {sayi:0, benim:false}; } },
      tesekkurDegistir(yaziId, benim, kok='yazilar'){ return istek('POST', kokYol(kok, yaziId)+'/tesekkur', {}); },
      async bildirimleriGetir(){
        const d = await istek('GET', '/api/bildirimler');
        return d.bildirimler.map(b=>({ id:b.id, yaziId: b.kok==='yazilar' ? b.hedef : null, resimId: b.kok==='resimler' ? b.hedef : null,
          odaId:b.oda_id, yorumId:b.yorum_id, mesajId:b.mesaj_id, neden:b.neden, tarih:tarih(b.tarih),
          hedefMetin:b.hedef_metin, hedefIsim:b.hedef_isim, hedefUid:b.hedef_uid, gizlendi:!!b.gizlendi, sikayetSayisi:b.sikayet_sayisi||1 }));
      },
      bildirimSil(id){ return istek('DELETE', '/api/bildirimler/'+encodeURIComponent(id)); },
      uyeEngelle(uid, engel){ return istek('POST', '/api/uyeler/'+encodeURIComponent(uid)+'/engel', {engel:!!engel}); },
      rolDegistir(uid, moderator){ return istek('POST', '/api/uyeler/'+encodeURIComponent(uid)+'/rol', {moderator:!!moderator}); },
      async yetkililer(){ return (await istek('GET', '/api/yetkililer')).uyeler.map(u=>({...u, yonetici:!!u.yonetici, moderator:!!u.moderator, engelli:!!u.engelli})); },
      async yasakliGetir(){ return (await istek('GET', '/api/yasakli')).kelimeler; },
      yasakliKaydet(kelimeler){ return istek('PUT', '/api/yasakli', {kelimeler}); },
      async iletisimListe(){ return (await istek('GET', '/api/iletisim')).mesajlar.map(m=>({...m, tarih:tarih(m.tarih)})); },
      iletisimSil(id){ return istek('DELETE', '/api/iletisim/'+encodeURIComponent(id)); },
      iletisimGonder(o){ return istek('POST', '/api/iletisim', o); },
      async mesajGeriAl(odaId, id){ await istek('POST', '/api/odalar/'+encodeURIComponent(odaId)+'/mesajlar/'+encodeURIComponent(id)+'/geri', {}); hemen('oda:'+odaId); },
      yedekIndir(){ return istek('GET', '/api/yedek'); },
      yedekAl(){ return istek('POST', '/api/yedek/simdi', {}); },
      resimleriDinle(cb, hata){
        return yokla('resimler', ()=> istek('GET', '/api/resimler'), 120000, d=>{
          d.resimler.forEach(r=> yorumSayilari['resimler|'+r.id] = r.yorumSayisi);
          cb(d.resimler.map(yaziCevir));
        }, hata);
      },
      async sonResim(){ const d = await paylasimli('sonresim', 60000, ()=> istek('GET', '/api/resimler?limit=1')); return d.resimler[0] ? yaziCevir(d.resimler[0]) : null; },
      async resimGetir(id){ const d = await istek('GET', kokYol('resimler', id)); return d.resim ? yaziCevir(d.resim) : null; },
      async resimEkle(o){ const d = await istek('POST', '/api/resimler', {baslik:o.baslik, aciklama:o.aciklama, kucuk:o.kucuk, tam:o.tam, en:o.en, boy:o.boy}); hemen('resimler'); return d.id; },
      async resimGuncelle(id, o){ await istek('PUT', kokYol('resimler', id), {baslik:o.baslik, aciklama:o.aciklama}); hemen('resimler'); },
      async resimSil(id){ await istek('DELETE', kokYol('resimler', id)); hemen('resimler'); },
      async profilGetir(uid){ const d = await istek('GET', '/api/profil/'+encodeURIComponent(uid)); return d.profil ? {...d.profil, katilim:tarih(d.profil.katilim), sonGorulme:tarih(d.profil.sonGorulme)} : null; },
      async profilKaydet(o){ const d = await istek('PUT', '/api/profil', {isim:o.isim, hakkinda:o.hakkinda||'', sehir:o.sehir||''}); yay(d.uye); },
      async gorulduIsaretle(){ if(token){ try{ await istek('POST', '/api/goruldu', {}); }catch(_){} } },
      async cevrimiciSayisi(){ try{ return (await paylasimli('cevrimici', 60000, ()=> istek('GET', '/api/cevrimici'))).sayi; }catch(e){ return null; } },
      mesajlariDinle(odaId, cb, hata){
        const harita = new Map(); let son = 0, sonHareket = Date.now();
        const yol = '/api/odalar/'+encodeURIComponent(odaId)+'/mesajlar';
        return yokla('oda:'+odaId, ()=> istek('GET', yol + (son ? '?sonra='+son : '')), ()=> Date.now() - sonHareket < 120000 ? 4000 : 10000, d=>{
          let degisti = !son;
          d.mesajlar.forEach(m=>{
            son = Math.max(son, m.guncel || m.tarih || 0);
            if(m.silindi){ if(harita.delete(m.id)) degisti = true; }
            else { harita.set(m.id, {...m, tarih:tarih(m.tarih)}); degisti = true; }
          });
          if(d.mesajlar.length && son) sonHareket = Date.now();
          if(!son) son = d.simdi || 0;
          if(degisti) cb([...harita.values()].sort((a,b)=> a.tarih - b.tarih).slice(-150));
        }, hata);
      },
      async mesajGonder(odaId, metin){ await istek('POST', '/api/odalar/'+encodeURIComponent(odaId)+'/mesajlar', {metin}); hemen('oda:'+odaId); onbellek.delete('odaozet'); },
      async mesajSil(odaId, id){ await istek('DELETE', '/api/odalar/'+encodeURIComponent(odaId)+'/mesajlar/'+encodeURIComponent(id)); hemen('oda:'+odaId); },
      mesajBildir(odaId, mesajId, neden){ return istek('POST', '/api/odalar/'+encodeURIComponent(odaId)+'/mesajlar/'+encodeURIComponent(mesajId)+'/bildir', {neden}); },
      async odaOzeti(odaId){
        try{ const d = await paylasimli('odaozet', 20000, ()=> istek('GET', '/api/odalar/ozet')); const m = d.odalar[odaId]; return m ? {...m, tarih:tarih(m.tarih)} : null; }
        catch(e){ return null; }
      },
      ses: {
        tokenAl(){ return Promise.resolve(token); },
        async katil(odaId, oturum, sessiz){ await istek('POST', '/api/ses/'+encodeURIComponent(odaId)+'/katil', {oturum, sessiz:!!sessiz}); sesOda(odaId).icerde = true; hemen('ses:'+odaId); },
        nabiz(odaId, sessiz){ return istek('POST', '/api/ses/'+encodeURIComponent(odaId)+'/nabiz', {sessiz:!!sessiz}); },
        async ayril(odaId){
          const o = sesOdalari.get(odaId); if(o) o.icerde = false;
          try{ await istek('POST', '/api/ses/'+encodeURIComponent(odaId)+'/ayril', {}, {keepalive:true}); }catch(_){}
        },
        async cikar(odaId, uid){ await istek('POST', '/api/ses/'+encodeURIComponent(odaId)+'/cikar/'+encodeURIComponent(uid), {}); hemen('ses:'+odaId); },
        katilimcilariDinle(odaId, cb, hata){
          const o = sesOda(odaId); o.katilimciAbone.add(cb); if(hata) o.hataAbone.add(hata);
          hemen('ses:'+odaId);
          return ()=>{ o.katilimciAbone.delete(cb); if(hata) o.hataAbone.delete(hata); sesOdaBirak(odaId); };
        },
        async aktifSayisi(odaId){ try{ const d = await paylasimli('sesozet', 15000, ()=> istek('GET', '/api/ses/ozet')); return d.odalar[odaId] || 0; }catch(e){ return null; } },
        adaptor(odaId, oturum){
          let kuyruk = [], zz = null, bekleyenler = [];
          const gonder = async ()=>{
            zz = null;
            const l = kuyruk; kuyruk = []; const b = bekleyenler; bekleyenler = [];
            try{ await istek('POST', '/api/ses/'+encodeURIComponent(odaId)+'/sinyal', {sinyaller:l}); b.forEach(x=> x.coz()); }
            catch(e){ b.forEach(x=> x.red(e)); }
          };
          return {
            sinyalGonder(kime, hedefOturum, tur, veri){
              kuyruk.push({kime, hedefOturum, tur, veri, oturum});
              if(!zz) zz = setTimeout(gonder, tur==='aday' ? 250 : 0);
              return new Promise((coz, red)=> bekleyenler.push({coz, red}));
            },
            sinyalleriDinle(cb){
              const o = sesOda(odaId); o.sinyalAbone.add(cb);
              return ()=>{ o.sinyalAbone.delete(cb); sesOdaBirak(odaId); };
            },
            sinyalSil(){ return Promise.resolve(); },   // sunucu teslim ettiği sinyali kendisi siler
          };
        },
      },
    };
  }

  /* ---------------- altyapı: DENEME MODU (sadece bu tarayıcı) ---------------- */
  function demoArka(){
    const ANAHTAR = 'em_demo_topluluk', KUL = 'em_demo_kullanici';
    const oku = ()=>{
      let v = null; try{ v = JSON.parse(localStorage.getItem(ANAHTAR)); }catch(e){}
      if(!v){
        const t = Date.now();
        v = { ayarlar:{yorumOnayi:false}, bildirimler:[], tesekkur:{ornek:['demo-2','demo-3']},
          yazilar:[{ id:'ornek', etiket:'Duyuru', yazar:'Site Yönetimi', tarih:t-86400000*2,
            baslik:'Yazılar ve Müzâkere bölümüne hoş geldiniz',
            govde:'Bu bölümde site yönetimi zaman zaman duyurular, hatırlatmalar ve faydalı yazılar paylaşacaktır.\n\nÜye olan kardeşlerimiz yazıların altına yorum yazabilir, **«Allah razı olsun»** diyerek yazıya duâ ile karşılık verebilir.\n\nBu bir örnek yazıdır; deneme modunda yazdığınız her şey sadece bu tarayıcıda saklanır.' }],
          yorumlar:{ ornek:[
            {id:'y1', uid:'demo-2', isim:'Ahmet', metin:'Allah razı olsun, çok faydalı bir çalışma olmuş.', durum:'yayinda', tarih:t-86400000},
            {id:'y2', uid:'demo-3', isim:'Fatma', metin:'Âmîn. Günlük virdlerin tamamlanmasını sabırsızlıkla bekliyoruz.', durum:'yayinda', tarih:t-3600000*5},
          ]}
        };
        localStorage.setItem(ANAHTAR, JSON.stringify(v));
      }
      if(!v.mesajlar){
        const t = Date.now();
        v.mesajlar = {
          genel:[ {id:'m1', uid:'demo-2', isim:'Ahmet', metin:'Selâmün aleyküm kardeşler, hayırlı akşamlar.', tarih:t-3600000*3},
                  {id:'m2', uid:'demo-3', isim:'Fatma', metin:'Aleyküm selâm, hayırlı akşamlar. Bu gece Uyku virdini birlikte okuyalım inşâallah.', tarih:t-3600000*2} ],
          dua:[ {id:'m3', uid:'demo-2', isim:'Ahmet', metin:'Rahatsız olan annem için şifâ duâlarınızı rica ediyorum.', tarih:t-3600000*6} ],
        };
        v.profiller = v.profiller || {};
        localStorage.setItem(ANAHTAR, JSON.stringify(v));
      }
      return v;
    };
    const yaz = (v)=>{ localStorage.setItem(ANAHTAR, JSON.stringify(v)); abone.forEach(f=>f()); };
    let abone = [];
    const dinle = (f)=>{ abone.push(f); f(); return ()=>{ abone = abone.filter(x=>x!==f); }; };
    let oturumCb = null;
    const oturum = ()=>{ let k = null; try{ k = JSON.parse(localStorage.getItem(KUL)); }catch(e){} return k; };
    const oturumYay = ()=>{ if(oturumCb) oturumCb(oturum()); };
    const girisYap = (isim, eposta)=>{
      const k = { uid:'demo-'+aramaNormal(eposta||isim).replace(/[^a-z0-9]/g,''), isim:isim||'Deneme Üyesi', eposta:eposta||'', yonetici:false, dogrulandi:true };
      localStorage.setItem(KUL, JSON.stringify(k)); oturumYay();
    };
    const yeniId = ()=> Math.random().toString(36).slice(2,10);
    return {
      tur:'demo',
      oturumDinle(cb){ oturumCb = cb; oturumYay(); },
      async girisEposta(e){ if(!e) throw {code:'auth/invalid-email'}; girisYap(e.split('@')[0], e); },
      async kayitEposta(isim, e){ if(!e) throw {code:'auth/invalid-email'}; girisYap(isim, e); },
      async sifreSifirla(){},
      async dogrulamaGonder(){}, async dogrulamaYenile(){},
      async isimDegistir(isim){ const k = oturum(); k.isim = isim; localStorage.setItem(KUL, JSON.stringify(k)); oturumYay(); },
      async cikis(){ localStorage.removeItem(KUL); oturumYay(); },
      async hesabiSil(){ const k = oturum(); const v = oku(); Object.keys(v.yorumlar).forEach(y=> v.yorumlar[y] = v.yorumlar[y].filter(c=>c.uid!==k.uid)); yaz(v); localStorage.removeItem(KUL); oturumYay(); },
      yoneticiDene(acik){ const k = oturum(); if(!k) return; k.yonetici = acik; localStorage.setItem(KUL, JSON.stringify(k)); oturumYay(); },
      async ayarlarGetir(){ return oku().ayarlar; },
      async ayarKaydet(o){ const v = oku(); v.ayarlar = {...v.ayarlar, ...o}; yaz(v); },
      yazilariDinle(cb){ return dinle(()=> cb(oku().yazilar.slice().sort((a,b)=>b.tarih-a.tarih).map(y=>({...y, tarih:new Date(y.tarih), duzenlendi:y.duzenlendi?new Date(y.duzenlendi):null})))); },
      async sonYazi(){ const l = oku().yazilar.slice().sort((a,b)=>b.tarih-a.tarih); return l[0] ? {...l[0], tarih:new Date(l[0].tarih)} : null; },
      async yaziGetir(id){ const y = oku().yazilar.find(x=>x.id===id); return y ? {...y, tarih:new Date(y.tarih), duzenlendi:y.duzenlendi?new Date(y.duzenlendi):null} : null; },
      async yaziEkle(o){ const v = oku(); const id = yeniId(); v.yazilar.push({...o, id, tarih:Date.now()}); yaz(v); return id; },
      async yaziGuncelle(id, o){ const v = oku(); const y = v.yazilar.find(x=>x.id===id); Object.assign(y, o, {duzenlendi:Date.now()}); yaz(v); },
      async yaziSil(id){ const v = oku(); v.yazilar = v.yazilar.filter(x=>x.id!==id); delete v.yorumlar[id]; yaz(v); },
      yorumlariDinle(yaziId, cb){
        return dinle(()=>{
          const k = oturum();
          const l = (oku().yorumlar[yaziId]||[]).filter(c=> c.durum==='yayinda' || (k && (k.yonetici || c.uid===k.uid)));
          cb(l.map(c=>({...c, tarih:new Date(c.tarih)})));
        });
      },
      async yorumSayisi(yaziId){ return (oku().yorumlar[yaziId]||[]).filter(c=>c.durum==='yayinda').length; },
      async yorumEkle(yaziId, metin){ const v = oku(); const k = oturum(); (v.yorumlar[yaziId] = v.yorumlar[yaziId]||[]).push({id:yeniId(), uid:k.uid, isim:k.isim, metin, durum:v.ayarlar.yorumOnayi?'bekliyor':'yayinda', tarih:Date.now()}); yaz(v); },
      async yorumDurum(yaziId, yorumId, durum){ const v = oku(); const c = (v.yorumlar[yaziId]||[]).find(x=>x.id===yorumId); if(c) c.durum = durum; yaz(v); },
      async yorumSil(yaziId, yorumId){ const v = oku(); v.yorumlar[yaziId] = (v.yorumlar[yaziId]||[]).filter(x=>x.id!==yorumId); yaz(v); },
      async yorumBildir(yaziId, yorumId, neden){ const v = oku(); v.bildirimler.unshift({id:yeniId(), yaziId, yorumId, uid:oturum().uid, neden, tarih:Date.now()}); yaz(v); },
      async tesekkurDurumu(yaziId){ const l = oku().tesekkur[yaziId]||[]; const k = oturum(); return {sayi:l.length, benim: !!(k && l.includes(k.uid))}; },
      async tesekkurDegistir(yaziId, benim){ const v = oku(); const k = oturum(); let l = v.tesekkur[yaziId]||[]; l = benim ? l.filter(u=>u!==k.uid) : l.concat(k.uid); v.tesekkur[yaziId] = l; yaz(v); },
      async bildirimleriGetir(){ return oku().bildirimler.map(b=>({...b, tarih:new Date(b.tarih)})); },
      async bildirimSil(id){ const v = oku(); v.bildirimler = v.bildirimler.filter(b=>b.id!==id); yaz(v); },
      resimleriDinle(cb){ return dinle(()=> cb((oku().resimler||[]).slice().sort((a,b)=>b.tarih-a.tarih).map(r=>({...r, tam:undefined, tarih:new Date(r.tarih)})))); },
      async sonResim(){ const l = (oku().resimler||[]).slice().sort((a,b)=>b.tarih-a.tarih); return l[0] ? {...l[0], tarih:new Date(l[0].tarih)} : null; },
      async resimGetir(id){ const r = (oku().resimler||[]).find(x=>x.id===id); return r ? {...r, tarih:new Date(r.tarih), duzenlendi:r.duzenlendi?new Date(r.duzenlendi):null} : null; },
      async resimEkle(o){ const v = oku(); v.resimler = v.resimler||[]; const id = yeniId(); v.resimler.push({...o, id, yazar:'Site Yönetimi', tarih:Date.now()}); try{ yaz(v); }catch(e){ throw new Error('Deneme modunda tarayıcı hafızası doldu; daha küçük bir resim deneyin.'); } return id; },
      async resimGuncelle(id, o){ const v = oku(); const r = (v.resimler||[]).find(x=>x.id===id); Object.assign(r, {baslik:o.baslik, aciklama:o.aciklama, duzenlendi:Date.now()}); yaz(v); },
      async resimSil(id){ const v = oku(); v.resimler = (v.resimler||[]).filter(x=>x.id!==id); delete v.yorumlar[id]; delete v.tesekkur[id]; yaz(v); },
      async profilGetir(uid){
        const v = oku(); const k = oturum();
        const p = (v.profiller||{})[uid];
        if(p) return {uid, ...p, katilim:new Date(p.katilim), sonGorulme:new Date(p.sonGorulme||Date.now())};
        if(k && k.uid===uid) return {uid, isim:k.isim, hakkinda:'', sehir:'', katilim:new Date(), sonGorulme:new Date()};
        const ornek = {'demo-2':{isim:'Ahmet', hakkinda:'Günlük virdlerimi buradan takip ediyorum.', sehir:'Konya'}, 'demo-3':{isim:'Fatma', hakkinda:'', sehir:'İstanbul'}}[uid];
        return ornek ? {uid, ...ornek, katilim:new Date(Date.now()-86400000*30), sonGorulme:new Date(Date.now()-600000)} : null;
      },
      async profilKaydet(o){
        const v = oku(); const k = oturum(); v.profiller = v.profiller || {};
        const eski = v.profiller[k.uid] || {katilim:Date.now()};
        v.profiller[k.uid] = {...eski, isim:o.isim, hakkinda:o.hakkinda||'', sehir:o.sehir||'', sonGorulme:Date.now()};
        yaz(v);
        if(o.isim && o.isim!==k.isim){ k.isim = o.isim; localStorage.setItem(KUL, JSON.stringify(k)); oturumYay(); }
      },
      async gorulduIsaretle(){},
      async cevrimiciSayisi(){ return 3; },
      mesajlariDinle(odaId, cb){ return dinle(()=> cb(((oku().mesajlar||{})[odaId]||[]).slice(-100).map(m=>({...m, tarih:new Date(m.tarih)})))); },
      async mesajGonder(odaId, metin){ const v = oku(); const k = oturum(); (v.mesajlar[odaId] = v.mesajlar[odaId]||[]).push({id:yeniId(), uid:k.uid, isim:k.isim, metin, tarih:Date.now()}); yaz(v); },
      async mesajSil(odaId, id){ const v = oku(); v.mesajlar[odaId] = (v.mesajlar[odaId]||[]).filter(m=>m.id!==id); yaz(v); },
      async mesajBildir(odaId, mesajId, neden){ const v = oku(); v.bildirimler.unshift({id:yeniId(), odaId, mesajId, uid:oturum().uid, neden, tarih:Date.now()}); yaz(v); },
      async odaOzeti(odaId){ const l = (oku().mesajlar||{})[odaId] || []; const m = l[l.length-1]; return m ? {...m, tarih:new Date(m.tarih)} : null; },
    };
  }

  /* ---------------- hazırlık ---------------- */
  function hazirla(){
    if(arka) return Promise.resolve(arka);
    if(hazirlaniyor) return hazirlaniyor;
    hazirlaniyor = (async ()=>{
      if(mod()==='bulut') arka = bulutArka();
      else if(mod()==='demo') arka = demoArka();
      if(!arka) return null;
      ayarlar = await arka.ayarlarGetir();
      await new Promise(coz=>{
        let ilk = true;
        arka.oturumDinle(k=>{
          const onceki = JSON.stringify(kullanici);
          kullanici = k;
          if(k){
            arka.gorulduIsaretle();
            if(!gorulduZamanlayici) gorulduZamanlayici = setInterval(()=>{ if(kullanici && document.visibilityState==='visible') arka.gorulduIsaretle(); }, 120000);
          }
          if(ilk){ ilk = false; coz(); return; }
          if(onceki !== JSON.stringify(k)) yenidenCiz();
        });
      });
      return arka;
    })().catch(e=>{ hazirlaniyor = null; throw e; });
    return hazirlaniyor;
  }
  function yenidenCiz(){
    if(activeSection!=='yazilar' || !gorunum) return;
    if(gorunum.tur==='liste') renderListe(true);
    else if(gorunum.tur==='yazi') renderYazi(gorunum.id, true);
    else if(gorunum.tur==='resimler') renderResimler(true);
    else if(gorunum.tur==='resim') renderYazi(gorunum.id, true, 'resimler');
    else if(gorunum.tur==='sohbet') renderSohbetListe(true);
    else if(gorunum.tur==='oda') renderOda(gorunum.id, true);
    else if(gorunum.tur==='sesli'){ if(!sesli) renderSesliOda(gorunum.id, true); }
    else if(gorunum.tur==='profil') renderProfil(gorunum.id, true);
  }
  function yukleniyor(baslik){
    icerik().innerHTML = `<div class="crumb"><b>Yazılar</b></div><div class="tp-bos">${esc(baslik||'Yükleniyor…')}</div>${footerHtml()}`;
  }
  function baglantiHatasi(){
    icerik().innerHTML = `<div class="crumb"><b>Yazılar</b></div>
      <div class="empty-card"><div class="glyph">۞</div><h2>Bağlantı kurulamadı</h2><p>Yazılar şu an yüklenemedi. İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p></div>${footerHtml()}`;
  }

  /* ---------------- oturum çubuğu ---------------- */
  function oturumCubuguHtml(){
    const demoNot = arka && arka.tur==='demo' ? `<div class="tp-demo">
        <b>Deneme modu:</b> Topluluk sunucusu adresi girilmediği için bu bölüm sadece bu bilgisayarda örnek verilerle çalışıyor. Yayındaki sitede ziyaretçiler bunu görmez.
        ${kullanici ? `<label class="tp-demo-yonetici"><input type="checkbox" id="tpDemoYonetici" ${kullanici.yonetici?'checked':''}> Yönetici olarak dene</label>` : ''}
      </div>` : '';
    if(!kullanici){
      return `${demoNot}<div class="tp-oturum">
        <span>Yorum yazmak ve duâ ile karşılık vermek için üye olun.</span>
        <button class="tp-btn tp-btn-ana" data-tp="giris">Giriş yap / Üye ol</button>
      </div>`;
    }
    const dogrulama = (!kullanici.dogrulandi) ? (arka && arka.dogrula ? `<div class="tp-uyari">
        E-posta adresinizi doğrulamanız gerekiyor. <b>${esc(kullanici.eposta)}</b> adresine gönderilen 6 haneli kodu yazın:
        <form class="tp-kod-form" data-tp="kod-form"><input class="tp-kod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="Doğrulama kodu"><button type="submit" class="tp-btn tp-btn-ana">Doğrula</button></form>
        <button class="tp-link" data-tp="dogrulama-gonder">Kodu tekrar gönder</button> <span class="tp-kucuk">(gelen kutusunda yoksa «Spam/Gereksiz» klasörüne bakın)</span>
      </div>` : `<div class="tp-uyari">
        E-posta adresinizi doğrulamanız gerekiyor. ${esc(kullanici.eposta)} adresine gönderilen bağlantıya tıklayın.
        <button class="tp-link" data-tp="dogrulama-gonder">Tekrar gönder</button> · <button class="tp-link" data-tp="dogrulama-yenile">Doğruladım</button>
      </div>`) : '';
    return `${demoNot}<div class="tp-oturum">
        <span class="tp-avatar" aria-hidden="true">${basHarf(kullanici.isim)}</span>
        <span>Hoş geldiniz, <b>${esc(kullanici.isim)}</b>${rolRozeti(kullanici)}</span>
        <span class="tp-bosluk"></span>
        <button class="tp-btn" data-tp="hesabim">Hesabım</button>
      </div>${dogrulama}`;
  }
  function oturumCubuguBagla(){
    const k = icerik();
    k.querySelectorAll('[data-tp="giris"]').forEach(b=> b.onclick = ()=> girisPenceresi());
    k.querySelectorAll('[data-tp="hesabim"]').forEach(b=> b.onclick = ()=> hesabimPenceresi());
    k.querySelectorAll('[data-tp="dogrulama-gonder"]').forEach(b=> b.onclick = async ()=>{
      try{ await arka.dogrulamaGonder(); bildirimGoster(arka.dogrula ? 'Yeni kod e-postanıza gönderildi.' : 'Doğrulama e-postası gönderildi.'); }catch(e){ bildirimGoster(hataMesaji(e)); }
    });
    k.querySelectorAll('[data-tp="kod-form"]').forEach(f=> f.onsubmit = async (e)=>{
      e.preventDefault();
      const kod = f.querySelector('input').value.replace(/\D/g,'');
      if(kod.length !== 6){ bildirimGoster('Lütfen 6 haneli kodu yazın.'); return; }
      const btn = f.querySelector('button'); btn.disabled = true;
      try{ await arka.dogrula(kod); bildirimGoster('E-posta adresiniz doğrulandı. Hoş geldiniz!'); }
      catch(err){ bildirimGoster(hataMesaji(err)); }
      finally{ btn.disabled = false; }
    });
    k.querySelectorAll('[data-tp="dogrulama-yenile"]').forEach(b=> b.onclick = async ()=>{
      try{ await arka.dogrulamaYenile(); if(!kullanici.dogrulandi) bildirimGoster('Henüz doğrulanmamış görünüyor. E-postadaki bağlantıya tıkladığınızdan emin olun.'); }
      catch(e){ bildirimGoster(hataMesaji(e)); }
    });
    const dy = document.getElementById('tpDemoYonetici');
    if(dy) dy.onchange = ()=> arka.yoneticiDene(dy.checked);
  }

  /* ---------------- pencereler (giriş, hesabım) ---------------- */
  function pencere(baslik, govdeHtml){
    pencereKapat();
    const o = document.createElement('div');
    o.className = 'tp-pencere-arka'; o.id = 'tpPencere';
    o.innerHTML = `<div class="tp-pencere" role="dialog" aria-modal="true" aria-labelledby="tpPencereBaslik">
      <div class="tp-pencere-bas"><h3 id="tpPencereBaslik">${baslik}</h3><button class="modal-close" data-tp="kapat" aria-label="Kapat">✕</button></div>
      <div class="tp-pencere-govde">${govdeHtml}</div></div>`;
    document.body.appendChild(o);
    o.addEventListener('click', e=>{ if(e.target===o) pencereKapat(); });
    o.querySelector('[data-tp="kapat"]').onclick = pencereKapat;
    o.addEventListener('keydown', e=>{ if(e.key==='Escape') pencereKapat(); });
    const ilk = o.querySelector('input, button:not([data-tp="kapat"])'); if(ilk) ilk.focus();
    return o;
  }
  function pencereKapat(){ const o = document.getElementById('tpPencere'); if(o) o.remove(); }

  function girisPenceresi(sekme){
    sekme = sekme || 'giris';
    const govde = `
      <div class="tp-sekmeler" role="tablist">
        <button role="tab" class="${sekme==='giris'?'aktif':''}" data-sekme="giris" aria-selected="${sekme==='giris'}">Giriş yap</button>
        <button role="tab" class="${sekme==='kayit'?'aktif':''}" data-sekme="kayit" aria-selected="${sekme==='kayit'}">Üye ol</button>
      </div>
      <form class="tp-form" id="tpGirisForm" novalidate>
        ${sekme==='kayit' ? `<div class="form-field"><label for="tpIsim">Görünecek isminiz</label><input id="tpIsim" maxlength="40" autocomplete="nickname" placeholder="Örn. Ahmet K." required></div>` : ''}
        <div class="form-field"><label for="tpEposta">E-posta</label><input id="tpEposta" type="email" autocomplete="email" required></div>
        <div class="form-field"><label for="tpSifre">Şifre</label><input id="tpSifre" type="password" autocomplete="${sekme==='kayit'?'new-password':'current-password'}" ${sekme==='kayit'?'minlength="8" placeholder="En az 8 karakter"':''} required></div>
        ${sekme==='kayit' && arka.robotKorumasi && arka.robotKorumasi() ? `<div class="tp-robot" id="tpRobot"></div>` : ''}
        ${sekme==='kayit' ? `<label class="tp-onay"><input type="checkbox" id="tpKabul"> <span><a href="/gizlilik" data-tp="gizlilik">Gizlilik ve Kullanım Şartları</a>'nı ve yorum âdâbını okudum, kabul ediyorum.</span></label>` : ''}
        <div class="tp-hata" id="tpHata" role="alert"></div>
        <button type="submit" class="tp-btn tp-btn-ana tp-genis">${sekme==='kayit'?'Üye ol':'Giriş yap'}</button>
        ${sekme==='giris' ? `<button type="button" class="tp-link" data-tp="sifre">Şifremi unuttum</button>` : ''}
      </form>`;
    const o = pencere('Üyelik', govde);
    const hata = (m)=>{ o.querySelector('#tpHata').textContent = m; };
    o.querySelectorAll('[data-sekme]').forEach(b=> b.onclick = ()=> girisPenceresi(b.dataset.sekme));
    const robotKutu = o.querySelector('#tpRobot');
    if(robotKutu) robotYukle(robotKutu);
    const gz = o.querySelector('[data-tp="gizlilik"]'); if(gz) gz.onclick = ()=> pencereKapat();
    const sf = o.querySelector('[data-tp="sifre"]');
    if(sf) sf.onclick = async ()=>{
      const e = o.querySelector('#tpEposta').value.trim();
      if(arka.sifreYenile){ sifrePenceresi(e); return; }
      if(!e){ hata('Önce e-posta adresinizi yazın.'); return; }
      try{ await arka.sifreSifirla(e); hata(''); bildirimGoster('Şifre yenileme bağlantısı e-postanıza gönderildi.'); }catch(err){ hata(hataMesaji(err)); }
    };
    o.querySelector('#tpGirisForm').onsubmit = async (ev)=>{
      ev.preventDefault();
      const e = o.querySelector('#tpEposta').value.trim(), p = o.querySelector('#tpSifre').value;
      const btn = ev.target.querySelector('button[type="submit"]');
      try{
        btn.disabled = true;
        if(sekme==='kayit'){
          const isim = o.querySelector('#tpIsim').value.trim();
          if(isim.length < 2){ hata('Lütfen en az 2 harfli bir isim yazın.'); return; }
          if(isimYasak(isim)){ hata(ISIM_YASAK_MESAJ); return; }
          if(!o.querySelector('#tpKabul').checked){ hata('Üye olmak için Gizlilik ve Kullanım Şartları\'nı kabul etmelisiniz.'); return; }
          let robot = '';
          if(robotKutu){ robot = robotCevabi(robotKutu); if(!robot){ hata('Lütfen robot olmadığınızı doğrulayın.'); return; } }
          const yeni = await arka.kayitEposta(isim, e, p, robot);
          pencereKapat();
          bildirimGoster(yeni && !yeni.dogrulandi ? 'Üyeliğiniz oluşturuldu. E-postanıza gelen 6 haneli kodu sayfadaki kutuya yazın.' : 'Üyeliğiniz oluşturuldu. Hoş geldiniz!');
        } else {
          await arka.girisEposta(e, p);
          pencereKapat(); bildirimGoster('Giriş yapıldı.');
        }
      }catch(err){ hata(hataMesaji(err)); if(robotKutu) robotSifirla(robotKutu); }
      finally{ btn.disabled = false; }
    };
  }

  // Robot koruması (Cloudflare Turnstile): sadece gerektiğinde yüklenir
  let robotBetik = null;
  function robotYukle(kutu){
    if(!robotBetik){
      robotBetik = new Promise((coz, red)=>{
        const b = document.createElement('script');
        b.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        b.async = true; b.onload = coz; b.onerror = ()=>{ robotBetik = null; red(); };
        document.head.appendChild(b);
      });
    }
    robotBetik.then(()=>{ if(document.body.contains(kutu) && window.turnstile) kutu.dataset.kimlik = window.turnstile.render(kutu, { sitekey:TURNSTILE_SITE_ANAHTARI, language:'tr' }); })
      .catch(()=>{ kutu.textContent = 'Robot doğrulaması yüklenemedi; sayfayı yenileyin.'; });
  }
  function robotCevabi(kutu){ try{ return window.turnstile && kutu.dataset.kimlik ? window.turnstile.getResponse(kutu.dataset.kimlik) || '' : ''; }catch(e){ return ''; } }
  function robotSifirla(kutu){ try{ if(window.turnstile && kutu.dataset.kimlik) window.turnstile.reset(kutu.dataset.kimlik); }catch(e){} }

  // Şifre yenileme: e-postaya kod gönderilir, kod + yeni şifre ile yenilenir
  function sifrePenceresi(eposta){
    const robotVar = arka.robotKorumasi && arka.robotKorumasi();
    const govde = `
      <form class="tp-form" id="tpSifreForm1" novalidate>
        <p class="tp-kucuk">Üye olurken kullandığınız e-posta adresini yazın; size 6 haneli bir kod gönderelim.</p>
        <div class="form-field"><label for="tpSEposta">E-posta</label><input id="tpSEposta" type="email" autocomplete="email" value="${esc(eposta||'')}" required></div>
        ${robotVar ? '<div class="tp-robot" id="tpRobot2"></div>' : ''}
        <button type="submit" class="tp-btn tp-btn-ana tp-genis">Kod gönder</button>
      </form>
      <form class="tp-form" id="tpSifreForm2" novalidate hidden>
        <p class="tp-kucuk">E-postanıza gelen kodu ve yeni şifrenizi yazın. (Gelen kutusunda yoksa «Spam» klasörüne bakın.)</p>
        <div class="form-field"><label for="tpSKod">Kod</label><input id="tpSKod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
        <div class="form-field"><label for="tpSYeni">Yeni şifre</label><input id="tpSYeni" type="password" autocomplete="new-password" minlength="8" placeholder="En az 8 karakter" required></div>
        <button type="submit" class="tp-btn tp-btn-ana tp-genis">Şifremi yenile</button>
      </form>
      <div class="tp-hata" id="tpSHata" role="alert"></div>`;
    const o = pencere('Şifre yenileme', govde);
    const hata = (m)=>{ o.querySelector('#tpSHata').textContent = m; };
    const rk = o.querySelector('#tpRobot2'); if(rk) robotYukle(rk);
    const f1 = o.querySelector('#tpSifreForm1'), f2 = o.querySelector('#tpSifreForm2');
    f1.onsubmit = async (ev)=>{
      ev.preventDefault();
      const e = f1.querySelector('#tpSEposta').value.trim();
      if(!e){ hata('E-posta adresinizi yazın.'); return; }
      let robot = '';
      if(rk){ robot = robotCevabi(rk); if(!robot){ hata('Lütfen robot olmadığınızı doğrulayın.'); return; } }
      const b = f1.querySelector('button'); b.disabled = true;
      try{ await arka.sifreSifirla(e, robot); hata(''); f1.hidden = true; f2.hidden = false; f2.querySelector('input').focus(); }
      catch(err){ hata(hataMesaji(err)); if(rk) robotSifirla(rk); }
      finally{ b.disabled = false; }
    };
    f2.onsubmit = async (ev)=>{
      ev.preventDefault();
      const e = f1.querySelector('#tpSEposta').value.trim();
      const kod = f2.querySelector('#tpSKod').value.replace(/\D/g,''), yeni = f2.querySelector('#tpSYeni').value;
      if(kod.length!==6){ hata('Lütfen 6 haneli kodu yazın.'); return; }
      if(yeni.length < 8){ hata('Şifre en az 8 karakter olmalı.'); return; }
      const b = f2.querySelector('button'); b.disabled = true;
      try{ await arka.sifreYenile(e, kod, yeni); pencereKapat(); bildirimGoster('Şifreniz yenilendi ve giriş yapıldı.'); }
      catch(err){ hata(hataMesaji(err)); }
      finally{ b.disabled = false; }
    };
  }

  function hesabimPenceresi(){
    const govde = `
      <div class="form-field"><label for="tpYeniIsim">Görünecek isminiz</label><input id="tpYeniIsim" maxlength="40" value="${esc(kullanici.isim)}"></div>
      <button class="tp-btn" data-tp="isim-kaydet">İsmi kaydet</button>
      <a class="tp-btn" href="/profil" data-tp="profil-git" style="margin-left:6px; text-decoration:none;">Profilime git</a>
      <p class="tp-kucuk">E-posta: ${esc(kullanici.eposta||'—')}</p>
      ${kullanici.yonetici ? '' : `<p class="tp-kucuk">Üye numaranız (yönetici yetkisi verilirken gerekir): <code>${esc(kullanici.uid)}</code></p>`}
      <div class="tp-pencere-alt">
        <button class="tp-btn" data-tp="cikis">Çıkış yap</button>
        <button class="tp-link tp-tehlike" data-tp="sil">Hesabımı ve yorumlarımı sil</button>
      </div>`;
    const o = pencere('Hesabım', govde);
    o.querySelector('[data-tp="isim-kaydet"]').onclick = async ()=>{
      const v = o.querySelector('#tpYeniIsim').value.trim();
      if(v.length < 2){ bildirimGoster('İsim en az 2 harf olmalı.'); return; }
      if(isimYasak(v)){ bildirimGoster(ISIM_YASAK_MESAJ); return; }
      try{ await arka.isimDegistir(v); pencereKapat(); bildirimGoster('İsminiz güncellendi. Yeni yorumlarınızda bu isim görünecek.'); }catch(e){ bildirimGoster(hataMesaji(e)); }
    };
    o.querySelector('[data-tp="profil-git"]').onclick = ()=> pencereKapat();
    o.querySelector('[data-tp="cikis"]').onclick = async ()=>{ await arka.cikis(); pencereKapat(); bildirimGoster('Çıkış yapıldı.'); };
    o.querySelector('[data-tp="sil"]').onclick = async ()=>{
      if(!confirm('Hesabınız ve yazdığınız tüm yorumlar kalıcı olarak silinecek. Bu işlem geri alınamaz. Devam edilsin mi?')) return;
      try{ await arka.hesabiSil(); pencereKapat(); bildirimGoster('Hesabınız silindi.'); }catch(e){ bildirimGoster(hataMesaji(e)); }
    };
  }

  /* ---------------- YAZI LİSTESİ ---------------- */
  async function renderListe(yenidenCizim){
    setRoute('yazilar');
    gorunum = {tur:'liste'}; temizle();
    if(!acikMi()){ kapaliSayfa(); return; }
    if(!arka){ yukleniyor(); try{ await hazirla(); }catch(e){ baglantiHatasi(); return; } }
    if(activeSection!=='yazilar' || !gorunum || gorunum.tur!=='liste') return;
    const y = yenidenCizim ? window.scrollY : 0;
    icerik().innerHTML = `
      <div class="crumb"><b>Topluluk</b><span class="sep">›</span>Yazılar</div>
      ${sekmelerHtml('yazilar')}
      <div class="tp-giris-kart">
        <span class="eyebrow">Yazılar ve Müzâkere</span>
        <h2>Duyurular, hatırlatmalar ve faydalı yazılar</h2>
        <p>Site yönetiminin paylaştığı yazıları okuyabilir, üye olarak altlarına yorum yazabilir ve «Allah razı olsun» diyerek duâ ile karşılık verebilirsiniz.</p>
      </div>
      ${oturumCubuguHtml()}
      ${yetkili() ? yonetimPaneliHtml() : ''}
      <div id="tpYaziListesi" class="tp-liste"><div class="tp-bos">Yazılar yükleniyor…</div></div>
      ${footerHtml()}`;
    oturumCubuguBagla(); sekmeleriBagla();
    if(yetkili()) yonetimPaneliBagla();
    window.scrollTo({top:y});
    const kutu = document.getElementById('tpYaziListesi');
    const sayaclar = {};
    dinleyiciler.push(arka.yazilariDinle(yazilar=>{
      if(!yazilar.length){ kutu.innerHTML = `<div class="tp-bos">Henüz yazı paylaşılmadı.</div>`; return; }
      kutu.innerHTML = yazilar.map(y=>`
        <article class="yazi-kart" data-id="${esc(y.id)}">
          <div class="yazi-kart-ust"><span class="tp-rozet">${esc(y.etiket||'Yazı')}</span><span class="tp-tarih">${y.yazarUid ? esc(y.yazar)+' · ' : ''}</span><span class="tp-tarih" title="${esc(tamTarih(y.tarih))}">${esc(tarihYaz(y.tarih))}</span></div>
          <h3>${esc(y.baslik)}</h3>
          <p>${esc(ozet(y.govde, 220))}</p>
          <div class="yazi-kart-alt"><span class="tp-yorum-sayi" data-sayi="${esc(y.id)}">${sayaclar[y.id]!=null ? sayaclar[y.id]+' yorum' : ''}</span><span class="tp-devam">Devamını oku ›</span></div>
        </article>`).join('');
      kutu.querySelectorAll('.yazi-kart').forEach(k=> k.onclick = ()=> renderYazi(k.dataset.id));
      yazilar.forEach(async y=>{
        if(sayaclar[y.id]==null){ const n = await arka.yorumSayisi(y.id); if(n==null) return; sayaclar[y.id] = n; }
        const s = kutu.querySelector(`[data-sayi="${CSS.escape(y.id)}"]`); if(s) s.textContent = sayaclar[y.id] ? sayaclar[y.id]+' yorum' : 'Henüz yorum yok';
      });
    }, ()=>{ kutu.innerHTML = `<div class="tp-bos">Yazılar yüklenemedi. Bağlantınızı kontrol edin.</div>`; }));
  }

  /* ---------------- YÖNETİM PANELİ ---------------- */
  function yaziFormuHtml(y){
    return `<form class="tp-form tp-yazi-form" id="tpYaziForm">
      <div class="form-field"><label for="tpBaslik">Başlık</label><input id="tpBaslik" maxlength="160" required value="${esc(y?y.baslik:'')}"></div>
      <div class="form-field"><label for="tpEtiket">Tür</label><select id="tpEtiket">${ETIKETLER.map(e=>`<option${y&&y.etiket===e?' selected':''}>${e}</option>`).join('')}</select></div>
      <div class="form-field"><label for="tpGovde">Metin</label><textarea id="tpGovde" rows="9" required placeholder="Paragrafları boş satırla ayırın. **kalın** yazmak için yıldız kullanabilirsiniz.">${esc(y?y.govde:'')}</textarea></div>
      <div class="tp-satir"><button type="submit" class="tp-btn tp-btn-ana">${y?'Değişiklikleri kaydet':'Yayınla'}</button><button type="button" class="tp-btn" data-tp="vazgec">Vazgeç</button></div>
    </form>`;
  }
  function yaziFormuBagla(y, bitince){
    const f = document.getElementById('tpYaziForm');
    f.querySelector('[data-tp="vazgec"]').onclick = bitince;
    f.onsubmit = async (e)=>{
      e.preventDefault();
      const veri = { baslik:f.querySelector('#tpBaslik').value.trim(), etiket:f.querySelector('#tpEtiket').value, govde:f.querySelector('#tpGovde').value.trim(), yazar:'Site Yönetimi' };
      if(!veri.baslik || !veri.govde){ bildirimGoster('Başlık ve metin boş olamaz.'); return; }
      try{
        if(y){ await arka.yaziGuncelle(y.id, veri); bildirimGoster('Yazı güncellendi.'); bitince(); }
        else { const id = await arka.yaziEkle(veri); bildirimGoster('Yazı yayınlandı.'); renderYazi(id); }
      }catch(err){ bildirimGoster(hataMesaji(err)); }
    };
  }
  // Yönetim / moderasyon paneli. Moderatör yalnızca şikâyetleri ve engellenen üyeleri görür.
  function yonetimPaneliHtml(){
    const yon = kullanici && kullanici.yonetici;
    return `<div class="tp-yonetim">
      <div class="tp-yonetim-bas"><b>${yon ? 'Yönetim' : 'Moderasyon'}</b>
        ${yon ? '<button class="tp-btn tp-btn-ana" data-tp="yeni-yazi">+ Yeni yazı</button>' : ''}
      </div>
      <div id="tpYeniYaziAlani"></div>
      ${yon ? `<label class="tp-onay"><input type="checkbox" id="tpOnayAyar" ${ayarlar.yorumOnayi?'checked':''}> <span>Yorumlar yayınlanmadan önce yönetici onayı beklesin</span></label>` : ''}
      <details class="tp-bildirimler" id="tpBildirimler"><summary>Şikâyet edilen yorumlar ve mesajlar <span class="tp-sayac" id="tpBildirimSayi"></span></summary><div class="tp-bildirim-liste">Yükleniyor…</div></details>
      ${arka.yetkililer ? `<details class="tp-bildirimler" id="tpYetkililer"><summary>${yon ? 'Moderatörler ve engellenen üyeler' : 'Engellenen üyeler'}</summary><div class="tp-yetkili-liste">Yükleniyor…</div>
        ${yon ? '<p class="tp-kucuk">Bir üyeyi moderatör yapmak için üyenin profil sayfasını açıp «Moderatör yap» deyin. Moderatörler şikâyetleri inceleyebilir, yorum ve mesajları gizleyip silebilir, üyeleri engelleyebilir; yazı ve resim paylaşamaz.</p>' : ''}</details>` : ''}
      ${yon && arka.yasakliGetir ? `<details class="tp-bildirimler" id="tpYasakli"><summary>Yasaklı kelimeler</summary>
        <p class="tp-kucuk">Küfür, hakaret, bağlantı ve telefon numarası içeren yorum ve mesajlar zaten engellenir. Buraya ek kelimeleri her satıra bir tane gelecek şekilde yazabilirsiniz. Sonuna * koyarsanız o kelimeyle başlayan her şey engellenir (örn. <code>reklam*</code>).</p>
        <textarea id="tpYasakliMetin" rows="5" class="tp-tam-genis" placeholder="her satıra bir kelime"></textarea>
        <div class="tp-satir"><button class="tp-btn tp-btn-ana" data-tp="yasakli-kaydet">Kaydet</button></div>
      </details>` : ''}
      ${yon && arka.iletisimListe ? `<details class="tp-bildirimler" id="tpIletisim"><summary>İletişim formundan gelen mesajlar <span class="tp-sayac" id="tpIletisimSayi"></span></summary><div class="tp-iletisim-liste">Yükleniyor…</div></details>` : ''}
      ${yon && arka.yaziPlani ? `<details class="tp-bildirimler" id="tpPlan"><summary>Zamanlı yazılar (Mirza) <span class="tp-sayac" id="tpPlanSayi"></span></summary>
        <p class="tp-kucuk">Buradaki yazılar günü ve saati gelince «Mirza» adıyla kendiliğinden yayınlanır. Yayınlanmadan önce okuyup düzeltebilir ya da sıradan çıkarabilirsiniz.</p>
        <div class="tp-plan-liste"></div>
        <div class="tp-satir"><button class="tp-btn tp-btn-ana" data-tp="plan-yukle">Yazı paketi yükle</button><input type="file" id="tpPlanDosya" accept=".json,application/json" hidden></div>
      </details>` : ''}
      ${yon && arka.yedekIndir ? `<details class="tp-bildirimler"><summary>Yedekler</summary>
        <p class="tp-kucuk">Topluluk verileri her gece otomatik olarak gizli GitHub deposuna yedeklenir. Ayrıca bilgisayarınıza da yedek indirebilirsiniz.</p>
        <div class="tp-satir"><button class="tp-btn" data-tp="yedek-indir">Yedeği bilgisayara indir</button><button class="tp-btn" data-tp="yedek-al">Şimdi yedekle</button></div>
      </details>` : ''}
    </div>`;
  }
  function yonetimPaneliBagla(){
    const yon = kullanici && kullanici.yonetici;
    const alan = document.getElementById('tpYeniYaziAlani');
    const yy = document.querySelector('[data-tp="yeni-yazi"]');
    if(yy) yy.onclick = ()=>{ alan.innerHTML = yaziFormuHtml(null); yaziFormuBagla(null, ()=>{ alan.innerHTML=''; }); alan.querySelector('input').focus(); };
    const oa = document.getElementById('tpOnayAyar');
    if(oa) oa.onchange = async (e)=>{
      try{ await arka.ayarKaydet({yorumOnayi:e.target.checked}); ayarlar.yorumOnayi = e.target.checked; bildirimGoster(e.target.checked ? 'Yeni yorumlar artık onayınızdan sonra yayınlanacak.' : 'Yorumlar artık hemen yayınlanacak.'); }
      catch(err){ bildirimGoster(hataMesaji(err)); e.target.checked = !e.target.checked; }
    };
    const yi = document.querySelector('[data-tp="yedek-indir"]');
    if(yi) yi.onclick = async ()=>{
      yi.disabled = true;
      try{
        const v = await arka.yedekIndir();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(v)], {type:'application/json'}));
        a.download = `topluluk-yedek-${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      }catch(e){ bildirimGoster(hataMesaji(e)); }
      finally{ yi.disabled = false; }
    };
    const ya = document.querySelector('[data-tp="yedek-al"]');
    if(ya) ya.onclick = async ()=>{
      ya.disabled = true;
      try{ const d = await arka.yedekAl(); bildirimGoster(d.github ? 'Yedek GitHub deposuna kaydedildi.' : 'Temizlik yapıldı; GitHub yedeği henüz ayarlanmamış.'); }
      catch(e){ bildirimGoster(hataMesaji(e)); }
      finally{ ya.disabled = false; }
    };

    // ---- şikâyetler ----
    const det = document.getElementById('tpBildirimler');
    const bildirimleriCiz = async ()=>{
      const liste = det.querySelector('.tp-bildirim-liste');
      try{
        const l = await arka.bildirimleriGetir();
        const sayi = document.getElementById('tpBildirimSayi'); if(sayi) sayi.textContent = l.length ? `(${l.length})` : '';
        if(!l.length){ liste.textContent = 'Şikâyet yok.'; return; }
        liste.innerHTML = l.map(b=>{
          const hedefTur = b.mesajId ? 'mesaj' : 'yorum';
          const kok = b.resimId ? 'resimler' : 'yazilar';
          const hedefId = b.resimId || b.yaziId;
          const durum = b.gizlendi ? `<span class="tp-rozet tp-rozet-gizli">${b.sikayetSayisi >= 3 ? 'Otomatik gizlendi' : 'Gizli'}</span>` : '';
          const islem = [];
          if(b.hedefMetin!=null && b.hedefMetin!==''){
            if(b.gizlendi) islem.push(`<button class="tp-link" data-geri="${esc(b.id)}">Yayına geri al</button>`);
            else islem.push(`<button class="tp-link" data-gizle="${esc(b.id)}">${hedefTur==='mesaj' ? 'Mesajı kaldır' : 'Yorumu gizle'}</button>`);
          }
          if(b.hedefUid && arka.uyeEngelle) islem.push(`<button class="tp-link tp-tehlike" data-engelle="${esc(b.hedefUid)}" data-isim="${esc(b.hedefIsim||'')}">Üyeyi engelle</button>`);
          islem.push(b.odaId ? `<button class="tp-link" data-oda-git="${esc(b.odaId)}">Sohbete git</button>` : b.resimId ? `<button class="tp-link" data-resim-git="${esc(b.resimId)}">Yoruma git</button>` : `<button class="tp-link" data-git="${esc(b.yaziId)}">Yoruma git</button>`);
          islem.push(`<button class="tp-link" data-kaldir="${esc(b.id)}">Şikâyeti kapat</button>`);
          return `<div class="tp-bildirim" data-bid="${esc(b.id)}" data-tur="${hedefTur}" data-kok="${kok}" data-hedef="${esc(hedefId||'')}" data-oda="${esc(b.odaId||'')}" data-yorum="${esc(b.yorumId||'')}" data-mesaj="${esc(b.mesajId||'')}">
            <span>${esc(tarihYaz(b.tarih))} — ${esc(b.neden||'Sebep belirtilmedi')}${b.sikayetSayisi>1 ? ` · <b>${b.sikayetSayisi} şikâyet</b>` : ''}</span> ${durum}
            ${b.hedefMetin ? `<blockquote class="tp-bildirim-alinti"><b>${esc(b.hedefIsim||'')}</b>: ${esc(ozet(b.hedefMetin, 300))}</blockquote>` : '<span class="tp-kucuk">(içerik silinmiş)</span>'}
            <div class="tp-yorum-aksiyon">${islem.join(' · ')}</div>
          </div>`;
        }).join('');
        const kutu = (x)=> x.closest('.tp-bildirim').dataset;
        liste.querySelectorAll('[data-git]').forEach(x=> x.onclick = ()=> renderYazi(x.dataset.git));
        liste.querySelectorAll('[data-oda-git]').forEach(x=> x.onclick = ()=> renderOda(x.dataset.odaGit));
        liste.querySelectorAll('[data-resim-git]').forEach(x=> x.onclick = ()=> renderYazi(x.dataset.resimGit, false, 'resimler'));
        liste.querySelectorAll('[data-kaldir]').forEach(x=> x.onclick = async ()=>{ try{ await arka.bildirimSil(x.dataset.kaldir); bildirimleriCiz(); }catch(e){ bildirimGoster(hataMesaji(e)); } });
        liste.querySelectorAll('[data-gizle]').forEach(x=> x.onclick = async ()=>{
          const d = kutu(x);
          try{
            if(d.tur==='mesaj') await arka.mesajSil(d.oda, d.mesaj);
            else await arka.yorumDurum(d.hedef, d.yorum, 'gizli', d.kok);
            bildirimGoster('İçerik yayından kaldırıldı.'); bildirimleriCiz();
          }catch(e){ bildirimGoster(hataMesaji(e)); }
        });
        liste.querySelectorAll('[data-geri]').forEach(x=> x.onclick = async ()=>{
          const d = kutu(x);
          try{
            if(d.tur==='mesaj'){ if(arka.mesajGeriAl) await arka.mesajGeriAl(d.oda, d.mesaj); }
            else await arka.yorumDurum(d.hedef, d.yorum, 'yayinda', d.kok);
            bildirimGoster('İçerik yeniden yayında.'); bildirimleriCiz();
          }catch(e){ bildirimGoster(hataMesaji(e)); }
        });
        liste.querySelectorAll('[data-engelle]').forEach(x=> x.onclick = async ()=>{
          if(!confirm(`${x.dataset.isim||'Bu üye'} engellensin mi? Engellenen üye giriş yapamaz, yorum ve mesaj yazamaz.`)) return;
          try{ await arka.uyeEngelle(x.dataset.engelle, true); bildirimGoster('Üye engellendi.'); yetkilileriCiz(); }catch(e){ bildirimGoster(hataMesaji(e)); }
        });
      }catch(e){ liste.textContent = hataMesaji(e); }
    };
    det.addEventListener('toggle', ()=>{ if(det.open) bildirimleriCiz(); });
    // Bekleyen şikâyet sayısını başlıkta göster
    arka.bildirimleriGetir().then(l=>{ const s = document.getElementById('tpBildirimSayi'); if(s) s.textContent = l.length ? `(${l.length})` : ''; }).catch(()=>{});

    // ---- moderatörler / engellenenler ----
    const yd = document.getElementById('tpYetkililer');
    const yetkilileriCiz = async ()=>{
      if(!yd) return;
      const kutu = yd.querySelector('.tp-yetkili-liste');
      try{
        const l = (await arka.yetkililer()).filter(u=> yon || u.engelli);
        if(!l.length){ kutu.textContent = yon ? 'Henüz moderatör veya engellenen üye yok.' : 'Engellenen üye yok.'; return; }
        kutu.innerHTML = l.map(u=>`<div class="tp-bildirim"><a class="tp-isim" href="/uye/${encodeURIComponent(u.uid)}">${esc(u.isim)}</a>
          ${u.yonetici ? '<span class="tp-rozet tp-rozet-yonetici">Yönetici</span>' : ''}${u.moderator ? '<span class="tp-rozet tp-rozet-moderator">Moderatör</span>' : ''}${u.engelli ? '<span class="tp-rozet tp-rozet-gizli">Engelli</span>' : ''}
          <span class="tp-yorum-aksiyon">${yon && u.moderator ? `<button class="tp-link" data-rol-al="${esc(u.uid)}">Moderatörlükten al</button>` : ''}${u.engelli ? ` <button class="tp-link" data-engel-kaldir="${esc(u.uid)}">Engeli kaldır</button>` : ''}</span></div>`).join('');
        kutu.querySelectorAll('[data-rol-al]').forEach(x=> x.onclick = async ()=>{ try{ await arka.rolDegistir(x.dataset.rolAl, false); yetkilileriCiz(); }catch(e){ bildirimGoster(hataMesaji(e)); } });
        kutu.querySelectorAll('[data-engel-kaldir]').forEach(x=> x.onclick = async ()=>{ try{ await arka.uyeEngelle(x.dataset.engelKaldir, false); bildirimGoster('Engel kaldırıldı.'); yetkilileriCiz(); }catch(e){ bildirimGoster(hataMesaji(e)); } });
      }catch(e){ kutu.textContent = hataMesaji(e); }
    };
    if(yd) yd.addEventListener('toggle', ()=>{ if(yd.open) yetkilileriCiz(); });

    // ---- yasaklı kelimeler ----
    const yk = document.getElementById('tpYasakli');
    if(yk){
      yk.addEventListener('toggle', async ()=>{ if(!yk.open) return; try{ document.getElementById('tpYasakliMetin').value = (await arka.yasakliGetir()) || ''; }catch(e){ bildirimGoster(hataMesaji(e)); } });
      yk.querySelector('[data-tp="yasakli-kaydet"]').onclick = async ()=>{
        try{ await arka.yasakliKaydet(document.getElementById('tpYasakliMetin').value); bildirimGoster('Yasaklı kelimeler kaydedildi.'); }catch(e){ bildirimGoster(hataMesaji(e)); }
      };
    }

    // ---- zamanlı yazılar ----
    const pl = document.getElementById('tpPlan');
    if(pl){
      const planSayi = (n)=>{ const s = document.getElementById('tpPlanSayi'); if(s) s.textContent = n ? `(${n})` : ''; };
      const planCiz = async ()=>{
        const kutu = pl.querySelector('.tp-plan-liste');
        try{
          const l = await arka.yaziPlani();
          planSayi(l.length);
          if(!l.length){ kutu.innerHTML = '<p class="tp-kucuk">Sırada yazı yok.</p>'; return; }
          kutu.innerHTML = l.map(y=>`<div class="tp-bildirim" data-plan="${esc(y.id)}"><span>${esc(y.zaman.toLocaleDateString('tr-TR',{weekday:'long'}))} · ${esc(tamTarih(y.zaman))}</span><br><b>${esc(y.baslik)}</b>
            <div class="tp-yorum-aksiyon"><button class="tp-link" data-plan-duzenle>Oku ve düzelt</button> · <button class="tp-link tp-tehlike" data-plan-sil>Sıradan çıkar</button></div><div class="tp-plan-form"></div></div>`).join('');
          kutu.querySelectorAll('[data-plan]').forEach(k=>{
            const y = l.find(x=> x.id===k.dataset.plan), alan = k.querySelector('.tp-plan-form');
            k.querySelector('[data-plan-duzenle]').onclick = ()=>{
              if(alan.firstChild){ alan.innerHTML = ''; return; }
              kutu.querySelectorAll('.tp-plan-form').forEach(x=> x.innerHTML = '');
              alan.innerHTML = yaziFormuHtml(y);
              const f = alan.querySelector('form');
              f.querySelector('#tpGovde').rows = 18;
              f.querySelector('[data-tp="vazgec"]').onclick = ()=>{ alan.innerHTML = ''; };
              f.onsubmit = async (e)=>{
                e.preventDefault();
                try{
                  await arka.yaziPlanla([{ id:y.id, zaman:y.zaman.getTime(), baslik:f.querySelector('#tpBaslik').value.trim(), etiket:f.querySelector('#tpEtiket').value, govde:f.querySelector('#tpGovde').value.trim() }]);
                  bildirimGoster('Yazı kaydedildi; günü gelince yayınlanacak.'); planCiz();
                }catch(err){ bildirimGoster(hataMesaji(err)); }
              };
            };
            k.querySelector('[data-plan-sil]').onclick = async ()=>{
              if(!confirm(`«${y.baslik}» sıradan çıkarılsın mı? Yazı yayınlanmayacak.`)) return;
              try{ await arka.yaziPlaniSil(y.id); planCiz(); }catch(e){ bildirimGoster(hataMesaji(e)); }
            };
          });
        }catch(e){ kutu.textContent = hataMesaji(e); }
      };
      pl.addEventListener('toggle', ()=>{ if(pl.open) planCiz(); });
      arka.yaziPlani().then(l=> planSayi(l.length)).catch(()=>{});
      const dosya = document.getElementById('tpPlanDosya');
      pl.querySelector('[data-tp="plan-yukle"]').onclick = ()=> dosya.click();
      dosya.onchange = async ()=>{
        const f = dosya.files[0]; dosya.value = ''; if(!f) return;
        let l; try{ l = JSON.parse(await f.text()).yazilar; }catch(e){}
        if(!Array.isArray(l) || !l.length){ bildirimGoster('Bu dosya bir yazı paketi değil.'); return; }
        try{ const d = await arka.yaziPlanla(l); bildirimGoster(`${d.eklenen} yazı sıraya alındı.${d.atlanan ? ` ${d.atlanan} yazı atlandı (günü geçmiş ya da yayınlanmış).` : ''}`); planCiz(); }
        catch(e){ bildirimGoster(hataMesaji(e)); }
      };
    }

    // ---- iletişim mesajları ----
    const il = document.getElementById('tpIletisim');
    const iletisimCiz = async ()=>{
      const kutu = il.querySelector('.tp-iletisim-liste');
      try{
        const l = await arka.iletisimListe();
        const s = document.getElementById('tpIletisimSayi'); if(s) s.textContent = l.length ? `(${l.length})` : '';
        if(!l.length){ kutu.textContent = 'Mesaj yok.'; return; }
        kutu.innerHTML = l.map(m=>`<div class="tp-bildirim"><span><b>${esc(m.isim||'İsimsiz')}</b>${m.eposta ? ` · <a href="mailto:${esc(m.eposta)}">${esc(m.eposta)}</a>` : ''} · ${esc(tamTarih(m.tarih))}</span>
          <blockquote class="tp-bildirim-alinti" style="white-space:pre-wrap;">${esc(m.mesaj)}</blockquote>
          <div class="tp-yorum-aksiyon"><button class="tp-link tp-tehlike" data-iletisim-sil="${esc(m.id)}">Sil</button></div></div>`).join('');
        kutu.querySelectorAll('[data-iletisim-sil]').forEach(x=> x.onclick = async ()=>{ if(!confirm('Bu mesaj silinsin mi?')) return; try{ await arka.iletisimSil(x.dataset.iletisimSil); iletisimCiz(); }catch(e){ bildirimGoster(hataMesaji(e)); } });
      }catch(e){ kutu.textContent = hataMesaji(e); }
    };
    if(il){
      il.addEventListener('toggle', ()=>{ if(il.open) iletisimCiz(); });
      arka.iletisimListe().then(l=>{ const s = document.getElementById('tpIletisimSayi'); if(s) s.textContent = l.length ? `(${l.length})` : ''; }).catch(()=>{});
    }
  }

  /* ---------------- TEK YAZI + YORUMLAR ---------------- */
  // kok = 'yazilar' (yazı) ya da 'resimler' (resim paylaşımı); yorum ve «Allah razı olsun» ikisinde de aynı çalışır
  async function renderYazi(id, yenidenCizim, kok='yazilar'){
    const resimMi = kok==='resimler';
    setRoute(kok+'/'+encodeURIComponent(id));
    gorunum = {tur: resimMi ? 'resim' : 'yazi', id}; temizle();
    if(!acikMi()){ kapaliSayfa(); return; }
    if(!arka || !yenidenCizim) yukleniyor();
    let y;
    try{ await hazirla(); y = resimMi ? await arka.resimGetir(id) : await arka.yaziGetir(id); }catch(e){ baglantiHatasi(); return; }
    if(activeSection!=='yazilar' || !gorunum || gorunum.id!==id) return;
    const geri = ()=> resimMi ? renderResimler() : goSection('yazilar');
    if(!y){
      icerik().innerHTML = `<div class="crumb" id="tpGeri"><b>${resimMi?'Resimler':'Yazılar'}</b></div><div class="empty-card"><div class="glyph">۞</div><h2>${resimMi?'Resim':'Yazı'} bulunamadı</h2><p>Bu paylaşım kaldırılmış olabilir.</p></div>${footerHtml()}`;
      document.getElementById('tpGeri').onclick = geri;
      return;
    }
    const kaydirma = yenidenCizim ? window.scrollY : 0;
    const yonetici = kullanici && kullanici.yonetici;
    const govdeHtml = resimMi
      ? `<figure class="tp-resim-buyuk"><img src="${esc(y.tam || y.kucuk)}" alt="${esc(y.baslik)}" ${y.en&&y.boy?`width="${Number(y.en)}" height="${Number(y.boy)}"`:''} decoding="async"></figure>${y.aciklama ? yaziBicimle(y.aciklama) : ''}`
      : yaziBicimle(y.govde);
    icerik().innerHTML = `
      <div class="back-bar"><button class="back-btn" id="tpGeri">‹ ${resimMi?'Resimler':'Yazılar'}</button><span class="back-current">${esc(y.baslik)}</span></div>
      <article class="tp-yazi${resimMi?' tp-resim-sayfa':''}">
        <div class="yazi-kart-ust"><span class="tp-rozet">${esc(resimMi?'Resim':(y.etiket||'Yazı'))}</span><span class="tp-tarih">${esc(tamTarih(y.tarih))}${y.duzenlendi?' · düzenlendi':''}</span></div>
        <h2>${esc(y.baslik)}</h2>
        <div class="tp-yazar">${y.yazarUid ? `<a class="tp-isim" href="/uye/${encodeURIComponent(y.yazarUid)}">${esc(y.yazar)}</a>` : esc(y.yazar||'Site Yönetimi')}</div>
        <div class="tp-yazi-govde" id="tpYaziGovde">${govdeHtml}</div>
        <div class="tp-yazi-aksiyon">
          <button class="tp-btn tp-tesekkur" id="tpTesekkur" aria-pressed="false">🤲 Allah razı olsun <span id="tpTesekkurSayi"></span></button>
          <button class="tp-btn" id="tpPaylas">Paylaş</button>
          ${yonetici ? `<span class="tp-bosluk"></span><button class="tp-link" id="tpDuzenle">Düzenle</button> · <button class="tp-link tp-tehlike" id="tpSil">Sil</button>` : ''}
        </div>
      </article>
      <section class="tp-yorumlar" aria-labelledby="tpYorumBaslik">
        <h3 id="tpYorumBaslik">Yorumlar <span id="tpYorumSayi"></span></h3>
        ${oturumCubuguHtml()}
        <details class="tp-adab"><summary>Yorum âdâbı</summary>
          <ul>
            <li>Yorumlarınızda edebe, hürmete ve ihlâsa riâyet ediniz; kimseyi incitecek, gıybet veya tartışma çıkaracak ifadelerden sakınınız.</li>
            <li>Fıkhî meselelerde kesin hüküm için ehline danışınız; burada yazılanlar fetvâ yerine geçmez.</li>
            <li>Reklam, bağlantı, siyâsî propaganda ve kişisel bilgi (telefon, adres vb.) paylaşmayınız.</li>
            <li>Kurallara uymayan yorumlar yönetim tarafından kaldırılabilir; uygunsuz gördüğünüz yorumları «Bildir» ile iletebilirsiniz.</li>
          </ul>
        </details>
        <div id="tpYorumFormAlani"></div>
        <div id="tpYorumListe" class="tp-yorum-liste"><div class="tp-bos">Yorumlar yükleniyor…</div></div>
      </section>
      ${footerHtml()}`;
    window.scrollTo({top:kaydirma});
    oturumCubuguBagla();
    document.getElementById('tpGeri').onclick = geri;
    document.getElementById('tpPaylas').onclick = ()=> paylas(kok+'/'+encodeURIComponent(id), y.baslik);
    if(yonetici){
      document.getElementById('tpSil').onclick = async ()=>{
        if(!confirm(`Bu ${resimMi?'resim':'yazı'} ve altındaki tüm yorumlar kalıcı olarak silinecek. Emin misiniz?`)) return;
        try{
          if(resimMi){ await arka.resimSil(id); bildirimGoster('Resim silindi.'); renderResimler(); }
          else { await arka.yaziSil(id); bildirimGoster('Yazı silindi.'); goSection('yazilar'); }
        }catch(e){ bildirimGoster(hataMesaji(e)); }
      };
      document.getElementById('tpDuzenle').onclick = ()=>{
        const g = document.getElementById('tpYaziGovde');
        if(resimMi){ g.insertAdjacentHTML('beforeend', resimFormuHtml(y)); resimFormuBagla(y, ()=> renderYazi(id, true, kok)); }
        else { g.innerHTML = yaziFormuHtml(y); yaziFormuBagla(y, ()=> renderYazi(id, true)); }
      };
    }
    // Allah razı olsun
    const tb = document.getElementById('tpTesekkur');
    const tDurum = async ()=>{
      const d = await arka.tesekkurDurumu(id, kok);
      document.getElementById('tpTesekkurSayi') && (document.getElementById('tpTesekkurSayi').textContent = d.sayi ? `(${d.sayi})` : '');
      tb.classList.toggle('aktif', d.benim); tb.setAttribute('aria-pressed', String(d.benim));
      tb.dataset.benim = d.benim ? '1' : '';
    };
    tDurum();
    tb.onclick = async ()=>{
      if(!kullanici){ girisPenceresi(); return; }
      if(!kullanici.dogrulandi){ bildirimGoster('Önce e-posta adresinizi doğrulayın.'); return; }
      try{ await arka.tesekkurDegistir(id, !!tb.dataset.benim, kok); await tDurum(); }catch(e){ bildirimGoster(hataMesaji(e)); }
    };
    // yorum formu
    const formAlani = document.getElementById('tpYorumFormAlani');
    if(kullanici && kullanici.dogrulandi){
      formAlani.innerHTML = `<form class="tp-yorum-form" id="tpYorumForm">
        <span class="tp-avatar" aria-hidden="true">${basHarf(kullanici.isim)}</span>
        <div class="tp-yorum-form-sag">
          <label for="tpYorumMetin" class="tp-gizli">Yorumunuz</label>
          <textarea id="tpYorumMetin" rows="3" maxlength="${YORUM_AZAMI}" placeholder="Yorumunuzu yazın…"></textarea>
          <div class="tp-satir"><span class="tp-kucuk" id="tpKarakter">0 / ${YORUM_AZAMI}</span>${ayarlar.yorumOnayi ? '<span class="tp-kucuk">Yorumunuz onaylandıktan sonra yayınlanır.</span>' : ''}<span class="tp-bosluk"></span><button type="submit" class="tp-btn tp-btn-ana">Gönder</button></div>
        </div>
      </form>`;
      const f = document.getElementById('tpYorumForm'), t = f.querySelector('textarea');
      t.oninput = ()=>{ document.getElementById('tpKarakter').textContent = `${t.value.length} / ${YORUM_AZAMI}`; };
      f.onsubmit = async (e)=>{
        e.preventDefault();
        const metin = t.value.trim();
        if(metin.length < 2){ bildirimGoster('Yorum çok kısa.'); return; }
        const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
        try{ await arka.yorumEkle(id, metin, kok); t.value = ''; t.oninput(); bildirimGoster(ayarlar.yorumOnayi ? 'Yorumunuz alındı, onaylandıktan sonra yayınlanacak.' : 'Yorumunuz yayınlandı.'); }
        catch(err){ bildirimGoster(hataMesaji(err)); }
        finally{ btn.disabled = false; }
      };
    }
    // yorum listesi (canlı)
    const liste = document.getElementById('tpYorumListe');
    dinleyiciler.push(arka.yorumlariDinle(id, yorumlar=>{
      if(!document.body.contains(liste)) return;
      const yayinda = yorumlar.filter(c=>c.durum==='yayinda').length;
      const ys = document.getElementById('tpYorumSayi'); if(ys) ys.textContent = yayinda ? `(${yayinda})` : '';
      if(!yorumlar.length){ liste.innerHTML = `<div class="tp-bos">Henüz yorum yok. İlk yorumu siz yazın.</div>`; return; }
      liste.innerHTML = yorumlar.map(c=>{
        const benim = kullanici && c.uid===kullanici.uid;
        const durumRozet = c.durum==='bekliyor' ? '<span class="tp-rozet tp-rozet-bekliyor">Onay bekliyor</span>' : c.durum==='gizli' ? '<span class="tp-rozet tp-rozet-gizli">Gizlendi</span>' : '';
        const aksiyon = [];
        if(yetkili()){
          if(c.durum!=='yayinda') aksiyon.push(`<button class="tp-link" data-durum="yayinda" data-id="${esc(c.id)}">Onayla</button>`);
          if(c.durum!=='gizli') aksiyon.push(`<button class="tp-link" data-durum="gizli" data-id="${esc(c.id)}">Gizle</button>`);
        }
        if(yetkili() || benim) aksiyon.push(`<button class="tp-link tp-tehlike" data-sil="${esc(c.id)}">Sil</button>`);
        if(kullanici && !benim && !yetkili()) aksiyon.push(`<button class="tp-link" data-bildir="${esc(c.id)}">Bildir</button>`);
        return `<div class="tp-yorum${c.durum!=='yayinda'?' tp-yorum-soluk':''}" id="yorum-${esc(c.id)}">
          <span class="tp-avatar" aria-hidden="true">${basHarf(c.isim)}</span>
          <div class="tp-yorum-sag">
            <div class="tp-yorum-ust"><a class="tp-isim" href="/uye/${encodeURIComponent(c.uid)}">${esc(c.isim)}</a>${benim?' <span class="tp-kucuk">(siz)</span>':''} <span class="tp-tarih" title="${esc(tamTarih(c.tarih))}">${esc(tarihYaz(c.tarih))}</span> ${durumRozet}</div>
            <div class="tp-yorum-metin">${yorumBicimle(c.metin)}</div>
            ${aksiyon.length ? `<div class="tp-yorum-aksiyon">${aksiyon.join(' · ')}</div>` : ''}
          </div>
        </div>`;
      }).join('');
      liste.querySelectorAll('[data-durum]').forEach(b=> b.onclick = async ()=>{ try{ await arka.yorumDurum(id, b.dataset.id, b.dataset.durum, kok); }catch(e){ bildirimGoster(hataMesaji(e)); } });
      liste.querySelectorAll('[data-sil]').forEach(b=> b.onclick = async ()=>{
        if(!confirm('Bu yorum silinsin mi?')) return;
        try{ await arka.yorumSil(id, b.dataset.sil, kok); bildirimGoster('Yorum silindi.'); }catch(e){ bildirimGoster(hataMesaji(e)); }
      });
      liste.querySelectorAll('[data-bildir]').forEach(b=> b.onclick = async ()=>{
        const neden = prompt('Bu yorumu neden uygunsuz buluyorsunuz? (isteğe bağlı)');
        if(neden===null) return;
        try{ await arka.yorumBildir(id, b.dataset.bildir, neden, kok); bildirimGoster('Bildiriminiz yönetime iletildi. Teşekkür ederiz.'); }catch(e){ bildirimGoster(hataMesaji(e)); }
      });
    }, ()=>{ liste.innerHTML = `<div class="tp-bos">Yorumlar yüklenemedi.</div>`; }, kok));
  }

  /* ---------------- RESİMLER (yönetici paylaşır, üyeler yorum yazar) ---------------- */
  // Resmi tarayıcıda küçültür ve sıkıştırır; veritabanına sığması için en fazla ~700 KB.
  function resmiOku(dosya){
    return new Promise((coz, red)=>{
      const okuyucu = new FileReader();
      okuyucu.onload = ()=>{ const im = new Image(); im.onload = ()=> coz(im); im.onerror = ()=> red(new Error('Resim açılamadı. JPG, PNG veya WEBP bir dosya seçin.')); im.src = okuyucu.result; };
      okuyucu.onerror = ()=> red(new Error('Dosya okunamadı.'));
      okuyucu.readAsDataURL(dosya);
    });
  }
  function resmiSikistir(im, enUzunKenar, kalite, sinir){
    let kenar = enUzunKenar, q = kalite, sonuc = null;
    for(let deneme=0; deneme<12; deneme++){
      const oran = Math.min(1, kenar / Math.max(im.naturalWidth, im.naturalHeight));
      const en = Math.max(1, Math.round(im.naturalWidth*oran)), boy = Math.max(1, Math.round(im.naturalHeight*oran));
      const c = document.createElement('canvas'); c.width = en; c.height = boy;
      const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0,0,en,boy); g.drawImage(im, 0, 0, en, boy);
      let veri = c.toDataURL('image/webp', q);
      if(!veri.startsWith('data:image/webp')) veri = c.toDataURL('image/jpeg', q);   // eski Safari WEBP üretemez
      sonuc = {veri, en, boy};
      if(veri.length <= sinir) return sonuc;
      if(q > 0.55) q -= 0.08; else kenar = Math.round(kenar*0.85);
    }
    return sonuc;
  }
  function resimFormuHtml(r){
    return `<form class="tp-form tp-resim-form" id="tpResimForm">
      ${r ? '' : `<div class="form-field"><label for="tpResimDosya">Resim</label>
        <input type="file" id="tpResimDosya" accept="image/*" required>
        <div class="tp-resim-onizleme" id="tpResimOnizleme" hidden></div>
        <span class="tp-kucuk">Resim yüklemeden önce otomatik olarak küçültülür (en fazla 1600 piksel).</span></div>`}
      <div class="form-field"><label for="tpResimBaslik">Başlık</label><input id="tpResimBaslik" maxlength="160" required value="${esc(r?r.baslik:'')}"></div>
      <div class="form-field"><label for="tpResimAciklama">Açıklama <span style="font-weight:400;">(isteğe bağlı)</span></label><textarea id="tpResimAciklama" rows="4" maxlength="3000" placeholder="Paragrafları boş satırla ayırın.">${esc(r?r.aciklama||'':'')}</textarea></div>
      <div class="tp-satir"><button type="submit" class="tp-btn tp-btn-ana">${r?'Değişiklikleri kaydet':'Paylaş'}</button><button type="button" class="tp-btn" data-tp="vazgec">Vazgeç</button><span class="tp-kucuk" id="tpResimDurum"></span></div>
    </form>`;
  }
  function resimFormuBagla(r, bitince){
    const f = document.getElementById('tpResimForm');
    f.querySelector('[data-tp="vazgec"]').onclick = bitince;
    let hazir = null;   // {tam, kucuk, en, boy}
    const dosyaGir = f.querySelector('#tpResimDosya');
    const durum = f.querySelector('#tpResimDurum');
    if(dosyaGir) dosyaGir.onchange = async ()=>{
      hazir = null;
      const dosya = dosyaGir.files && dosyaGir.files[0]; if(!dosya) return;
      if(dosya.size > 25*1024*1024){ bildirimGoster('Dosya çok büyük (en fazla 25 MB).'); dosyaGir.value=''; return; }
      durum.textContent = 'Resim hazırlanıyor…';
      try{
        const im = await resmiOku(dosya);
        const tam = resmiSikistir(im, 1600, 0.82, 700000);
        const kucuk = resmiSikistir(im, 480, 0.7, 90000);
        hazir = {tam:tam.veri, kucuk:kucuk.veri, en:tam.en, boy:tam.boy};
        const on = f.querySelector('#tpResimOnizleme'); on.hidden = false;
        on.innerHTML = `<img src="${tam.veri}" alt="Önizleme"><span class="tp-kucuk">${tam.en}×${tam.boy} piksel · ${Math.round(tam.veri.length*0.75/1024)} KB</span>`;
        const bas = f.querySelector('#tpResimBaslik');
        if(!bas.value) bas.value = dosya.name.replace(/\.[a-z0-9]+$/i,'').replace(/[_-]+/g,' ').slice(0,160);
        durum.textContent = '';
      }catch(e){ durum.textContent = ''; bildirimGoster(e.message || 'Resim hazırlanamadı.'); dosyaGir.value=''; }
    };
    f.onsubmit = async (e)=>{
      e.preventDefault();
      const baslik = f.querySelector('#tpResimBaslik').value.trim();
      const aciklama = f.querySelector('#tpResimAciklama').value.trim();
      if(!baslik){ bildirimGoster('Başlık boş olamaz.'); return; }
      const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
      try{
        if(r){ await arka.resimGuncelle(r.id, {baslik, aciklama}); bildirimGoster('Resim bilgileri güncellendi.'); bitince(); }
        else {
          if(!hazir){ bildirimGoster('Lütfen bir resim seçin.'); btn.disabled = false; return; }
          durum.textContent = 'Yükleniyor…';
          const id = await arka.resimEkle({baslik, aciklama, ...hazir});
          bildirimGoster('Resim paylaşıldı.');
          renderYazi(id, false, 'resimler');
        }
      }catch(err){ durum.textContent = ''; bildirimGoster(err && err.message && !err.code ? err.message : hataMesaji(err)); }
      finally{ btn.disabled = false; }
    };
  }
  async function renderResimler(yenidenCizim){
    setRoute('resimler');
    gorunum = {tur:'resimler'}; temizle();
    if(!(await hazirMi())) return;
    if(activeSection!=='yazilar' || !gorunum || gorunum.tur!=='resimler') return;
    const yonetici = kullanici && kullanici.yonetici;
    icerik().innerHTML = `
      <div class="crumb"><b>Topluluk</b><span class="sep">›</span>Resimler</div>
      ${sekmelerHtml('resimler')}
      <div class="tp-giris-kart">
        <span class="eyebrow">Resimler</span>
        <h2>Paylaşılan resimler</h2>
        <p>Site yönetiminin paylaştığı resimlere üye olarak yorum yazabilir ve «Allah razı olsun» diyerek karşılık verebilirsiniz.</p>
      </div>
      ${oturumCubuguHtml()}
      ${yonetici ? `<div class="tp-yonetim"><div class="tp-yonetim-bas"><b>Yönetim</b><button class="tp-btn tp-btn-ana" data-tp="yeni-resim">+ Yeni resim</button></div><div id="tpYeniResimAlani"></div></div>` : ''}
      <div id="tpResimListesi" class="tp-resim-izgara"><div class="tp-bos">Resimler yükleniyor…</div></div>
      ${footerHtml()}`;
    oturumCubuguBagla(); sekmeleriBagla();
    if(!yenidenCizim) window.scrollTo({top:0});
    if(yonetici){
      const alan = document.getElementById('tpYeniResimAlani');
      document.querySelector('[data-tp="yeni-resim"]').onclick = ()=>{ alan.innerHTML = resimFormuHtml(null); resimFormuBagla(null, ()=>{ alan.innerHTML=''; }); };
    }
    const kutu = document.getElementById('tpResimListesi');
    const sayaclar = {};
    dinleyiciler.push(arka.resimleriDinle(resimler=>{
      if(!document.body.contains(kutu)) return;
      if(!resimler.length){ kutu.innerHTML = `<div class="tp-bos">Henüz resim paylaşılmadı.</div>`; return; }
      kutu.innerHTML = resimler.map(r=>`
        <button type="button" class="tp-resim-kart" data-id="${esc(r.id)}">
          <span class="tp-resim-kucuk"><img src="${esc(r.kucuk)}" alt="" loading="lazy" decoding="async"></span>
          <span class="tp-resim-bilgi"><span class="tp-resim-baslik">${esc(r.baslik)}</span>
            <span class="tp-kucuk">${esc(tarihYaz(r.tarih))} <span data-rsayi="${esc(r.id)}">${sayaclar[r.id] ? '· '+sayaclar[r.id]+' yorum' : ''}</span></span></span>
        </button>`).join('');
      kutu.querySelectorAll('.tp-resim-kart').forEach(k=> k.onclick = ()=> renderYazi(k.dataset.id, false, 'resimler'));
      resimler.forEach(async r=>{
        if(sayaclar[r.id]==null){ const n = await arka.yorumSayisi(r.id, 'resimler'); if(n==null) return; sayaclar[r.id] = n; }
        const e = kutu.querySelector(`[data-rsayi="${CSS.escape(r.id)}"]`); if(e) e.textContent = sayaclar[r.id] ? '· '+sayaclar[r.id]+' yorum' : '';
      });
    }, ()=>{ kutu.innerHTML = `<div class="tp-bos">Resimler yüklenemedi. Bağlantınızı kontrol edin.</div>`; }));
  }
  // Ana sayfa: son paylaşılan resim kartı
  async function sonResimKartiDoldur(yer){
    if(!yer || !acikMi()) return;
    try{
      await hazirla();
      const r = await arka.sonResim();
      if(!r || !document.body.contains(yer)) return;
      yer.innerHTML = `<div class="ana-kart tp-son-resim" data-resim="${esc(r.id)}"><div class="ana-kart-baslik">Son Resim · ${esc(tarihYaz(r.tarih))}</div>
        <img src="${esc(r.kucuk)}" alt="" loading="lazy"><div class="ana-kart-isim">${esc(r.baslik)}</div></div>`;
      yer.querySelector('.ana-kart').onclick = ()=>{ activeSection='yazilar'; buildTopnav(); renderYazi(r.id, false, 'resimler'); };
    }catch(e){}
  }

  function kapaliSayfa(){
    icerik().innerHTML = `<div class="crumb"><b>Yazılar</b></div>
      <div class="empty-card"><div class="glyph">۞</div><h2>Yazılar ve Müzâkere</h2><p>Bu bölüm inşâallah yakında açılacak.</p></div>${footerHtml()}`;
  }

  /* ---------------- ana sayfa kartı ---------------- */
  async function sonYaziKartiDoldur(yer){
    if(!yer || !acikMi()) return;
    try{
      await hazirla();
      const y = await arka.sonYazi();
      if(!y || !document.body.contains(yer)) return;
      yer.innerHTML = `<div class="ana-kart" data-yazi="${esc(y.id)}"><div class="ana-kart-baslik">Son Yazı · ${esc(tarihYaz(y.tarih))}</div><div class="ana-kart-isim">${esc(y.baslik)}</div></div>`;
      yer.querySelector('.ana-kart').onclick = ()=>{ activeSection='yazilar'; buildTopnav(); renderYazi(y.id); };
    }catch(e){ /* sessizce geç */ }
  }

  /* ---------------- TOPLULUK SEKMELERİ ---------------- */
  function sekmelerHtml(aktif){
    const s = [['yazilar','Yazılar'],['resimler','Resimler'],['sohbet','Sohbet Odaları'],['profil','Profilim']];
    return `<div class="evrad-sekmeler" role="tablist" aria-label="Topluluk">${s.map(([id,ad])=>`<button type="button" role="tab" class="evrad-sekme${aktif===id?' aktif':''}" aria-selected="${aktif===id}" data-tp-sekme="${id}">${ad}</button>`).join('')}</div>`;
  }
  function sekmeleriBagla(){
    icerik().querySelectorAll('[data-tp-sekme]').forEach(b=> b.onclick = ()=>{
      const id = b.dataset.tpSekme;
      if(id==='yazilar') renderListe(); else if(id==='resimler') renderResimler(); else if(id==='sohbet') renderSohbetListe(); else renderProfil();
    });
  }
  function saatYaz(t){
    if(!t) return '';
    const d = t instanceof Date ? t : new Date(t);
    const bugun = new Date();
    const saat = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    if(d.toDateString()===bugun.toDateString()) return saat;
    return `${d.getDate()} ${MILADI_AYLAR[d.getMonth()]} ${saat}`;
  }
  function cevrimiciYaz(t){
    if(!t) return '';
    const fark = (Date.now() - (t instanceof Date ? t : new Date(t)).getTime())/60000;
    return fark < 5 ? '<span class="cevrimici-nokta" aria-hidden="true"></span>Çevrimiçi' : 'Son görülme: ' + esc(tarihYaz(t));
  }
  async function hazirMi(){
    if(!acikMi()){ kapaliSayfa(); return false; }
    if(!arka){ yukleniyor(); try{ await hazirla(); }catch(e){ baglantiHatasi(); return false; } }
    return true;
  }

  /* ---------------- SOHBET ODALARI ---------------- */
  async function renderSohbetListe(yenidenCizim){
    setRoute('sohbet');
    gorunum = {tur:'sohbet'}; temizle();
    if(!(await hazirMi())) return;
    if(activeSection!=='yazilar' || !gorunum || gorunum.tur!=='sohbet') return;
    icerik().innerHTML = `
      <div class="crumb"><b>Topluluk</b><span class="sep">›</span>Sohbet Odaları</div>
      ${sekmelerHtml('sohbet')}
      <div class="tp-giris-kart">
        <span class="eyebrow">Sohbet Odaları</span>
        <h2>Kardeşlerinizle canlı sohbet</h2>
        <p>Odalardaki mesajlar anında görünür. Üye olarak sohbete katılabilir, duâ isteyebilir, birlikte vird takibi yapabilirsiniz. <span id="tpCevrimici"></span></p>
      </div>
      ${oturumCubuguHtml()}
      <div class="sohbet-odalar">${SOHBET_ODALARI.map(o=>`
        <button type="button" class="sohbet-oda-kart" data-oda="${esc(o.id)}">
          <span class="sohbet-oda-ikon" aria-hidden="true">${esc(o.ad[0])}</span>
          <span class="sohbet-oda-govde"><span class="sohbet-oda-ad">${esc(o.ad)}</span><span class="sohbet-oda-aciklama">${esc(o.aciklama)}</span><span class="sohbet-oda-son" data-son="${esc(o.id)}"></span></span>
          <span class="tp-devam" aria-hidden="true">›</span>
        </button>`).join('')}</div>
      ${arka.ses ? `<h3 class="sohbet-grup-baslik">Sesli Odalar</h3>
      <div class="sohbet-odalar">${SESLI_ODALAR.map(o=>`
        <button type="button" class="sohbet-oda-kart sesli" data-oda="${esc(o.id)}">
          <span class="sohbet-oda-ikon" aria-hidden="true">${IKON_MIKROFON}</span>
          <span class="sohbet-oda-govde"><span class="sohbet-oda-ad">${esc(o.ad)}</span><span class="sohbet-oda-aciklama">${esc(o.aciklama)}</span><span class="sohbet-oda-son" data-sesli="${esc(o.id)}"></span></span>
          <span class="tp-devam" aria-hidden="true">›</span>
        </button>`).join('')}</div>` : ''}
      ${footerHtml()}`;
    oturumCubuguBagla(); sekmeleriBagla();
    if(arka.ses) SESLI_ODALAR.forEach(async o=>{
      const n = await arka.ses.aktifSayisi(o.id);
      const e = icerik().querySelector(`[data-sesli="${o.id}"]`);
      if(e) e.innerHTML = n ? `<span class="cevrimici-nokta" aria-hidden="true"></span>Şu an ${n} kişi konuşuyor` : 'Şu an kimse yok — ilk siz katılın';
    });
    if(!yenidenCizim) window.scrollTo({top:0});
    icerik().querySelectorAll('[data-oda]').forEach(b=> b.onclick = ()=> renderOda(b.dataset.oda));
    arka.cevrimiciSayisi().then(n=>{ const e = document.getElementById('tpCevrimici'); if(e && n) e.innerHTML = `<span class="cevrimici-nokta" aria-hidden="true"></span>Şu an ${n} üye çevrimiçi.`; });
    SOHBET_ODALARI.forEach(async o=>{
      const m = await arka.odaOzeti(o.id);
      const e = icerik().querySelector(`[data-son="${o.id}"]`);
      if(e) e.textContent = m ? `${m.isim}: ${ozet(m.metin, 60)} · ${tarihYaz(m.tarih)}` : 'Henüz mesaj yok';
    });
  }

  async function renderOda(odaId, yenidenCizim){
    if(SESLI_ODALAR.some(o=>o.id===odaId)) return renderSesliOda(odaId, yenidenCizim);
    const oda = SOHBET_ODALARI.find(o=>o.id===odaId);
    if(!oda){ renderSohbetListe(); return; }
    setRoute('sohbet/'+odaId);
    gorunum = {tur:'oda', id:odaId}; temizle();
    if(!(await hazirMi())) return;
    if(activeSection!=='yazilar' || !gorunum || gorunum.id!==odaId) return;
    const yazabilir = kullanici && kullanici.dogrulandi;
    icerik().innerHTML = `
      <div class="back-bar"><button class="back-btn" id="tpGeri">‹ Sohbet Odaları</button><span class="back-current">${esc(oda.ad)}</span></div>
      <div class="sohbet-oda">
        <div class="sohbet-bas">
          <div><h2>${esc(oda.ad)}</h2><div class="tp-kucuk">${esc(oda.aciklama)} <span id="tpCevrimici"></span></div></div>
        </div>
        ${oturumCubuguHtml()}
        <details class="tp-adab"><summary>Sohbet âdâbı</summary>
          <ul>
            <li>Selâmlaşmaya, edebe ve hürmete riâyet ediniz; tartışma, gıybet ve siyâsî konulardan sakınınız.</li>
            <li>Telefon, adres gibi kişisel bilgilerinizi paylaşmayınız.</li>
            <li>Uygunsuz mesajları «Bildir» ile yönetime iletebilirsiniz. Kurallara uymayan mesajlar silinir.</li>
          </ul>
        </details>
        <div class="sohbet-mesajlar" id="tpMesajlar" aria-live="polite" aria-label="Mesajlar"><div class="tp-bos">Mesajlar yükleniyor…</div></div>
        ${yazabilir ? `<form class="sohbet-yaz" id="tpSohbetForm">
            <label for="tpSohbetMetin" class="tp-gizli">Mesajınız</label>
            <textarea id="tpSohbetMetin" rows="1" maxlength="${MESAJ_AZAMI}" placeholder="Mesajınızı yazın… (Enter ile gönderilir)"></textarea>
            <button type="submit" class="tp-btn tp-btn-ana" aria-label="Gönder">Gönder</button>
          </form>`
          : `<div class="sohbet-giris">${kullanici ? 'Mesaj yazmak için e-posta adresinizi doğrulayın.' : 'Sohbete katılmak için <button class="tp-link" data-tp="giris">giriş yapın veya üye olun</button>.'}</div>`}
      </div>
      ${footerHtml()}`;
    oturumCubuguBagla();
    icerik().querySelectorAll('.sohbet-giris [data-tp="giris"]').forEach(b=> b.onclick = ()=> girisPenceresi());
    document.getElementById('tpGeri').onclick = ()=> renderSohbetListe();
    if(!yenidenCizim) window.scrollTo({top:0});
    arka.cevrimiciSayisi().then(n=>{ const e = document.getElementById('tpCevrimici'); if(e && n) e.innerHTML = ` · <span class="cevrimici-nokta" aria-hidden="true"></span>${n} üye çevrimiçi`; });

    const kutu = document.getElementById('tpMesajlar');
    let ilkYukleme = true;
    dinleyiciler.push(arka.mesajlariDinle(odaId, mesajlar=>{
      const altta = kutu.scrollHeight - kutu.scrollTop - kutu.clientHeight < 80;
      if(!mesajlar.length){ kutu.innerHTML = `<div class="tp-bos">Henüz mesaj yok. İlk selâmı siz verin.</div>`; return; }
      let oncekiGun = '';
      kutu.innerHTML = mesajlar.map(m=>{
        const benim = kullanici && m.uid===kullanici.uid;
        const yonetici = yetkili();
        const gun = m.tarih ? new Date(m.tarih).toDateString() : '';
        const ayrac = gun && gun!==oncekiGun ? `<div class="sohbet-gun"><span>${esc(tarihYaz(m.tarih)==='az önce' || new Date(m.tarih).toDateString()===new Date().toDateString() ? 'Bugün' : tamTarih(m.tarih).split(',')[0])}</span></div>` : '';
        oncekiGun = gun || oncekiGun;
        const aks = [];
        if(benim || yonetici) aks.push(`<button class="tp-link tp-tehlike" data-msil="${esc(m.id)}">Sil</button>`);
        if(kullanici && !benim) aks.push(`<button class="tp-link" data-mbildir="${esc(m.id)}">Bildir</button>`);
        return `${ayrac}<div class="sohbet-mesaj${benim?' benim':''}">
          ${benim ? '' : `<a class="tp-avatar" href="/uye/${encodeURIComponent(m.uid)}" aria-label="${esc(m.isim)} profili">${basHarf(m.isim)}</a>`}
          <div class="sohbet-balon">
            ${benim ? '' : `<a class="tp-isim" href="/uye/${encodeURIComponent(m.uid)}">${esc(m.isim)}</a>`}
            <div class="sohbet-metin">${yorumBicimle(m.metin)}</div>
            <div class="sohbet-alt"><span class="tp-tarih">${esc(saatYaz(m.tarih))}</span>${aks.length ? `<span class="sohbet-aks">${aks.join(' · ')}</span>` : ''}</div>
          </div>
        </div>`;
      }).join('');
      if(ilkYukleme || altta){ kutu.scrollTop = kutu.scrollHeight; }
      ilkYukleme = false;
      kutu.querySelectorAll('[data-msil]').forEach(b=> b.onclick = async ()=>{
        if(!confirm('Bu mesaj silinsin mi?')) return;
        try{ await arka.mesajSil(odaId, b.dataset.msil); }catch(e){ bildirimGoster(hataMesaji(e)); }
      });
      kutu.querySelectorAll('[data-mbildir]').forEach(b=> b.onclick = async ()=>{
        const neden = prompt('Bu mesajı neden uygunsuz buluyorsunuz? (isteğe bağlı)');
        if(neden===null) return;
        try{ await arka.mesajBildir(odaId, b.dataset.mbildir, neden); bildirimGoster('Bildiriminiz yönetime iletildi.'); }catch(e){ bildirimGoster(hataMesaji(e)); }
      });
    }, ()=>{ kutu.innerHTML = `<div class="tp-bos">Mesajlar yüklenemedi.</div>`; }));

    const f = document.getElementById('tpSohbetForm');
    if(f){
      const t = f.querySelector('textarea');
      const boyutla = ()=>{ t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; };
      t.addEventListener('input', boyutla);
      t.addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); f.requestSubmit(); } });
      f.onsubmit = async (e)=>{
        e.preventDefault();
        const metin = t.value.trim();
        if(!metin) return;
        if(Date.now() - sonMesajZamani < 3000){ bildirimGoster('Lütfen biraz yavaş yazın.'); return; }
        sonMesajZamani = Date.now();
        const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
        try{ await arka.mesajGonder(odaId, metin); t.value = ''; boyutla(); kutu.scrollTop = kutu.scrollHeight; }
        catch(err){ bildirimGoster(hataMesaji(err)); }
        finally{ btn.disabled = false; t.focus(); }
      };
    }
  }

  /* ---------------- SESLİ ODALAR ---------------- */
  const IKON_MIKROFON = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="7" y="2.5" width="6" height="10" rx="3" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  const IKON_MIKROFON_KAPALI = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="7" y="2.5" width="6" height="10" rx="3" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5M3 3l14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  function oturumKimligi(){ return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function aktifMi(k){ return k.sonGorulme && (Date.now() - k.sonGorulme.getTime()) < SES_AKTIF_MS; }

  // Odadan çık (sayfadan ayrılırken de çağrılır)
  function sesliAyril(sessizce){
    if(!sesli) return;
    const s = sesli; sesli = null;
    clearInterval(s.nabizZ);
    try{ s.motor && s.motor.kapat(); }catch(e){}
    Object.values(s.sesler).forEach(a=>{ try{ a.srcObject = null; a.remove(); }catch(e){} });
    window.removeEventListener('pagehide', s.sayfaKapandi);
    if(arka && arka.ses) arka.ses.ayril(s.odaId);
    if(!sessizce) bildirimGoster('Odadan ayrıldınız.');
  }

  async function renderSesliOda(odaId, yenidenCizim){
    const oda = SESLI_ODALAR.find(o=>o.id===odaId);
    if(!oda){ renderSohbetListe(); return; }
    setRoute('sohbet/'+odaId);
    gorunum = {tur:'sesli', id:odaId};
    if(sesli && sesli.odaId===odaId){ dinleyiciler.forEach(f=>{ try{ f(); }catch(e){} }); dinleyiciler = []; }  // odadayken sadece dinleyicileri yenile
    else temizle();
    if(!(await hazirMi())) return;
    if(activeSection!=='yazilar' || !gorunum || gorunum.id!==odaId) return;
    if(!arka.ses){ renderSohbetListe(); return; }
    const destek = SesMotoru.mikrofonDestekliMi();
    const katilabilir = kullanici && kullanici.dogrulandi;
    icerik().innerHTML = `
      <div class="back-bar"><button class="back-btn" id="tpGeri">‹ Sohbet Odaları</button><span class="back-current">${esc(oda.ad)}</span></div>
      <div class="sohbet-oda sesli-oda">
        <div class="sohbet-bas"><div><h2>${esc(oda.ad)}</h2><div class="tp-kucuk">${esc(oda.aciklama)} · en fazla ${SES_AZAMI} kişi</div></div></div>
        ${oturumCubuguHtml()}
        <details class="tp-adab"><summary>Sesli oda âdâbı</summary>
          <ul>
            <li>Konuşmadığınız zaman mikrofonunuzu kapalı tutun; sırayla ve edeple konuşun.</li>
            <li>Mümkünse kulaklık kullanın; böylece yankı ve uğultu olmaz.</li>
            <li>Konuşmalar kaydedilmez ve sunucudan geçmez; ses doğrudan katılımcılar arasında iletilir.</li>
            <li>Uygunsuz davranan kişiyi yönetim odadan çıkarabilir.</li>
          </ul>
        </details>
        <div class="sesli-kisiler" id="sesKisiler" aria-live="polite"><div class="tp-bos">Odadakiler yükleniyor…</div></div>
        <div class="sesli-kontrol" id="sesKontrol"></div>
        <div class="tp-kucuk sesli-not" id="sesNot"></div>
      </div>
      ${footerHtml()}`;
    oturumCubuguBagla();
    document.getElementById('tpGeri').onclick = ()=> renderSohbetListe();
    if(!yenidenCizim) window.scrollTo({top:0});

    let kisiler = [];
    const durumlar = {};
    function kontrolCiz(){
      const k = document.getElementById('sesKontrol'); if(!k) return;
      const aktifler = kisiler.filter(aktifMi);
      const icerde = !!(sesli && sesli.odaId===odaId);
      if(icerde){
        const acik = sesli.motor && sesli.motor.mikrofonAcikMi();
        k.innerHTML = `<button type="button" class="tp-btn sesli-mik${acik?' acik':''}" id="sesMik" aria-pressed="${acik}">${acik?IKON_MIKROFON:IKON_MIKROFON_KAPALI}<span>${acik?'Mikrofon açık':'Mikrofon kapalı'}</span></button>
          <button type="button" class="tp-btn tp-tehlike-btn" id="sesAyril">Odadan ayrıl</button>`;
        document.getElementById('sesMik').onclick = ()=>{
          if(!sesli || !sesli.motor) return;
          const yeni = !sesli.motor.mikrofonAcikMi();
          sesli.motor.mikrofon(yeni);
          arka.ses.nabiz(odaId, !yeni).catch(()=>{});
          kontrolCiz();
        };
        document.getElementById('sesAyril').onclick = ()=>{ sesliAyril(); kontrolCiz(); kisileriCiz(); };
      } else if(!destek){
        k.innerHTML = `<div class="sohbet-giris">Bu tarayıcı sesli sohbeti desteklemiyor. Güncel Chrome, Safari veya Edge kullanın.</div>`;
      } else if(!kullanici){
        k.innerHTML = `<div class="sohbet-giris">Sesli sohbete katılmak için <button class="tp-link" data-tp="giris">giriş yapın veya üye olun</button>.</div>`;
        k.querySelector('[data-tp="giris"]').onclick = ()=> girisPenceresi();
      } else if(!katilabilir){
        k.innerHTML = `<div class="sohbet-giris">Sesli sohbete katılmak için e-posta adresinizi doğrulayın.</div>`;
      } else if(aktifler.length >= SES_AZAMI){
        k.innerHTML = `<div class="sohbet-giris">Oda şu an dolu (${SES_AZAMI} kişi). Biraz sonra tekrar deneyin.</div>`;
      } else {
        k.innerHTML = `<button type="button" class="tp-btn tp-btn-ana sesli-katil" id="sesKatil">${IKON_MIKROFON}<span>Odaya katıl</span></button>
          <span class="tp-kucuk">Odaya mikrofonunuz kapalı olarak girersiniz.</span>`;
        document.getElementById('sesKatil').onclick = katil;
      }
    }
    function kisileriCiz(){
      const kutu = document.getElementById('sesKisiler'); if(!kutu) return;
      const aktifler = kisiler.filter(aktifMi).sort((a,b)=>(a.giris||0)-(b.giris||0));
      const yonetici = yetkili();
      if(!aktifler.length){ kutu.innerHTML = `<div class="tp-bos">Odada şu an kimse yok. İlk siz katılın.</div>`; return; }
      kutu.innerHTML = aktifler.map(k=>{
        const ben = kullanici && k.uid===kullanici.uid;
        const d = durumlar[k.uid];
        const baglaniyor = sesli && !ben && d && d!=='connected';
        return `<div class="sesli-kisi${k.sessiz?' sessiz':''}" data-kisi="${esc(k.uid)}">
          <span class="sesli-avatar">${basHarf(k.isim)}<span class="sesli-mik-rozet" aria-label="${k.sessiz?'Mikrofon kapalı':'Mikrofon açık'}">${k.sessiz?IKON_MIKROFON_KAPALI:IKON_MIKROFON}</span></span>
          <span class="sesli-isim">${esc(k.isim)}${ben?' <span class="tp-kucuk">(siz)</span>':''}</span>
          ${baglaniyor ? `<span class="tp-kucuk sesli-durum">${d==='failed'?'bağlanamadı':'bağlanıyor…'}</span>` : ''}
          ${yonetici && !ben ? `<button class="tp-link tp-tehlike" data-cikar="${esc(k.uid)}">Odadan çıkar</button>` : ''}
        </div>`;
      }).join('');
      kutu.querySelectorAll('[data-cikar]').forEach(b=> b.onclick = async ()=>{
        if(!confirm('Bu kişi odadan çıkarılsın mı?')) return;
        try{ await arka.ses.cikar(odaId, b.dataset.cikar); }catch(e){ bildirimGoster(hataMesaji(e)); }
      });
    }
    function seviyeGoster(uid, seviye){
      const e = document.querySelector(`.sesli-kisi[data-kisi="${CSS.escape(uid)}"] .sesli-avatar`);
      if(e) e.style.setProperty('--seviye', seviye > 0.08 ? Math.min(1, seviye).toFixed(2) : '0');
    }

    async function katil(){
      const btn = document.getElementById('sesKatil'); if(btn) btn.disabled = true;
      const not = document.getElementById('sesNot');
      if(not) not.textContent = 'Mikrofon izni isteniyor…';
      const oturum = oturumKimligi();
      try{
        const ice = await SesMotoru.iceSunuculariAl(typeof SES_TURN_ADRESI!=='undefined' ? SES_TURN_ADRESI : '', ()=> arka.ses.tokenAl());
        const durum = { odaId, oturum, sesler:{}, motor:null, nabizZ:null, sayfaKapandi:null, gorulduBen:false };
        durum.motor = await SesMotoru.baslat({
          benim:{ uid:kullanici.uid, oturum }, ice:ice.liste,
          adaptor: arka.ses.adaptor(odaId, oturum),
          olaylar:{
            durum(uid, d){ durumlar[uid] = d; kisileriCiz(); },
            seviye: seviyeGoster,
            akis(uid, akis){
              let a = durum.sesler[uid];
              if(!akis){ if(a){ a.srcObject = null; a.remove(); delete durum.sesler[uid]; } return; }
              if(!a){ a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline',''); a.className = 'tp-gizli'; document.body.appendChild(a); durum.sesler[uid] = a; }
              a.srcObject = akis;
              a.play().catch(()=>{ const n = document.getElementById('sesNot'); if(n) n.innerHTML = 'Sesi duymak için <button class="tp-link" id="sesOynat">buraya dokunun</button>.'; const b = document.getElementById('sesOynat'); if(b) b.onclick = ()=>{ Object.values(durum.sesler).forEach(x=> x.play().catch(()=>{})); n.textContent=''; }; });
            }
          }
        });
        sesli = durum;
        await arka.ses.katil(odaId, oturum, true);
        durum.nabizZ = setInterval(()=>{ if(sesli===durum) arka.ses.nabiz(odaId, !durum.motor.mikrofonAcikMi()).catch(()=>{}); }, 15000);
        durum.sayfaKapandi = ()=> sesliAyril(true);
        window.addEventListener('pagehide', durum.sayfaKapandi);
        if(not) not.textContent = ice.turn ? '' : 'Not: Aktarma sunucusu kullanılamadı; bazı mobil hatlarda ses gitmeyebilir.';
        kontrolCiz(); kisileriCiz();
        motoraBildir();
      }catch(e){
        sesliAyril(true);
        const izin = e && (e.name==='NotAllowedError' || e.name==='SecurityError');
        if(not) not.textContent = izin ? 'Mikrofon izni verilmedi. Tarayıcının adres çubuğundaki kilit simgesinden mikrofona izin verip tekrar deneyin.'
                                  : (e && e.name==='NotFoundError') ? 'Cihazda mikrofon bulunamadı.' : 'Odaya katılınamadı: ' + hataMesaji(e);
        if(btn) btn.disabled = false;
        kontrolCiz();
      }
    }
    function motoraBildir(){
      if(!sesli || sesli.odaId!==odaId || !sesli.motor) return;
      sesli.motor.katilimcilariGuncelle(kisiler.filter(k=> aktifMi(k) && k.uid!==kullanici.uid && k.oturum).map(k=>({uid:k.uid, oturum:k.oturum})));
    }

    dinleyiciler.push(arka.ses.katilimcilariDinle(odaId, l=>{
      kisiler = l;
      if(sesli && sesli.odaId===odaId && kullanici){
        const ben = l.find(k=>k.uid===kullanici.uid);
        if(ben) sesli.gorulduBen = true;
        else if(sesli.gorulduBen){ sesliAyril(true); bildirimGoster('Yönetim tarafından odadan çıkarıldınız.'); }
      }
      kontrolCiz(); kisileriCiz(); motoraBildir();
    }, ()=>{ const k = document.getElementById('sesKisiler'); if(k) k.innerHTML = '<div class="tp-bos">Oda bilgisi yüklenemedi.</div>'; }));
    // Odada nabız atmayanları düşürmek için listeyi periyodik yeniden değerlendir
    const yenile = setInterval(()=>{ kisileriCiz(); kontrolCiz(); motoraBildir(); }, 20000);
    dinleyiciler.push(()=> clearInterval(yenile));
    kontrolCiz();
  }

  /* ---------------- ÜYE PROFİLİ ---------------- */
  async function renderProfil(uid, yenidenCizim){
    setRoute(uid ? 'uye/'+encodeURIComponent(uid) : 'profil');
    gorunum = {tur:'profil', id:uid||null}; temizle();
    if(!(await hazirMi())) return;
    const kendi = !uid || (kullanici && uid===kullanici.uid);
    if(kendi && !kullanici){
      icerik().innerHTML = `<div class="crumb"><b>Topluluk</b><span class="sep">›</span>Profilim</div>${sekmelerHtml('profil')}
        <div class="empty-card"><div class="glyph">۞</div><h2>Profiliniz</h2><p>Profil sayfanızı görmek ve sohbetlere katılmak için üye olun veya giriş yapın.</p><p><button class="tp-btn tp-btn-ana" data-tp="giris">Giriş yap / Üye ol</button></p></div>${footerHtml()}`;
      sekmeleriBagla();
      icerik().querySelector('[data-tp="giris"]').onclick = ()=> girisPenceresi();
      return;
    }
    const hedefUid = kendi ? kullanici.uid : uid;
    let p = null;
    try{ p = await arka.profilGetir(hedefUid); }catch(e){}
    if(!gorunum || gorunum.tur!=='profil') return;
    if(!p && !kendi){
      icerik().innerHTML = `<div class="crumb"><b>Topluluk</b></div><div class="empty-card"><div class="glyph">۞</div><h2>Üye bulunamadı</h2><p>Bu üyelik silinmiş olabilir.</p></div>${footerHtml()}`;
      return;
    }
    p = p || {isim:kullanici.isim, hakkinda:'', sehir:''};
    // Kişisel istatistikler (bu cihazda tutulan bilgiler)
    let istat = '';
    if(kendi){
      const z = jsonOku('em_zikirmatik', {}); const fav = favoriler().length; const seri = seriGunSayisi();
      const bugun = (okunanlar()[tarihAnahtari(new Date())]||[]).length;
      istat = `<div class="profil-istat">
        <div><b>${seri}</b><span>gün aralıksız vird</span></div>
        <div><b>${bugun}</b><span>bugün okunan vird</span></div>
        <div><b>${Number(z.toplam||0).toLocaleString('tr-TR')}</b><span>zikirmatik toplamı</span></div>
        <div><b>${fav}</b><span>favori</span></div>
      </div><p class="tp-kucuk" style="text-align:center; margin-top:6px;">Bu istatistikler sadece bu cihazda tutulur ve başkalarına gösterilmez.</p>`;
    }
    icerik().innerHTML = `
      ${kendi ? `<div class="crumb"><b>Topluluk</b><span class="sep">›</span>Profilim</div>${sekmelerHtml('profil')}` : `<div class="back-bar"><button class="back-btn" id="tpGeri">‹ Geri</button><span class="back-current">${esc(p.isim)}</span></div>`}
      <div class="profil-kart">
        <div class="profil-avatar" aria-hidden="true">${basHarf(p.isim)}</div>
        <h2>${esc(p.isim)}${rolRozeti(kendi ? kullanici : p)}${!kendi && p.engelli ? ' <span class="tp-rozet tp-rozet-gizli">Engelli</span>' : ''}</h2>
        <div class="tp-kucuk profil-meta">${p.sehir ? esc(p.sehir)+' · ' : ''}${p.katilim ? 'Katılım: '+esc(`${new Date(p.katilim).getDate()} ${MILADI_AYLAR[new Date(p.katilim).getMonth()]} ${new Date(p.katilim).getFullYear()}`) : ''}${!kendi && p.sonGorulme ? ' · '+cevrimiciYaz(p.sonGorulme) : ''}</div>
        ${p.hakkinda ? `<p class="profil-hakkinda">${esc(p.hakkinda)}</p>` : (kendi ? '' : '')}
        ${istat}
        ${!kendi && yetkili() && arka.uyeEngelle && !p.yonetici ? `<div class="tp-satir profil-yetki">
          ${kullanici.yonetici && arka.rolDegistir ? `<button class="tp-btn" data-tp="rol">${p.moderator ? 'Moderatörlükten al' : 'Moderatör yap'}</button>` : ''}
          ${kullanici.yonetici || !p.moderator ? `<button class="tp-btn${p.engelli ? '' : ' tp-tehlike-btn'}" data-tp="engel">${p.engelli ? 'Engeli kaldır' : 'Üyeyi engelle'}</button>` : ''}
        </div>` : ''}
      </div>
      ${kendi ? `<form class="tp-form profil-form" id="tpProfilForm">
          <h3>Profilimi düzenle</h3>
          <div class="form-field"><label for="tpPIsim">Görünecek isim</label><input id="tpPIsim" maxlength="40" required value="${esc(p.isim)}"></div>
          <div class="form-field"><label for="tpPSehir">Şehir <span style="font-weight:400;">(isteğe bağlı)</span></label><input id="tpPSehir" maxlength="40" value="${esc(p.sehir||'')}"></div>
          <div class="form-field"><label for="tpPHakkinda">Hakkımda <span style="font-weight:400;">(isteğe bağlı, en fazla 300 harf)</span></label><textarea id="tpPHakkinda" rows="3" maxlength="300">${esc(p.hakkinda||'')}</textarea></div>
          <div class="tp-satir"><button type="submit" class="tp-btn tp-btn-ana">Kaydet</button><span class="tp-bosluk"></span><button type="button" class="tp-btn" data-tp="hesabim">Hesap ayarları</button></div>
        </form>` : ''}
      ${footerHtml()}`;
    if(!yenidenCizim) window.scrollTo({top:0});
    if(kendi){
      sekmeleriBagla();
      icerik().querySelector('[data-tp="hesabim"]').onclick = ()=> hesabimPenceresi();
      document.getElementById('tpProfilForm').onsubmit = async (e)=>{
        e.preventDefault();
        const isim = document.getElementById('tpPIsim').value.trim();
        if(isim.length < 2){ bildirimGoster('İsim en az 2 harf olmalı.'); return; }
        if(isimYasak(isim)){ bildirimGoster(ISIM_YASAK_MESAJ); return; }
        try{
          await arka.profilKaydet({ isim, sehir:document.getElementById('tpPSehir').value.trim(), hakkinda:document.getElementById('tpPHakkinda').value.trim() });
          bildirimGoster('Profiliniz kaydedildi.');
          renderProfil(null, true);
        }catch(err){ bildirimGoster(hataMesaji(err)); }
      };
    } else {
      document.getElementById('tpGeri').onclick = ()=> history.length > 1 ? history.back() : renderSohbetListe();
      const rb = icerik().querySelector('[data-tp="rol"]');
      if(rb) rb.onclick = async ()=>{
        const yeni = !p.moderator;
        if(!confirm(yeni ? `${p.isim} moderatör yapılsın mı? Şikâyetleri inceleyip yorum ve mesajları kaldırabilecek, üyeleri engelleyebilecek.` : `${p.isim} moderatörlükten alınsın mı?`)) return;
        try{ await arka.rolDegistir(hedefUid, yeni); bildirimGoster(yeni ? 'Üye moderatör yapıldı.' : 'Moderatörlük kaldırıldı.'); renderProfil(hedefUid, true); }catch(e){ bildirimGoster(hataMesaji(e)); }
      };
      const eb = icerik().querySelector('[data-tp="engel"]');
      if(eb) eb.onclick = async ()=>{
        const yeni = !p.engelli;
        if(yeni && !confirm(`${p.isim} engellensin mi? Giriş yapamaz, yorum ve mesaj yazamaz.`)) return;
        try{ await arka.uyeEngelle(hedefUid, yeni); bildirimGoster(yeni ? 'Üye engellendi.' : 'Engel kaldırıldı.'); renderProfil(hedefUid, true); }catch(e){ bildirimGoster(hataMesaji(e)); }
      };
    }
  }

  /* ---------------- ana sayfa: sohbet odaları kartı ---------------- */
  async function sohbetKartiDoldur(yer){
    if(!yer || !acikMi()) return;
    try{
      await hazirla();
      if(!document.body.contains(yer)) return;
      yer.innerHTML = `<div class="ana-kart ana-kart-liste sohbet-ana">
        <div class="ana-kart-baslik">Sohbet Odaları <span class="sohbet-cevrimici" id="anaCevrimici"></span></div>
        ${SOHBET_ODALARI.map(o=>`<div class="sohbet-oda-satir" data-oda="${esc(o.id)}"><span class="sohbet-oda-ad">${esc(o.ad)}</span><span class="sohbet-oda-son" data-son="${esc(o.id)}">${esc(o.aciklama)}</span></div>`).join('')}
        ${arka.ses ? `<div class="sohbet-oda-satir" data-oda="${esc(SESLI_ODALAR[0].id)}"><span class="sohbet-oda-ad">🎙 Sesli Odalar</span><span class="sohbet-oda-son">${SESLI_ODALAR.map(o=>esc(o.ad)).join(' · ')}</span></div>` : ''}
      </div>`;
      yer.querySelectorAll('[data-oda]').forEach(n=> n.onclick = ()=>{ activeSection = 'yazilar'; buildTopnav(); if(SESLI_ODALAR.some(o=>o.id===n.dataset.oda)) renderSohbetListe(); else renderOda(n.dataset.oda); });
      arka.cevrimiciSayisi().then(n=>{ const e = document.getElementById('anaCevrimici'); if(e && n) e.innerHTML = `<span class="cevrimici-nokta" aria-hidden="true"></span>${n} çevrimiçi`; });
      SOHBET_ODALARI.forEach(async o=>{
        const m = await arka.odaOzeti(o.id);
        const e = yer.querySelector(`[data-son="${o.id}"]`);
        if(e && m) e.textContent = `${m.isim}: ${ozet(m.metin, 48)} · ${tarihYaz(m.tarih)}`;
      });
    }catch(e){}
  }

  return { robot:{ yukle:robotYukle, cevap:robotCevabi, sifirla:robotSifirla }, iletisimGonder: async (o)=>{ await hazirla(); if(!arka || !arka.iletisimGonder) throw {code:'yok'}; return arka.iletisimGonder(o); }, acikMi, renderListe, renderYazi: (id)=>renderYazi(id), renderResimler: ()=>renderResimler(), renderResim: (id)=>renderYazi(id, false, 'resimler'), sonResimKartiDoldur, sonYaziKartiDoldur, temizle,
    renderSohbetListe: ()=>renderSohbetListe(), renderOda: (id)=>renderOda(id), renderProfil: (uid)=>renderProfil(uid), sohbetKartiDoldur };
})();
