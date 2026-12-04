/* ================= GÜNLÜK ZİYARETÇİ SAYISI =================
   - Her tarayıcı oturumunda bir kez topluluk sunucusuna «ziyaret» bildirilir (çerez yok, IP saklanmaz;
     sunucu aynı kişiyi aynı gün bir kez sayar). Çevrimdışı Android uygulamasında çalışmaz.
   - Yönetici girişliyse üst çubukta «bugünkü ziyaretçi» göstergesi çıkar; dokununca son 30 günün tablosu açılır.
     Yönetici olmayanlara hiçbir şey gösterilmez (sunucu da yalnızca yöneticiye cevap verir). */
const Ziyaret = (()=>{
  const API = ()=> (typeof TOPLULUK_API!=='undefined' && TOPLULUK_API && !window.UYGULAMA_ICI) ? String(TOPLULUK_API).replace(/\/+$/,'') : '';
  const token = ()=>{ try{ return localStorage.getItem('em_oturum'); }catch(e){ return null; } };
  const oturumOku = (k)=>{ try{ return sessionStorage.getItem(k); }catch(e){ return null; } };
  const oturumYaz = (k, v)=>{ try{ sessionStorage.setItem(k, v); }catch(e){} };
  const sayi = (n)=> Number(n||0).toLocaleString('tr-TR');
  const AYLAR = ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];
  const gunAdi = (g)=>{ const [y,a,d] = g.split('-').map(Number); return `${d} ${AYLAR[a-1]}`; };
  let veri = null, zz = null, acik = false;

  function bildir(){
    if(!API() || oturumOku('em_ziyaret')) return;
    oturumYaz('em_ziyaret', '1');
    try{ fetch(API() + '/api/ziyaret', { method:'POST', headers:{'Content-Type':'application/json'}, body:'{}', keepalive:true }).catch(()=>{}); }catch(e){}
  }

  async function getir(){
    const t = token();
    if(!API() || !t) return null;
    const anahtar = 'em_ziyaret_yetki';
    if(oturumOku(anahtar) === 'yok:' + t.slice(-8)) return null;   // bu oturum yönetici değil: tekrar sormaz
    try{
      const r = await fetch(API() + '/api/ziyaret', { headers:{ Authorization:'Bearer ' + t } });
      if(r.status === 401 || r.status === 403){ oturumYaz(anahtar, 'yok:' + t.slice(-8)); return null; }
      if(!r.ok) return veri;
      return await r.json();
    }catch(e){ return veri; }
  }

  function rozet(){ return document.getElementById('ziyaretRozet'); }
  function kaldir(){ const r = rozet(); if(r) r.remove(); const p = document.getElementById('ziyaretPanel'); if(p) p.remove(); acik = false; }

  function ciz(){
    if(!veri){ kaldir(); return; }
    const bugun = (veri.gunler||[]).find(g=> g.gun === veri.bugun) || {tekil:0, acilis:0};
    let r = rozet();
    if(!r){
      const araclar = document.querySelector('.topbar-tools');
      if(!araclar) return;
      r = document.createElement('button');
      r.id = 'ziyaretRozet'; r.type = 'button'; r.className = 'ziyaret-rozet';
      r.setAttribute('aria-expanded', 'false');
      r.onclick = (e)=>{ e.stopPropagation(); acik ? panelKapat() : panelAc(); };
      araclar.insertBefore(r, araclar.firstChild);
    }
    r.title = `Bugün ${sayi(bugun.tekil)} ziyaretçi, ${sayi(bugun.acilis)} açılış (yalnızca yöneticiler görür)`;
    r.setAttribute('aria-label', r.title);
    r.innerHTML = `<svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.6" stroke="currentColor" stroke-width="1.6"/></svg><b>${sayi(bugun.tekil)}</b>`;
    if(acik) panelCiz();
  }

  function panelCiz(){
    let p = document.getElementById('ziyaretPanel');
    if(!p){
      p = document.createElement('div');
      p.id = 'ziyaretPanel'; p.className = 'ziyaret-panel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Ziyaretçi sayıları');
      p.onclick = (e)=> e.stopPropagation();
      document.body.appendChild(p);
    }
    const gunler = veri.gunler || [];
    const bugun = gunler.find(g=> g.gun === veri.bugun) || {tekil:0, acilis:0};
    const dunGun = new Date(Date.parse(veri.bugun + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
    const dun = gunler.find(g=> g.gun === dunGun);
    const enCok = Math.max(1, ...gunler.map(g=> g.tekil));
    const yedi = gunler.slice(0, 7).reduce((t, g)=> t + g.tekil, 0);
    p.innerHTML = `
      <div class="ziyaret-bas"><b>Ziyaretçiler</b><button type="button" class="ziyaret-kapat" aria-label="Kapat">×</button></div>
      <div class="ziyaret-ozet">
        <div><span>Bugün</span><b>${sayi(bugun.tekil)}</b><small>${sayi(bugun.acilis)} açılış</small></div>
        <div><span>Dün</span><b>${sayi(dun ? dun.tekil : 0)}</b><small>${sayi(dun ? dun.acilis : 0)} açılış</small></div>
        <div><span>Son 7 gün</span><b>${sayi(yedi)}</b><small>günlük toplamı</small></div>
      </div>
      ${gunler.length ? `<div class="ziyaret-liste">${gunler.map(g=> `<div class="ziyaret-satir${g.gun===veri.bugun?' bugun':''}"><span>${gunAdi(g.gun)}</span><i style="width:${Math.max(2, Math.round(g.tekil / enCok * 100))}%"></i><b>${sayi(g.tekil)}</b></div>`).join('')}</div>` : '<p class="tp-kucuk">Henüz kayıt yok.</p>'}
      <p class="tp-kucuk">Ziyaretçi: aynı cihaz aynı gün bir kez sayılır. Açılış: siteyi ayrı ayrı açma sayısı. Gün Türkiye saatine göre değişir. Bu bilgiyi yalnızca yöneticiler görür.</p>`;
    p.querySelector('.ziyaret-kapat').onclick = panelKapat;
  }
  function panelAc(){ acik = true; panelCiz(); const r = rozet(); if(r) r.setAttribute('aria-expanded', 'true'); yenile(); }
  function panelKapat(){ acik = false; const p = document.getElementById('ziyaretPanel'); if(p) p.remove(); const r = rozet(); if(r) r.setAttribute('aria-expanded', 'false'); }

  async function yenile(){
    clearTimeout(zz);
    veri = await getir();
    ciz();
    if(veri) zz = setTimeout(()=>{ if(document.visibilityState === 'visible') yenile(); else zz = setTimeout(yenile, 60000); }, 60000);
  }

  function baslat(){
    bildir();
    yenile();
    document.addEventListener('click', ()=>{ if(acik) panelKapat(); });
    document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape' && acik) panelKapat(); });
    document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible' && veri) yenile(); });
    // Giriş / çıkış yapılınca (em_oturum değişince) göstergeyi yeniden değerlendir
    let sonToken = token();
    setInterval(()=>{ const t = token(); if(t !== sonToken){ sonToken = t; if(!t){ veri = null; kaldir(); } else yenile(); } }, 3000);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat); else baslat();
  return { yenile };
})();
