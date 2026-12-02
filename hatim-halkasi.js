/* ================= HATİM HALKASI (topluluk hatmi) =================
   Bir üye hatim başlatır; 30 cüz üyeler arasında paylaşılır. Herkes aldığı cüzü okuyunca
   «Okudum» der; 30 cüz okununca hatim tamamlanır. Veriler topluluk sunucusunda (D1) tutulur. */
const HatimHalkasi = (()=>{
  // Çevrimdışı Android uygulamasında topluluk sunucusu kullanılmaz
  const API = ()=> (typeof TOPLULUK_API!=='undefined' && TOPLULUK_API && !window.UYGULAMA_ICI) ? String(TOPLULUK_API).replace(/\/+$/,'') : '';
  const token = ()=>{ try{ return localStorage.getItem('em_oturum'); }catch(e){ return null; } };
  const e = (s)=> escapeHtml(String(s == null ? '' : s));
  let ben = undefined; // {uid, isim, dogrulandi, yonetici, moderator} | null
  const HATA = { 'giris-gerek':'Önce üye girişi yapın.', 'dogrulanmamis':'Hatim başlatmak için e-posta adresinizi doğrulayın (Profil sayfası).', 'cuz-alinmis':'Bu cüzü az önce başka bir kardeşimiz aldı.',
    'cok-cuz':'Bir hatimde aynı anda en fazla 5 cüz alabilirsiniz.', 'cok-hatim':'Aynı anda en fazla 3 açık hatim başlatabilirsiniz.', 'baslik-kisa':'Lütfen hatme bir isim verin.',
    'hatim-bitti':'Bu hatim tamamlandı.', 'cok-fazla':'Çok sık işlem yaptınız, biraz sonra tekrar deneyin.', 'bulunamadi':'Hatim bulunamadı; silinmiş olabilir.' };
  const hataYaz = (err)=> HATA[err && err.message] || 'İşlem yapılamadı. İnternet bağlantınızı kontrol edin.';

  async function istek(yontem, yol, govde){
    const h = {}; if(token()) h.Authorization = 'Bearer ' + token(); if(govde) h['Content-Type'] = 'application/json';
    const r = await fetch(API() + yol, { method: yontem, headers: h, body: govde ? JSON.stringify(govde) : undefined });
    const d = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(d.hata || ('http-' + r.status));
    return d;
  }
  async function benKimim(){
    if(ben !== undefined) return ben;
    if(!token()){ ben = null; return ben; }
    try{ ben = (await istek('GET', '/api/durum')).uye || null; }catch(err){ ben = null; }
    return ben;
  }
  const tarihYaz = (t)=> new Date(t).toLocaleDateString('tr-TR', {day:'numeric', month:'long', year:'numeric'});
  const cubuk = (okunan, alinan)=> `<div class="hh-cubuk" role="progressbar" aria-valuemin="0" aria-valuemax="30" aria-valuenow="${okunan}"><span class="hh-alinan" style="width:${alinan/30*100}%"></span><span class="hh-okunan" style="width:${okunan/30*100}%"></span></div>`;

  function iskelet(baslik, govde){
    document.getElementById('content').innerHTML = `
      <div class="crumb"><b>Kur'ân-ı Kerîm</b><span class="sep">›</span>${baslik ? `<a href="/hatim-halkasi">Hatim Halkası</a><span class="sep">›</span>${e(baslik)}` : 'Hatim Halkası'}</div>
      ${govde}
      ${footerHtml()}`;
  }
  function render(id){
    setRoute(id ? 'hatim-halkasi/' + id : 'hatim-halkasi');
    ben = undefined;
    if(!API()){ iskelet('', `<div class="tk-kutu tk-bos"><p>Topluluk sunucusu bağlı değil.</p></div>`); return; }
    iskelet(id ? '…' : '', `<div class="tk-kutu tk-bos"><p>Yükleniyor…</p></div>`);
    window.scrollTo({top:0});
    (id ? detay(id) : liste()).catch(err=> iskelet('', `<div class="tk-kutu tk-bos"><p>${e(hataYaz(err))}</p><button type="button" class="tp-btn" onclick="HatimHalkasi.render(${id ? `'${e(id)}'` : ''})">Tekrar dene</button></div>`));
  }

  /* ---------- liste ---------- */
  async function liste(){
    const [d, u] = await Promise.all([istek('GET', '/api/hatimler'), benKimim()]);
    if(aktifYol() !== 'hatim-halkasi') return;
    const acik = d.hatimler.filter(h=> !h.tamam), biten = d.hatimler.filter(h=> h.tamam);
    const kart = (h)=> `<a class="hh-kart${h.tamam ? ' hh-bitti' : ''}" href="/hatim-halkasi/${e(h.id)}">
      <div class="hh-kart-ust"><b>${e(h.baslik)}</b><span>${h.tamam ? '✓ Tamamlandı' : `${h.okunan}/30 okundu`}</span></div>
      ${h.niyet ? `<div class="hh-niyet">${e(h.niyet)}</div>` : ''}
      ${cubuk(h.okunan, h.alinan)}
      <div class="hh-kart-alt">${e(h.isim)} · ${tarihYaz(h.tarih)}${!h.tamam && h.alinan < 30 ? ` · <b>${30 - h.alinan} cüz boşta</b>` : ''}${h.hedef && !h.tamam ? ` · hedef ${tarihYaz(h.hedef)}` : ''}</div></a>`;
    iskelet('', `
      <div class="tk-giris"><h2>Hatim Halkası</h2><p>Kardeşlerinizle birlikte hatim edin: bir hatim başlatın ya da açık bir hatimden cüz alın. Cüzünüzü okuyunca <b>«Okudum»</b> deyin; 30 cüz okununca hatim tamamlanır.</p></div>
      ${yeniFormHtml(u)}
      ${acik.length ? `<h3 class="hh-baslik">Devam eden hatimler</h3><div class="hh-liste">${acik.map(kart).join('')}</div>` : `<div class="tk-kutu tk-bos"><p>Şu an açık hatim yok. İlk hatmi siz başlatın.</p></div>`}
      ${biten.length ? `<h3 class="hh-baslik">Tamamlanan hatimler</h3><div class="hh-liste">${biten.map(kart).join('')}</div>` : ''}`);
    formBagla();
  }
  function yeniFormHtml(u){
    if(!u) return `<div class="es-kutu"><span>Hatim başlatmak ya da cüz almak için <a href="/profil">üye girişi yapın</a>.</span></div>`;
    return `<details class="tk-kutu hh-yeni"><summary>+ Yeni hatim başlat</summary>
      <form id="hhForm">
        <div class="form-field"><label for="hhBaslik">Hatmin adı</label><input id="hhBaslik" maxlength="80" required placeholder="Örneğin «Kandil hatmi» ya da «Merhum babamız için»"></div>
        <div class="form-field"><label for="hhNiyet">Niyet / duâ (isteğe bağlı)</label><textarea id="hhNiyet" maxlength="300" rows="2" placeholder="Hatmin kimin için ve ne niyetle okunacağı"></textarea></div>
        <div class="form-field"><label for="hhGun">Hedef süre</label><select id="hhGun"><option value="0">Belirtmeyin</option><option value="3">3 gün</option><option value="7" selected>1 hafta</option><option value="15">15 gün</option><option value="30">1 ay</option></select></div>
        ${u.dogrulandi ? '' : `<p class="tk-aciklama">Hatim başlatmak için önce e-posta adresinizi <a href="/profil">profil sayfasından</a> doğrulamalısınız. Cüz almak için doğrulama gerekmez.</p>`}
        <button type="submit" class="tp-btn tp-btn-ana" ${u.dogrulandi ? '' : 'disabled'}>Hatmi başlat</button>
      </form></details>`;
  }
  function formBagla(){
    const f = document.getElementById('hhForm'); if(!f) return;
    f.onsubmit = async (ev)=>{
      ev.preventDefault();
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try{
        const r = await istek('POST', '/api/hatimler', { baslik: f.querySelector('#hhBaslik').value, niyet: f.querySelector('#hhNiyet').value, gun: Number(f.querySelector('#hhGun').value) });
        bildirimGoster('Hatim başlatıldı. Bağlantıyı paylaşarak kardeşlerinizi davet edin.');
        yolaGit('hatim-halkasi/' + r.id);
      }catch(err){ bildirimGoster(hataYaz(err)); b.disabled = false; }
    };
  }

  /* ---------- detay ---------- */
  async function detay(id){
    const [d, u] = await Promise.all([istek('GET', '/api/hatimler/' + encodeURIComponent(id)), benKimim()]);
    if(aktifYol() !== 'hatim-halkasi/' + id) return;
    const h = d.hatim, cuz = {}; d.cuzler.forEach(c=> cuz[c.cuz] = c);
    const okunan = d.cuzler.filter(c=> c.durum==='okundu').length, alinan = d.cuzler.length;
    const yetkili = u && (u.uid === h.uid || u.yonetici || u.moderator);
    const benimkiler = u ? d.cuzler.filter(c=> c.uid === u.uid) : [];
    const hucre = (n)=>{
      const c = cuz[n], benim = c && u && c.uid === u.uid;
      const sinif = !c ? 'bos' : c.durum === 'okundu' ? 'okundu' : 'alindi';
      return `<button type="button" class="hh-cuz hh-${sinif}${benim ? ' hh-benim' : ''}" data-cuz="${n}" aria-label="${n}. cüz${c ? ', ' + e(c.isim) + (c.durum==='okundu' ? ', okundu' : ', okunuyor') : ', boşta'}">
        <b>${n}</b><span>${!c ? 'Boşta' : benim ? (c.durum==='okundu' ? '✓ Okudunuz' : 'Sizde') : e(c.isim)}</span>${c && c.durum==='okundu' && !benim ? '<i>✓</i>' : ''}</button>`;
    };
    iskelet(h.baslik, `
      <div class="tk-giris"><h2>${e(h.baslik)}</h2>${h.niyet ? `<p class="hh-niyet-buyuk">${e(h.niyet)}</p>` : ''}
        <p class="hh-bilgi">${e(h.isim)} başlattı · ${tarihYaz(h.tarih)}${h.hedef ? ` · hedef ${tarihYaz(h.hedef)}` : ''}</p></div>
      <div class="tk-kutu tk-ozet">
        <div class="tk-ozet-sayilar"><div><b>${okunan}</b><span>okundu</span></div><div><b>${alinan - okunan}</b><span>okunuyor</span></div><div><b>${30 - alinan}</b><span>boşta</span></div></div>
        ${cubuk(okunan, alinan)}
        <div class="tk-not">${h.tamam ? '✓ Hatim tamamlandı. Allah kabul etsin; hatim duâsını unutmayın.' : u ? 'Almak istediğiniz boş bir cüze dokunun.' : '<a href="/profil">Üye girişi yaparak</a> cüz alabilirsiniz.'}</div>
      </div>
      ${benimkiler.length ? `<div class="tk-kutu hh-benim-kutu"><b>Sizin cüzleriniz:</b> ${benimkiler.map(c=> `<a href="/kuran/cuz/${c.cuz}">${c.cuz}. cüz${c.durum==='okundu' ? ' ✓' : ''}</a>`).join(' · ')}</div>` : ''}
      <div class="hh-izgara">${Array.from({length:30}, (_, i)=> hucre(i+1)).join('')}</div>
      <div class="tk-alt">
        <button type="button" class="tp-link" data-hh="paylas">Davet et (paylaş)</button>
        <button type="button" class="tp-link" data-hh="yenile">Yenile</button>
        ${yetkili ? `<button type="button" class="tp-link tp-tehlike" data-hh="sil">Hatmi sil</button>` : ''}
      </div>
      <p class="tk-gizli">Cüzünüzü aldıktan sonra okumaya «Oku» ile başlayabilirsiniz. Okuyamayacaksanız «Bırak» deyin ki başka bir kardeşimiz alsın.</p>`);
    const c = document.getElementById('content');
    c.querySelectorAll('[data-cuz]').forEach(b=> b.onclick = ()=> cuzMenusu(h, cuz[Number(b.dataset.cuz)], Number(b.dataset.cuz), u, yetkili));
    c.querySelector('[data-hh="yenile"]').onclick = ()=> render(id);
    c.querySelector('[data-hh="paylas"]').onclick = ()=> paylasHatim(h);
    const sil = c.querySelector('[data-hh="sil"]');
    if(sil) sil.onclick = async ()=>{ if(!confirm(`«${h.baslik}» hatmi ve bütün cüz kayıtları silinsin mi? Bu işlem geri alınamaz.`)) return; try{ await istek('DELETE', '/api/hatimler/' + encodeURIComponent(id)); bildirimGoster('Hatim silindi.'); yolaGit('hatim-halkasi'); }catch(err){ bildirimGoster(hataYaz(err)); } };
  }
  function paylasHatim(h){
    const url = 'https://evradimahmudiyye.com/hatim-halkasi/' + h.id;
    const metin = `«${h.baslik}» hatmine katılın; bir cüz alıp okuyun.`;
    if(navigator.share){ navigator.share({title: h.baslik, text: metin, url}).catch(()=>{}); return; }
    try{ navigator.clipboard.writeText(metin + ' ' + url).then(()=> bildirimGoster('Bağlantı kopyalandı.')); }catch(err){ prompt('Bağlantıyı kopyalayın:', url); }
  }
  function cuzMenusu(h, c, no, u, yetkili){
    const benim = c && u && c.uid === u.uid;
    const secenekler = [];
    if(!u){ bildirimGoster('Cüz almak için üye girişi yapın.'); return; }
    if(!c && !h.tamam) secenekler.push(['al', 'Bu cüzü al', true]);
    if(benim && c.durum === 'alindi') secenekler.push(['okudum', '✓ Okudum', true], ['oku', 'Oku ›'], ['birak', 'Bırak']);
    if(benim && c.durum === 'okundu') secenekler.push(['oku', 'Oku ›'], ['geri', 'Okudum işaretini kaldır']);
    if(c && !benim) { secenekler.push(['oku', 'Bu cüzü aç ›']); if(yetkili) secenekler.push(['birak', 'Cüzü boşa çıkar (yönetici)']); }
    if(!c && h.tamam) secenekler.push(['oku', 'Bu cüzü aç ›']);
    const o = document.createElement('div'); o.className = 'tp-pencere-arka';
    o.innerHTML = `<div class="tp-pencere tk-pencere hh-menu" role="dialog" aria-modal="true" aria-label="${no}. cüz"><button class="tp-kapat" type="button" aria-label="Kapat">×</button>
      <h3>${no}. Cüz</h3><p class="tk-aciklama">${!c ? 'Bu cüz boşta.' : benim ? (c.durum==='okundu' ? 'Bu cüzü okudunuz. Allah kabul etsin.' : 'Bu cüz sizde.') : `${e(c.isim)} ${c.durum==='okundu' ? 'okudu.' : 'okuyor.'}`}</p>
      <div class="hh-menu-dugmeler">${secenekler.map(([k, t, ana])=> `<button type="button" class="tp-btn${ana ? ' tp-btn-ana' : ''}" data-m="${k}">${t}</button>`).join('')}</div></div>`;
    document.body.appendChild(o);
    const kapa = ()=> o.remove();
    o.addEventListener('keydown', ev=>{ if(ev.key==='Escape') kapa(); });
    o.addEventListener('click', async ev=>{
      if(ev.target === o || ev.target.closest('.tp-kapat')){ kapa(); return; }
      const b = ev.target.closest('[data-m]'); if(!b) return;
      const m = b.dataset.m;
      if(m === 'oku'){ kapa(); yolaGit('kuran/cuz/' + no); return; }
      if(m === 'birak' && !confirm(`${no}. cüz bırakılsın mı?`)) return;
      b.disabled = true;
      try{
        const r = await istek('POST', `/api/hatimler/${encodeURIComponent(h.id)}/cuz/${no}`, { islem: m });
        kapa();
        if(m === 'al') bildirimGoster(`${no}. cüz sizde. Okuyunca «Okudum» demeyi unutmayın.`);
        if(m === 'okudum') { titresimVer(30); bildirimGoster(r.hatimTamam ? 'Hatim tamamlandı! Allah kabul etsin.' : 'Allah kabul etsin.'); }
        render(h.id);
      }catch(err){ b.disabled = false; bildirimGoster(hataYaz(err)); if(err.message === 'cuz-alinmis'){ kapa(); render(h.id); } }
    });
  }

  // Kur'ân sayfası için kısa kart
  function kartHtml(){
    if(!API()) return '';
    return `<a class="hh-giris-kart" href="/hatim-halkasi"><b>Hatim Halkası</b><span>Kardeşlerinizle cüz paylaşarak birlikte hatim edin ›</span></a>`;
  }

  const css = document.createElement('style');
  css.textContent = `
.hh-baslik{ max-width:720px; margin:20px auto 10px; font-family:'Salavat','Cormorant Garamond',serif; color:var(--crimson-dark); font-size:1.25rem; text-align:center; }
.hh-liste{ max-width:720px; margin:0 auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:10px; }
.hh-kart{ display:block; text-decoration:none; color:var(--ink); background:var(--paper-card); border:1px solid var(--line); border-radius:14px; padding:12px 14px; box-shadow:var(--shadow); }
.hh-kart:hover{ border-color:var(--crimson); }
.hh-kart.hh-bitti{ opacity:.8; }
.hh-kart-ust{ display:flex; justify-content:space-between; gap:10px; align-items:baseline; }
.hh-kart-ust b{ font-family:'Salavat','Cormorant Garamond',serif; font-size:1.15rem; }
.hh-kart-ust span{ font-size:12.5px; color:var(--gold-text); font-weight:700; white-space:nowrap; font-variant-numeric:lining-nums; }
.hh-niyet{ font-size:13px; color:var(--ink-soft); margin-top:4px; line-height:1.45; }
.hh-niyet-buyuk{ font-style:italic; }
.hh-bilgi{ font-size:13px; margin-top:6px !important; }
.hh-kart-alt{ font-size:12px; color:var(--ink-soft); font-variant-numeric:lining-nums; }
.hh-cubuk{ position:relative; height:8px; border-radius:8px; background:var(--crimson-wash); margin:10px 0 6px; overflow:hidden; }
.hh-cubuk span{ position:absolute; left:0; top:0; height:100%; border-radius:8px; }
.hh-alinan{ background:var(--gold-soft); } .hh-okunan{ background:var(--crimson); }
.hh-yeni summary{ cursor:pointer; font-family:'Salavat','Inter',sans-serif; font-weight:700; color:var(--crimson-dark); }
.hh-yeni form{ margin-top:12px; }
.hh-yeni textarea, .hh-yeni input, .hh-yeni select{ width:100%; box-sizing:border-box; }
.hh-izgara{ max-width:720px; margin:6px auto 0; display:grid; grid-template-columns:repeat(5,1fr); gap:8px; }
.hh-cuz{ position:relative; display:flex; flex-direction:column; align-items:center; gap:2px; padding:10px 4px; border-radius:12px; border:1px solid var(--line); background:var(--paper-card); cursor:pointer; font-family:'Salavat','Inter',sans-serif; color:var(--ink); min-width:0; }
.hh-cuz b{ font-size:1.25rem; font-variant-numeric:lining-nums; }
.hh-cuz span{ font-size:11px; color:var(--ink-soft); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.hh-cuz i{ position:absolute; top:4px; right:7px; font-style:normal; color:var(--crimson); font-weight:700; font-size:12px; }
.hh-bos{ border-style:dashed; } .hh-bos:hover{ border-color:var(--crimson); }
.hh-alindi{ background:var(--info-bg); border-color:var(--gold-soft); }
.hh-okundu{ background:var(--crimson-wash); border-color:var(--crimson); }
.hh-okundu b{ color:var(--crimson-dark); }
.hh-benim{ box-shadow:0 0 0 2px var(--crimson) inset; }
.hh-benim span{ color:var(--crimson-dark); font-weight:700; }
.hh-benim-kutu{ text-align:center; font-size:14px; } .hh-benim-kutu a{ color:var(--crimson-dark); font-weight:700; }
.hh-menu-dugmeler{ display:flex; flex-direction:column; gap:8px; margin-top:12px; }
.hh-giris-kart{ display:flex; flex-direction:column; gap:2px; max-width:720px; margin:10px auto; padding:12px 16px; border-radius:14px; border:1px solid var(--gold-soft); background:var(--info-bg); text-decoration:none; color:var(--ink); text-align:center; }
.hh-giris-kart b{ font-family:'Salavat','Cormorant Garamond',serif; color:var(--crimson-dark); font-size:1.15rem; }
.hh-giris-kart span{ font-size:13px; color:var(--ink-soft); }
@media (max-width:520px){ .hh-izgara{ grid-template-columns:repeat(3,1fr); } }`;
  document.head.appendChild(css);

  return { render, kartHtml };
})();
