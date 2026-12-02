/* ================= HESAPLA EŞİTLEME =================
   İsteyen üye, cihazda tutulan kişisel kayıtlarını (kaza, alışkanlık, vird okuma, zikir defteri,
   Kur'ân işareti ve hatimler, favoriler) hesabına yedekler; başka cihazda giriş yapınca aynı kayıtlar gelir.
   - Varsayılan olarak KAPALI; her cihazda ayrıca açılır (em_esitle_acik).
   - Her anahtar için son değişiklik zamanı tutulur (em_esitle_zaman); yeni olan kazanır.
   - Değişiklikler 4 sn bekletilip tek seferde gönderilir. */
const Esitle = (()=>{
  const ANAHTARLAR = ['em_kaza', 'em_aliskanlik', 'em_okunan', 'em_zikir_defter', 'em_kuran', 'em_favoriler'];
  const ADLAR = {em_kaza:'Kaza takibi', em_aliskanlik:'Alışkanlıklar', em_okunan:'Vird okuma', em_zikir_defter:'Zikir defteri', em_kuran:"Kur'ân işareti ve hatimler", em_favoriler:'Favoriler'};
  // Çevrimdışı Android uygulamasında topluluk sunucusu kullanılmaz
  const API = ()=> (typeof TOPLULUK_API!=='undefined' && TOPLULUK_API && !window.UYGULAMA_ICI) ? String(TOPLULUK_API).replace(/\/+$/,'') : '';
  const token = ()=>{ try{ return localStorage.getItem('em_oturum'); }catch(e){ return null; } };
  const ham = (k)=>{ try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const hamYaz = (k, v)=>{ try{ localStorage.setItem(k, v); }catch(e){} };
  const zamanlar = ()=>{ try{ return JSON.parse(ham('em_esitle_zaman')) || {}; }catch(e){ return {}; } };
  const zamanYaz = (z)=> hamYaz('em_esitle_zaman', JSON.stringify(z));
  const acik = ()=> ham('em_esitle_acik') === '1' && !!token() && !!API();
  let bekleyen = new Set(), zz = null, yaziyor = false, sonDurum = '';

  async function istek(yontem, yol, govde){
    const r = await fetch(API() + yol, { method: yontem, headers: Object.assign({ Authorization: 'Bearer ' + token() }, govde ? {'Content-Type':'application/json'} : {}), body: govde ? JSON.stringify(govde) : undefined });
    const d = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(d.hata || ('http-' + r.status));
    return d;
  }
  // hafizaYaz her çağrıldığında: izlenen bir anahtarsa zamanı güncelle ve göndermeyi planla
  function degisti(k){
    if(yaziyor || !ANAHTARLAR.includes(k)) return;
    const z = zamanlar(); z[k] = Date.now(); zamanYaz(z);
    if(!acik()) return;
    bekleyen.add(k); clearTimeout(zz); zz = setTimeout(gonder, 4000);
  }
  async function gonder(){
    if(!acik() || !bekleyen.size) return;
    const liste = [...bekleyen]; bekleyen = new Set();
    const z = zamanlar();
    try{
      await istek('PUT', '/api/esitle', { kayitlar: liste.map(k=> ({ anahtar:k, veri: ham(k) || '', zaman: z[k] || Date.now() })) });
      sonDurum = 'tamam'; hamYaz('em_esitle_son', String(Date.now()));
    }catch(e){ liste.forEach(k=> bekleyen.add(k)); sonDurum = 'hata'; clearTimeout(zz); zz = setTimeout(gonder, 60000); }
    durumGuncelle();
  }
  // Sunucudakini al; yeni olanı her iki tarafa yaz. Değişen varsa açık sayfayı yenile.
  async function cek(ilk){
    if(!acik()) return false;
    let d; try{ d = await istek('GET', '/api/esitle'); }catch(e){ sonDurum = 'hata'; durumGuncelle(); return false; }
    const z = zamanlar(), uzak = d.kayitlar || {};
    let degisen = false;
    ANAHTARLAR.forEach(k=>{
      const u = uzak[k], yerel = z[k] || 0;
      if(u && u.zaman > yerel){
        if(u.veri !== ham(k)){ yaziyor = true; hamYaz(k, u.veri); yaziyor = false; degisen = true; }
        z[k] = u.zaman;
      } else if(ham(k) !== null && (!u || yerel > u.zaman)){ bekleyen.add(k); }
    });
    zamanYaz(z);
    hamYaz('em_esitle_son', String(Date.now())); sonDurum = 'tamam';
    if(bekleyen.size) await gonder();
    if(degisen && !ilk) sayfayiYenile();
    durumGuncelle();
    return degisen;
  }
  function sayfayiYenile(){
    try{ if(typeof route === 'function') route(); }catch(e){}
  }
  // Açarken: iki tarafta da kayıt varsa hangisinin kullanılacağını sor
  async function ac(){
    if(!token()){ bildirimGoster('Önce üye girişi yapın.'); yolaGit('profil'); return; }
    let d; try{ d = await istek('GET', '/api/esitle'); }catch(e){ bildirimGoster('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.'); return; }
    const uzak = d.kayitlar || {};
    const cakisan = ANAHTARLAR.filter(k=> uzak[k] && uzak[k].veri && ham(k) !== null && ham(k) !== uzak[k].veri);
    const z = zamanlar();
    if(cakisan.length){
      const secim = await secimSor(cakisan);
      if(!secim) return;
      cakisan.forEach(k=>{ z[k] = secim === 'hesap' ? 0 : Date.now() + 1; });
    } else {
      // Çakışma yoksa: hesapta olup cihazda olmayan gelir, cihazda olup hesapta olmayan gider
      ANAHTARLAR.forEach(k=>{ if(!uzak[k] && ham(k) !== null) z[k] = z[k] || Date.now(); if(uzak[k] && ham(k) === null) z[k] = 0; });
    }
    zamanYaz(z);
    hamYaz('em_esitle_acik', '1');
    const degisen = await cek(true);
    bildirimGoster('Eşitleme açıldı.');
    if(degisen) sayfayiYenile(); else durumGuncelle();
  }
  function kapat(){ hamYaz('em_esitle_acik', '0'); bildirimGoster('Eşitleme bu cihazda kapatıldı. Kayıtlarınız cihazda kalır.'); durumGuncelle(); }
  async function hesaptanSil(){
    if(!confirm('Hesabınızdaki eşitleme kayıtları silinsin mi? Bu cihazdaki kayıtlar silinmez. Bu işlem geri alınamaz.')) return;
    try{ await istek('DELETE', '/api/esitle'); hamYaz('em_esitle_acik', '0'); bildirimGoster('Hesaptaki kayıtlar silindi; eşitleme kapatıldı.'); }
    catch(e){ bildirimGoster('Silinemedi. Daha sonra tekrar deneyin.'); }
    durumGuncelle();
  }
  function secimSor(cakisan){
    return new Promise(coz=>{
      const o = document.createElement('div'); o.className = 'tp-pencere-arka';
      o.innerHTML = `<div class="tp-pencere tk-pencere" role="dialog" aria-modal="true" aria-label="Eşitleme"><button class="tp-kapat" type="button" aria-label="Kapat">×</button>
        <h3>Hangi kayıtlar kullanılsın?</h3>
        <p class="tk-aciklama">Hem bu cihazda hem de hesabınızda farklı kayıtlar var: <b>${cakisan.map(k=> ADLAR[k]).join(', ')}</b>. Seçmediğiniz taraftaki bu kayıtların yerine seçtiğiniz gelir.</p>
        <div class="tp-satir vb-dugmeler" style="flex-direction:column;align-items:stretch">
          <button type="button" class="tp-btn tp-btn-ana" data-s="cihaz">Bu cihazdakileri kullan</button>
          <button type="button" class="tp-btn" data-s="hesap">Hesaptakileri kullan</button>
        </div></div>`;
      document.body.appendChild(o);
      o.addEventListener('click', ev=>{
        const b = ev.target.closest('[data-s]');
        if(b){ o.remove(); coz(b.dataset.s); }
        else if(ev.target === o || ev.target.closest('.tp-kapat')){ o.remove(); coz(null); }
      });
    });
  }
  // Takip sayfalarındaki küçük kutu
  function kutuHtml(){
    if(!API()) return '';
    const son = Number(ham('em_esitle_son')) || 0;
    const saat = son ? new Date(son).toLocaleString('tr-TR', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit'}) : '';
    let ic;
    if(!token()) ic = `<span>☁ Kayıtlarınızı hesabınıza yedekleyip başka cihazda da görmek için <a href="/profil">üye girişi yapın</a>.</span>`;
    else if(!acik()) ic = `<span>☁ Kayıtlarınızı hesabınızla eşitleyin; telefon değişse de kaybolmasın.</span><button type="button" class="tp-btn tp-btn-ana" data-es="ac">Eşitlemeyi aç</button>`;
    else ic = `<span>☁ ${sonDurum==='hata' ? '<b>Eşitlenemedi</b>, internet gelince tekrar denenecek.' : `Hesabınızla eşitleniyor${saat ? ` · son: ${saat}` : ''}`}</span><span class="es-dugmeler"><button type="button" class="tp-link" data-es="simdi">Şimdi eşitle</button><button type="button" class="tp-link" data-es="kapat">Kapat</button><button type="button" class="tp-link tp-tehlike" data-es="sil">Hesaptan sil</button></span>`;
    return `<div class="es-kutu" id="esKutu">${ic}</div>`;
  }
  function durumGuncelle(){
    const k = document.getElementById('esKutu'); if(!k) return;
    k.outerHTML = kutuHtml(); bagla();
  }
  function bagla(){
    const k = document.getElementById('esKutu'); if(!k) return;
    k.querySelectorAll('[data-es]').forEach(b=> b.onclick = async ()=>{
      const is = b.dataset.es; b.disabled = true;
      if(is==='ac') await ac();
      else if(is==='kapat') kapat();
      else if(is==='sil') await hesaptanSil();
      else if(is==='simdi'){ ANAHTARLAR.forEach(x=>{ if(ham(x) !== null) bekleyen.add(x); }); await cek(); bildirimGoster('Eşitlendi.'); }
      b.disabled = false;
    });
  }
  // Açılışta ve sekmeye dönünce (en fazla 2 dakikada bir) sunucudan çek
  let sonCekme = 0;
  function tazele(ilk){ if(!acik() || Date.now() - sonCekme < 120000) return; sonCekme = Date.now(); cek(ilk); }
  setTimeout(()=> tazele(false), 1500);
  document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible') tazele(false); else if(bekleyen.size) gonder(); });

  const css = document.createElement('style');
  css.textContent = `
.es-kutu{ max-width:640px; margin:14px auto 0; display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:8px 14px; text-align:center; font-size:13px; color:var(--ink-soft); background:var(--info-bg); border:1px dashed var(--gold-soft); border-radius:14px; padding:10px 14px; }
.es-kutu .tp-btn{ padding:7px 14px; font-size:13px; }
.es-dugmeler{ display:inline-flex; flex-wrap:wrap; gap:4px 14px; justify-content:center; }`;
  document.head.appendChild(css);

  return { degisti, kutuHtml, bagla, ANAHTARLAR };
})();
