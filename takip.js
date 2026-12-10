/* ================= KAZA TAKİBİ ve ALIŞKANLIKLAR =================
   Bütün kayıtlar yalnızca bu cihazda (localStorage) tutulur; sunucuya gönderilmez.
   em_kaza:      { borc:{tur:sayı}, kilinan:{tur:sayı}, gecmis:[{z, t, a}] }
   em_aliskanlik:{ liste:[{id, ad}], gunler:{'YYYY-AA-GG':[id,…]} } */
const Takip = (()=>{
  const KAZA_TURLERI = [
    {key:'sabah', ad:'Sabah', tur:'namaz'}, {key:'ogle', ad:'Öğle', tur:'namaz'}, {key:'ikindi', ad:'İkindi', tur:'namaz'},
    {key:'aksam', ad:'Akşam', tur:'namaz'}, {key:'yatsi', ad:'Yatsı', tur:'namaz'}, {key:'vitir', ad:'Vitir', tur:'namaz'},
    {key:'oruc', ad:'Oruç', tur:'oruc'},
  ];
  const ONERILER = ["Teheccüd namazı kıldım", "Kuşluk namazı kıldım", "Günün virdini okudum", "Kur'ân okudum",
    "100 salevât getirdim", "Sabah-akşam duâlarını okudum", "Sadaka verdim", "Nâfile oruç tuttum", "Evvâbîn namazı kıldım", "İstiğfâr getirdim"];
  const sayi = (n)=> Number(n||0).toLocaleString('tr-TR');
  const e = (s)=> escapeHtml(s);
  const bugunAnahtar = ()=> tarihAnahtari(new Date());
  const gunOnce = (g)=>{ const d = new Date(); d.setDate(d.getDate()-g); return tarihAnahtari(d); };
  const GUN_KISA = ['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];

  /* ---------- KAZA ---------- */
  function kazaOku(){
    const k = jsonOku('em_kaza', {});
    k.borc = k.borc || {}; k.kilinan = k.kilinan || {}; k.gecmis = Array.isArray(k.gecmis) ? k.gecmis : [];
    KAZA_TURLERI.forEach(t=>{ k.borc[t.key] = Math.max(0, k.borc[t.key]|0); k.kilinan[t.key] = Math.max(0, k.kilinan[t.key]|0); });
    return k;
  }
  function kazaYaz(k){ k.gecmis = k.gecmis.slice(-3000); jsonYaz('em_kaza', k); }
  function kazaToplam(k){
    let namaz = 0, oruc = 0, kNamaz = 0, kOruc = 0;
    KAZA_TURLERI.forEach(t=>{ if(t.tur==='oruc'){ oruc += k.borc[t.key]; kOruc += k.kilinan[t.key]; } else { namaz += k.borc[t.key]; kNamaz += k.kilinan[t.key]; } });
    return {namaz, oruc, kNamaz, kOruc};
  }
  function kazaIslem(tur, adet){
    const k = kazaOku();
    if(adet < 0){ // kıldım / tuttum
      if(k.borc[tur] <= 0){ bildirimGoster('Bu türde kayıtlı kaza kalmadı.'); return; }
      k.borc[tur] -= 1; k.kilinan[tur] += 1;
    } else { k.borc[tur] += adet; }
    k.gecmis.push({z: Date.now(), t: tur, a: adet});
    kazaYaz(k); titresimVer(25);
    renderKaza(true);
  }
  function kazaGeriAl(){
    const k = kazaOku(); const s = k.gecmis.pop(); if(!s) return;
    if(s.a < 0){ k.borc[s.t] += 1; k.kilinan[s.t] = Math.max(0, k.kilinan[s.t]-1); }
    else if(s.a > 0){ k.borc[s.t] = Math.max(0, k.borc[s.t]-s.a); }
    else if('eski' in s){ k.borc[s.t] = s.eski; }
    else if(s.eskiHepsi){ k.borc = s.eskiHepsi; }
    kazaYaz(k); bildirimGoster('Son işlem geri alındı.'); renderKaza(true);
  }
  /* Günlük namaz işaretleme: em_kaza.gunluk = {'YYYY-AA-GG': ['sabah',…]}, em_kaza.kapanan = [gün,…]
     Vakti girmemiş namaz işaretlenemez. Ertesi gün işaretlenmeyen vakitler tek dokunuşla kazaya eklenir. */
  const GUNLUK = ['sabah','ogle','ikindi','aksam','yatsi','vitir'];
  function vakitGirdiMi(tur){
    try{
      const k = AKTIF_KOORDINAT || ISTANBUL_KOORDINAT, now = new Date();
      const v = vakitHesapla(k.lat, k.lon, now, aktifTz()), cur = now.getHours() + now.getMinutes()/60;
      const h = {sabah:v._imsakH, ogle:v._ogleH, ikindi:v._ikindiH, aksam:v._aksamH, yatsi:v._yatsiH, vitir:v._yatsiH}[tur];
      return h==null || cur >= h;
    }catch(e){ return true; }
  }
  function gunlukDegistir(tur){
    const k = kazaOku(), g = bugunAnahtar();
    k.gunluk = k.gunluk || {};
    const l = k.gunluk[g] = k.gunluk[g] || [];
    const i = l.indexOf(tur); if(i>=0) l.splice(i,1); else { l.push(tur); titresimVer(25); }
    Object.keys(k.gunluk).forEach(x=>{ if(x < gunOnce(400)) delete k.gunluk[x]; });
    kazaYaz(k); renderKaza(true);
  }
  // Dün işaretlenmemiş vakitler (yalnızca son 7 günde günlük işaretleme kullanıldıysa)
  function dunEksik(k){
    const g = k.gunluk || {}, dun = gunOnce(1);
    if((k.kapanan || []).includes(dun)) return [];
    const kullaniyor = [1,2,3,4,5,6,7].some(n=> (g[gunOnce(n)] || []).length) || (g[bugunAnahtar()] || []).length;
    if(!kullaniyor) return [];
    return GUNLUK.filter(t=> !(g[dun] || []).includes(t));
  }
  function dunKapat(kazayaEkle){
    const k = kazaOku(), eksik = dunEksik(k);
    if(kazayaEkle) eksik.forEach(t=>{ k.borc[t] += 1; k.gecmis.push({z: Date.now(), t, a: 1}); });
    k.kapanan = (k.kapanan || []).concat(gunOnce(1)).slice(-30);
    kazaYaz(k);
    bildirimGoster(kazayaEkle ? `${eksik.length} vakit kazaya eklendi.` : 'Tamam.');
    renderKaza(true);
  }
  function gunlukHtml(k){
    const l = (k.gunluk || {})[bugunAnahtar()] || [], eksik = dunEksik(k);
    const ad = (t)=> KAZA_TURLERI.find(x=> x.key===t).ad;
    return `${eksik.length ? `<div class="tk-kutu tk-dun"><p>Dün işaretlenmeyen vakit${eksik.length>1?'ler':''}: <b>${eksik.map(ad).join(', ')}</b></p>
        <div class="tp-satir"><button type="button" class="tp-btn tp-btn-ana" data-tk="dun-ekle">Kazaya ekle</button><button type="button" class="tp-btn" data-tk="dun-kapat">Kılmıştım, kapat</button></div></div>` : ''}
      <div class="tk-kutu tk-gunluk"><div class="tk-gunluk-bas"><b>Bugünkü namazlarım</b><span>${l.length} / ${GUNLUK.length}</span></div>
        <div class="tk-gunluk-liste">${GUNLUK.map(t=>{ const kildi = l.includes(t), girdi = vakitGirdiMi(t);
          return `<button type="button" class="tk-gunluk-btn${kildi ? ' dolu' : ''}" data-tk="gunluk" data-tur="${t}" aria-pressed="${kildi}" ${girdi || kildi ? '' : 'disabled title="Vakti henüz girmedi"'}><i>${kildi ? '✓' : ''}</i><span>${ad(t)}</span></button>`; }).join('')}</div>
        <p class="tk-aciklama">Kıldığınız vakitleri işaretleyin. Ertesi gün işaretlenmeyenleri tek dokunuşla kazaya ekleyebilirsiniz.</p></div>`;
  }

  function bugunKilinan(k){
    const bas = new Date(); bas.setHours(0,0,0,0);
    return k.gecmis.filter(s=> s.z >= bas.getTime() && s.a < 0).length;
  }
  function kazaKartHtml(){
    const k = kazaOku(), t = kazaToplam(k);
    if(!t.namaz && !t.oruc && !t.kNamaz && !t.kOruc) return '';
    return `<div class="ana-kart" data-git="kaza"><div class="ana-kart-baslik">Kaza Takibi</div><div class="ana-kart-isim">${t.namaz ? sayi(t.namaz)+' namaz' : ''}${t.namaz && t.oruc ? ' · ' : ''}${t.oruc ? sayi(t.oruc)+' oruç' : ''}${!t.namaz && !t.oruc ? '✓ Kayıtlı kaza kalmadı' : ' kaldı'}</div></div>`;
  }

  function renderKaza(yerinde){
    const y = window.scrollY;
    setRoute('kaza');
    const k = kazaOku(), t = kazaToplam(k);
    const bos = !t.namaz && !t.oruc && !t.kNamaz && !t.kOruc;
    const toplamBorc = t.namaz + t.oruc, toplamKilinan = t.kNamaz + t.kOruc;
    const oran = toplamBorc + toplamKilinan ? toplamKilinan / (toplamBorc + toplamKilinan) : 0;
    const bugun = bugunKilinan(k);
    document.getElementById('content').innerHTML = `
      <div class="crumb"><b>Ana Sayfa</b><span class="sep">›</span>Kaza Takibi</div>
      ${sekmeler('kaza')}
      <div class="tk-giris"><h2>Kaza Takibi</h2><p>Kılamadığınız namazları ve tutamadığınız oruçları kaydedin; kaza ettikçe <b>«Kıldım»</b> deyin, ne kadar kaldığını görün.</p></div>
      ${gunlukHtml(k)}
      ${bos ? `<div class="tk-kutu tk-bos"><p>Henüz kayıt yok. Kaç kazanız olduğunu biliyorsanız aşağıdaki sayılara <b>+</b> ile ekleyin, ya da yaklaşık hesaplayın:</p>
        <button type="button" class="tp-btn tp-btn-ana" data-tk="hesap">Kaza miktarını hesapla</button></div>` : `
      <div class="tk-kutu tk-ozet">
        <div class="tk-ozet-sayilar"><div><b>${sayi(t.namaz)}</b><span>namaz kaldı</span></div><div><b>${sayi(t.oruc)}</b><span>oruç kaldı</span></div><div><b>${sayi(toplamKilinan)}</b><span>kaza edildi</span></div></div>
        <div class="tk-cubuk" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(oran*100)}"><span style="width:${(oran*100).toFixed(1)}%"></span></div>
        <div class="tk-not">%${(oran*100).toLocaleString('tr-TR',{maximumFractionDigits:1})} tamamlandı${bugun ? ` · bugün ${bugun} kaza` : ''}</div>
      </div>`}
      <div class="tk-liste">${KAZA_TURLERI.map(x=>`
        <div class="tk-satir${x.tur==='oruc'?' tk-oruc':''}">
          <div class="tk-ad">${x.ad}${x.key==='vitir' ? '<small>vâcib</small>' : ''}</div>
          <button type="button" class="tk-sayi" data-tk="duzelt" data-tur="${x.key}" aria-label="${x.ad} kaza sayısını düzelt">${sayi(k.borc[x.key])}</button>
          <button type="button" class="tk-ekle" data-tk="ekle" data-tur="${x.key}" aria-label="${x.ad} kazasına bir ekle">+</button>
          <button type="button" class="tk-kildim" data-tk="kildim" data-tur="${x.key}" ${k.borc[x.key] ? '' : 'disabled'}>${x.tur==='oruc' ? 'Tuttum' : 'Kıldım'}</button>
        </div>`).join('')}
      </div>
      <div class="tk-alt">
        ${k.gecmis.length ? `<button type="button" class="tp-link" data-tk="geri">↶ Son işlemi geri al</button>` : ''}
        ${bos ? '' : `<button type="button" class="tp-link" data-tk="hesap">Kaza miktarını hesapla</button>`}
        <button type="button" class="tp-link" data-tk="yedek">Yedek al</button>
        <label class="tp-link tk-dosya">Yedekten yükle<input type="file" accept="application/json" data-tk="yukle" hidden></label>
      </div>
      <p class="tk-gizli">Kayıtlarınız bu cihazda saklanır; kimseyle paylaşılmaz. Telefon değiştirirken «Yedek al» ile dosyayı saklayın ya da hesabınızla eşitleyin.</p>
      ${esitleKutu()}
      ${footerHtml()}`;
    const c = document.getElementById('content'); sekmeBagla(c); esitleBagla();
    c.querySelectorAll('[data-tk]').forEach(b=>{
      const is = b.dataset.tk, tur = b.dataset.tur;
      if(is==='yukle'){ b.onchange = ()=> yedekYukle(b.files[0], 'em_kaza', renderKaza); return; }
      b.onclick = ()=>{
        if(is==='gunluk') gunlukDegistir(tur);
        else if(is==='dun-ekle') dunKapat(true);
        else if(is==='dun-kapat') dunKapat(false);
        else if(is==='kildim') kazaIslem(tur, -1);
        else if(is==='ekle') kazaIslem(tur, 1);
        else if(is==='geri') kazaGeriAl();
        else if(is==='duzelt') duzeltPenceresi(tur);
        else if(is==='hesap') hesapPenceresi();
        else if(is==='yedek') yedekAl('em_kaza', 'kaza-takibi');
      };
    });
    if(yerinde) window.scrollTo({top:y}); else window.scrollTo({top:0});
  }

  function pencere(baslik, govde, kaydet){
    const o = document.createElement('div'); o.className = 'tp-pencere-arka';
    o.innerHTML = `<div class="tp-pencere tk-pencere" role="dialog" aria-modal="true" aria-label="${e(baslik)}"><button class="tp-kapat" type="button" aria-label="Kapat">×</button><h3>${e(baslik)}</h3>${govde}
      <div class="tp-satir vb-dugmeler"><button type="button" class="tp-btn tp-btn-ana" data-p="tamam">Kaydet</button><button type="button" class="tp-btn" data-p="iptal">Vazgeç</button></div></div>`;
    document.body.appendChild(o);
    const kapa = ()=> o.remove();
    o.addEventListener('click', ev=>{ if(ev.target===o || ev.target.closest('.tp-kapat') || ev.target.closest('[data-p="iptal"]')) kapa(); else if(ev.target.closest('[data-p="tamam"]')){ if(kaydet(o) !== false) kapa(); } });
    o.addEventListener('keydown', ev=>{ if(ev.key==='Escape') kapa(); });
    const ilk = o.querySelector('input'); if(ilk) setTimeout(()=> ilk.focus(), 50);
  }
  function duzeltPenceresi(tur){
    const x = KAZA_TURLERI.find(t=> t.key===tur), k = kazaOku();
    pencere(`${x.ad} kazası`, `<div class="form-field"><label for="tkDuz">Kalan ${x.tur==='oruc' ? 'oruç' : 'namaz'} sayısı</label><input id="tkDuz" type="number" min="0" max="200000" inputmode="numeric" value="${k.borc[tur]}"></div>`, (o)=>{
      const v = Math.max(0, Math.min(200000, parseInt(o.querySelector('#tkDuz').value, 10) || 0));
      const k2 = kazaOku(); k2.gecmis.push({z: Date.now(), t: tur, a: 0, eski: k2.borc[tur]}); k2.borc[tur] = v; kazaYaz(k2); renderKaza(true);
    });
  }
  function hesapPenceresi(){
    pencere('Kaza miktarını hesapla', `
      <p class="tk-aciklama">Namaz kılmadığınız süreyi yaklaşık olarak girin. Her gün için beş vakit ve vitir birer kaza olarak eklenir. Tutamadığınız Ramazan oruçlarının gün sayısını ayrıca yazın.</p>
      <div class="tk-hesap">
        <div class="form-field"><label for="tkYil">Yıl</label><input id="tkYil" type="number" min="0" max="80" inputmode="numeric" placeholder="0"></div>
        <div class="form-field"><label for="tkAy">Ay</label><input id="tkAy" type="number" min="0" max="11" inputmode="numeric" placeholder="0"></div>
        <div class="form-field"><label for="tkGun">Gün</label><input id="tkGun" type="number" min="0" max="365" inputmode="numeric" placeholder="0"></div>
      </div>
      <div class="form-field"><label for="tkOruc">Kaza oruç (gün)</label><input id="tkOruc" type="number" min="0" max="3000" inputmode="numeric" placeholder="0"></div>
      <label class="vb-sesli"><input type="checkbox" id="tkEkle"> <span><b>Mevcut sayıların üzerine ekle</b><small>İşaretlemezseniz sayılar bu hesapla değiştirilir.</small></span></label>
      <p class="tk-aciklama"><i>Kaza borcunun hesabında şüphe varsa bir hocaya danışınız.</i></p>`, (o)=>{
      const n = (id, ust)=> Math.max(0, Math.min(ust, parseInt(o.querySelector(id).value, 10) || 0));
      const gun = Math.round(n('#tkYil', 80)*365.25 + n('#tkAy', 11)*30.44 + n('#tkGun', 365)), oruc = n('#tkOruc', 3000);
      if(!gun && !oruc){ bildirimGoster('Lütfen bir süre yazın.'); return false; }
      const ekle = o.querySelector('#tkEkle').checked, k = kazaOku(), eskiHepsi = {...k.borc};
      KAZA_TURLERI.forEach(t=>{ const v = t.tur==='oruc' ? oruc : gun; if(!v && ekle) return; k.borc[t.key] = (ekle ? k.borc[t.key] : 0) + v; });
      k.gecmis.push({z: Date.now(), t: '*', a: 0, eskiHepsi}); kazaYaz(k);
      bildirimGoster(`${sayi(gun)} günlük namaz${oruc ? ` ve ${sayi(oruc)} oruç` : ''} kaydedildi.`); renderKaza();
    });
  }

  /* ---------- ALIŞKANLIKLAR ---------- */
  function alOku(){ const a = jsonOku('em_aliskanlik', {}); a.liste = Array.isArray(a.liste) ? a.liste : []; a.gunler = a.gunler || {}; return a; }
  function alYaz(a){ // 400 günden eski kayıtları temizle
    const sinir = gunOnce(400); Object.keys(a.gunler).forEach(g=>{ if(g < sinir || !a.gunler[g].length) delete a.gunler[g]; });
    jsonYaz('em_aliskanlik', a);
  }
  const yapildi = (a, gun, id)=> (a.gunler[gun] || []).includes(id);
  function seri(a, id){
    let n = 0, g = yapildi(a, bugunAnahtar(), id) ? 0 : 1; // bugün yapılmadıysa dünden saymaya başla
    while(yapildi(a, gunOnce(g), id)){ n++; g++; }
    return n;
  }
  function enUzun(a, id){ // bu alışkanlığın en uzun aralıksız serisi
    let en = 0, n = 0, onceki = null;
    Object.keys(a.gunler).filter(g=> a.gunler[g].includes(id)).sort().forEach(g=>{
      const t = new Date(g + 'T12:00:00');
      n = (onceki && Math.round((t - onceki) / 86400000) === 1) ? n + 1 : 1;
      if(n > en) en = n; onceki = t;
    });
    return en;
  }
  // Sayfanın başındaki okuma serisi kartı
  function seriKartHtml(){
    const o = okunanOku(), b = bugunAnahtar();
    const s = typeof seriGunSayisi === 'function' ? seriGunSayisi() : 0;
    const en = typeof enUzunSeri === 'function' ? enUzunSeri() : s;
    const ay = b.slice(0,7), ayGun = Object.keys(o).filter(g=> g.startsWith(ay) && o[g].length).length;
    const bugun = virdOkundu(o, b);
    const durum = bugun ? 'Bugün de okudunuz. Allah kabul etsin.'
      : s ? 'Serinizi sürdürmek için bugün bir vird okuyun.'
      : 'Vird sayfalarındaki «Bugün okudum» işaretiyle seriniz başlar.';
    return `<div class="tk-kutu seri-kart${bugun ? ' seri-bugun' : ''}">
      <div class="seri-ana"><span class="seri-isaret" aria-hidden="true">۞</span><b>${s}</b><span>gündür aralıksız<br>vird okuyorsunuz</span></div>
      <div class="seri-yan"><div><b>${Math.max(en, s)}</b><span>en uzun seri</span></div><div><b>${ayGun}</b><span>bu ay</span></div></div>
      <p class="seri-durum">${durum}</p>
    </div>`;
  }
  function ayToplam(a, id){ const ay = bugunAnahtar().slice(0,7); return Object.keys(a.gunler).filter(g=> g.startsWith(ay) && a.gunler[g].includes(id)).length; }
  function alDegistir(id, gun){
    const a = alOku(); const l = a.gunler[gun] = a.gunler[gun] || [];
    const i = l.indexOf(id); if(i>=0) l.splice(i,1); else { l.push(id); titresimVer(25); }
    alYaz(a); renderAliskanlik(true);
    if(i < 0 && gun === bugunAnahtar()){ const n = seri(a, id), x = a.liste.find(z=> z.id === id);
      if(x && [7, 21, 40, 100, 365].includes(n)) bildirimGoster(`Mâşâallah! «${x.ad}» ${n} gündür aralıksız devam ediyor.`); }
  }
  function alKartHtml(){
    const a = alOku(); if(!a.liste.length) return '';
    const b = bugunAnahtar(), n = a.liste.filter(x=> yapildi(a, b, x.id)).length;
    return `<div class="ana-kart" data-git="aliskanlik"><div class="ana-kart-baslik">Alışkanlıklarım</div><div class="ana-kart-isim">${n===a.liste.length ? '✓ Bugün hepsi tamam' : `Bugün ${n} / ${a.liste.length}`}</div></div>`;
  }
  let duzenleme = false;
  function renderAliskanlik(yerinde){
    const y = window.scrollY;
    setRoute('aliskanlik');
    const a = alOku(), b = bugunAnahtar();
    const gunler = [6,5,4,3,2,1,0].map(g=>{ const d = new Date(); d.setDate(d.getDate()-g); return {anahtar: tarihAnahtari(d), ad: g===0 ? 'Bugün' : GUN_KISA[d.getDay()], gun: d.getDate()}; });
    const tamam = a.liste.filter(x=> yapildi(a, b, x.id)).length;
    const mevcut = new Set(a.liste.map(x=> x.ad));
    document.getElementById('content').innerHTML = `
      <div class="crumb"><b>Ana Sayfa</b><span class="sep">›</span>Alışkanlıklarım</div>
      ${sekmeler('aliskanlik')}
      <div class="tk-giris"><h2>Alışkanlıklarım</h2><p>Devam etmek istediğiniz amelleri ekleyin; her gün yaptıkça işaretleyin. <i>«Amellerin Allah katında en sevimlisi, az da olsa devamlı olanıdır.»</i></p></div>
      ${seriKartHtml()}
      ${a.liste.length ? `<div class="tk-kutu tk-ozet tk-ozet-al"><b>${tamam} / ${a.liste.length}</b><span>bugün tamamlandı</span></div>` : ''}
      <div class="al-liste">${a.liste.map(x=>{
        const s = seri(a, x.id), bugunMu = yapildi(a, b, x.id);
        return `<div class="al-satir${bugunMu ? ' al-tamam' : ''}">
          <div class="al-ust"><div class="al-ad">${e(x.ad)}</div>
            ${duzenleme ? `<button type="button" class="tp-link tp-tehlike" data-al="sil" data-id="${x.id}">Sil</button>` : `<div class="al-seri">${s ? `${s} gündür` : ''}${ayToplam(a, x.id) ? `<small>bu ay ${ayToplam(a, x.id)} gün${enUzun(a, x.id) > Math.max(s, 1) ? ` · en uzun ${enUzun(a, x.id)}` : ''}</small>` : ''}</div>`}</div>
          <div class="al-alt">
            <div class="al-gunler">${gunler.map(g=>`<button type="button" class="al-gun${yapildi(a, g.anahtar, x.id) ? ' dolu' : ''}" data-al="gun" data-id="${x.id}" data-gun="${g.anahtar}" aria-pressed="${yapildi(a, g.anahtar, x.id)}" aria-label="${g.ad} ${g.gun}"><span>${g.ad}</span><i>${yapildi(a, g.anahtar, x.id) ? '✓' : g.gun}</i></button>`).join('')}</div>
            <button type="button" class="al-yaptim${bugunMu ? ' dolu' : ''}" data-al="gun" data-id="${x.id}" data-gun="${b}" aria-pressed="${bugunMu}">${bugunMu ? '✓ Yapıldı' : 'Yaptım'}</button>
          </div></div>`; }).join('')}
        ${virdSatiri(gunler)}
      </div>
      <div class="tk-kutu al-ekle">
        <form id="alForm" class="al-form"><input id="alYeni" maxlength="60" placeholder="Yeni alışkanlık, örneğin «Teheccüd namazı kıldım»" aria-label="Yeni alışkanlık"><button type="submit" class="tp-btn tp-btn-ana">Ekle</button></form>
        <div class="al-oneriler">${ONERILER.filter(o=> !mevcut.has(o)).map(o=>`<button type="button" class="al-oneri" data-al="oneri" data-ad="${e(o)}">+ ${e(o)}</button>`).join('')}</div>
      </div>
      <div class="tk-alt">
        ${a.liste.length ? `<button type="button" class="tp-link" data-al="duzenle">${duzenleme ? 'Bitti' : 'Düzenle'}</button>` : ''}
        <button type="button" class="tp-link" data-al="yedek">Yedek al</button>
        <label class="tp-link tk-dosya">Yedekten yükle<input type="file" accept="application/json" data-al="yukle" hidden></label>
      </div>
      <p class="tk-gizli">Kayıtlarınız bu cihazda saklanır; kimseyle paylaşılmaz. Geçmiş günleri işaretlemek için günlere dokunun.</p>
      ${esitleKutu()}
      ${footerHtml()}`;
    const c = document.getElementById('content'); sekmeBagla(c); esitleBagla();
    const vs = c.querySelector('[data-vird-git]'); if(vs) vs.onclick = ()=> yolaGit('gunluk');
    c.querySelector('#alForm').onsubmit = (ev)=>{ ev.preventDefault(); ekle(c.querySelector('#alYeni').value); };
    c.querySelectorAll('[data-al]').forEach(n=>{
      const is = n.dataset.al;
      if(is==='yukle'){ n.onchange = ()=> yedekYukle(n.files[0], 'em_aliskanlik', renderAliskanlik); return; }
      n.onclick = ()=>{
        if(is==='gun') alDegistir(n.dataset.id, n.dataset.gun);
        else if(is==='oneri') ekle(n.dataset.ad);
        else if(is==='duzenle'){ duzenleme = !duzenleme; renderAliskanlik(true); }
        else if(is==='sil'){ const a2 = alOku(), x = a2.liste.find(z=> z.id===n.dataset.id);
          if(x && confirm(`«${x.ad}» silinsin mi? Geçmiş işaretleri de silinir.`)){ a2.liste = a2.liste.filter(z=> z.id!==x.id); Object.values(a2.gunler).forEach(l=>{ const i = l.indexOf(x.id); if(i>=0) l.splice(i,1); }); alYaz(a2); renderAliskanlik(true); } }
        else if(is==='yedek') yedekAl('em_aliskanlik', 'aliskanliklar');
      };
    });
    if(yerinde) window.scrollTo({top:y}); else window.scrollTo({top:0});
  }
  // Otomatik satır: vird sayfalarındaki «Bugün okudum» işaretinden (em_okunan) gelir
  const okunanOku = ()=> jsonOku('em_okunan', {});
  const virdOkundu = (o, gun)=> (o[gun] || []).length > 0;
  function virdSatiri(gunler){
    const o = okunanOku();
    const b = bugunAnahtar(), bugunMu = virdOkundu(o, b);
    const s = typeof seriGunSayisi === 'function' ? seriGunSayisi() : 0;
    const ay = b.slice(0,7), ayGun = Object.keys(o).filter(g=> g.startsWith(ay) && o[g].length).length;
    return `<div class="al-satir al-otomatik${bugunMu ? ' al-tamam' : ''}">
      <div class="al-ust"><div class="al-ad">Vird okudum <small>otomatik · vird sayfasındaki «Bugün okudum» işaretinden</small></div>
        <div class="al-seri">${s ? `${s} gündür` : ''}${ayGun ? `<small>bu ay ${ayGun} gün</small>` : ''}</div></div>
      <div class="al-alt">
        <div class="al-gunler">${gunler.map(g=>`<span class="al-gun${virdOkundu(o, g.anahtar) ? ' dolu' : ''}"><span>${g.ad}</span><i>${virdOkundu(o, g.anahtar) ? '✓' : g.gun}</i></span>`).join('')}</div>
        <button type="button" class="al-yaptim${bugunMu ? ' dolu' : ''}" data-vird-git>${bugunMu ? `✓ ${(o[b]||[]).length} vird` : 'Virde git ›'}</button>
      </div></div>`;
  }

  /* ---------- AYLIK ÖZET ---------- */
  let ozetAy = 0; // 0: bu ay, 1: geçen ay …
  function renderOzet(){
    setRoute('ozet');
    const bugun = new Date(), ilk = new Date(bugun.getFullYear(), bugun.getMonth() - ozetAy, 1);
    const ayAnahtar = tarihAnahtari(ilk).slice(0,7);
    const ayGunSayisi = new Date(ilk.getFullYear(), ilk.getMonth()+1, 0).getDate();
    const gecenGun = ozetAy === 0 ? bugun.getDate() : ayGunSayisi;
    const ayAdi = `${MILADI_AYLAR[ilk.getMonth()]} ${ilk.getFullYear()}`;
    const ayIci = (g)=> g.startsWith(ayAnahtar);
    // Kaza
    const k = kazaOku();
    const bas = ilk.getTime(), son = new Date(ilk.getFullYear(), ilk.getMonth()+1, 1).getTime();
    const kazaEdilen = {}; k.gecmis.filter(s=> s.z >= bas && s.z < son && s.a < 0).forEach(s=> kazaEdilen[s.t] = (kazaEdilen[s.t]||0) + 1);
    const kazaToplamAy = Object.values(kazaEdilen).reduce((a,b)=> a+b, 0);
    const gunluk = k.gunluk || {};
    const gunlukGunler = Object.keys(gunluk).filter(ayIci);
    const vakitSay = gunlukGunler.reduce((a,g)=> a + gunluk[g].filter(t=> t!=='vitir').length, 0);
    // Alışkanlık
    const a = alOku();
    const alSatir = a.liste.map(x=>{ const n = Object.keys(a.gunler).filter(g=> ayIci(g) && a.gunler[g].includes(x.id)).length; return {ad:x.ad, n}; });
    // Vird
    const o = okunanOku();
    const virdGun = Object.keys(o).filter(g=> ayIci(g) && o[g].length).length;
    const virdAdet = Object.keys(o).filter(ayIci).reduce((t,g)=> t + o[g].length, 0);
    // Zikir
    const df = jsonOku('em_zikir_defter', {gun:{}, tur:{}});
    const zikirGun = Object.keys(df.gun || {}).filter(ayIci);
    const zikirToplam = zikirGun.reduce((t,g)=> t + Object.values(df.gun[g]).reduce((x,y)=> x+y, 0), 0);
    const zikirTur = zikirGun.reduce((t,g)=> t + Object.values((df.tur||{})[g] || {}).reduce((x,y)=> x+y, 0), 0);
    // Kur'ân
    const kr = jsonOku('em_kuran', {});
    const hatimAy = (kr.hatimler || []).filter(h=> h.bitis && ayIci(h.bitis)).length;

    const yuzde = (n, t)=> t ? Math.round(n/t*100) : 0;
    const satir = (ad, n, t, ek)=> `<div class="oz-satir"><div class="oz-ad">${e(ad)}</div><div class="oz-cubuk"><span style="width:${Math.min(100, yuzde(n, t))}%"></span></div><div class="oz-sayi">${ek || `${n} / ${t}`}</div></div>`;
    const bosMu = !kazaToplamAy && !vakitSay && !alSatir.some(x=> x.n) && !virdGun && !zikirToplam && !hatimAy;
    document.getElementById('content').innerHTML = `
      <div class="crumb"><b>Ana Sayfa</b><span class="sep">›</span>Aylık Özet</div>
      ${sekmeler('ozet')}
      <div class="tk-giris"><h2>Aylık Özet</h2>
        <div class="oz-ay"><button type="button" class="tp-link" data-oz="onceki" aria-label="Önceki ay">‹</button><b>${ayAdi}</b><button type="button" class="tp-link" data-oz="sonraki" aria-label="Sonraki ay" ${ozetAy===0 ? 'disabled' : ''}>›</button></div></div>
      ${bosMu ? `<div class="tk-kutu tk-bos"><p>Bu ay için henüz kayıt yok. Vird okudukça, zikir çektikçe, kaza kıldıkça ve alışkanlıklarınızı işaretledikçe özetiniz burada oluşur.</p></div>` : `
      <div class="tk-kutu tk-ozet"><div class="tk-ozet-sayilar">
        <div><b>${virdGun}</b><span>gün vird okundu</span></div>
        <div><b>${sayi(zikirToplam)}</b><span>zikir</span></div>
        <div><b>${sayi(kazaToplamAy)}</b><span>kaza kılındı</span></div>
      </div><div class="tk-not">${ayAdi} · ${gecenGun} gün</div></div>
      <div class="tk-kutu oz-kutu"><h3>İbadetler</h3>
        ${satir('Vird okunan gün', virdGun, gecenGun)}
        ${virdAdet ? `<div class="oz-not">Toplam ${virdAdet} vird okundu olarak işaretlendi.</div>` : ''}
        ${gunlukGunler.length ? satir('Vaktinde işaretlenen namaz', vakitSay, gecenGun*5) : ''}
        ${zikirToplam ? satir('Zikir çekilen gün', zikirGun.length, gecenGun, `${zikirGun.length} gün`) : ''}
        ${zikirTur ? `<div class="oz-not">${sayi(zikirTur)} tur tamamlandı.</div>` : ''}
        ${hatimAy ? `<div class="oz-not">✓ Bu ay ${hatimAy} hatim tamamlandı. Allah kabul etsin.</div>` : ''}
      </div>
      ${alSatir.length ? `<div class="tk-kutu oz-kutu"><h3>Alışkanlıklar</h3>${alSatir.map(x=> satir(x.ad, x.n, gecenGun)).join('')}</div>` : ''}
      ${kazaToplamAy ? `<div class="tk-kutu oz-kutu"><h3>Kılınan kazalar</h3>${KAZA_TURLERI.filter(t=> kazaEdilen[t.key]).map(t=> `<div class="oz-satir oz-duz"><div class="oz-ad">${t.ad}</div><div class="oz-sayi">${sayi(kazaEdilen[t.key])}</div></div>`).join('')}</div>` : ''}`}
      <p class="tk-gizli">Özet, bu cihazdaki kayıtlardan hesaplanır.</p>
      ${esitleKutu()}
      ${footerHtml()}`;
    const c = document.getElementById('content'); sekmeBagla(c); esitleBagla();
    c.querySelector('[data-oz="onceki"]').onclick = ()=>{ if(ozetAy < 12){ ozetAy++; renderOzet(); } };
    c.querySelector('[data-oz="sonraki"]').onclick = ()=>{ if(ozetAy > 0){ ozetAy--; renderOzet(); } };
    window.scrollTo({top:0});
  }
  const esitleKutu = ()=> typeof Esitle !== 'undefined' ? Esitle.kutuHtml() : '';
  const esitleBagla = ()=>{ if(typeof Esitle !== 'undefined') Esitle.bagla(); };

  function ekle(ad){
    ad = String(ad||'').replace(/\s+/g,' ').trim().slice(0,60); if(!ad) return;
    const a = alOku();
    if(a.liste.some(x=> x.ad.toLocaleLowerCase('tr')===ad.toLocaleLowerCase('tr'))){ bildirimGoster('Bu alışkanlık zaten listede.'); return; }
    if(a.liste.length >= 30){ bildirimGoster('En fazla 30 alışkanlık eklenebilir.'); return; }
    a.liste.push({id: Date.now().toString(36) + Math.random().toString(36).slice(2,6), ad}); alYaz(a); renderAliskanlik(true);
  }

  /* ---------- yedek ---------- */
  function yedekAl(anahtar, ad){
    const veri = JSON.stringify({tur: anahtar, tarih: new Date().toISOString(), veri: jsonOku(anahtar, {})}, null, 1);
    const u = URL.createObjectURL(new Blob([veri], {type:'application/json'}));
    const l = document.createElement('a'); l.href = u; l.download = `${ad}-${bugunAnahtar()}.json`; document.body.appendChild(l); l.click(); l.remove();
    setTimeout(()=> URL.revokeObjectURL(u), 2000);
  }
  function yedekYukle(dosya, anahtar, yenile){
    if(!dosya) return;
    dosya.text().then(t=>{
      const d = JSON.parse(t);
      if(!d || d.tur !== anahtar || typeof d.veri !== 'object') throw 0;
      if(!confirm('Bu cihazdaki mevcut kayıtlar yedekteki kayıtlarla değiştirilecek. Devam edilsin mi?')) return;
      jsonYaz(anahtar, d.veri); bildirimGoster('Yedek yüklendi.'); yenile();
    }).catch(()=> bildirimGoster('Bu dosya geçerli bir yedek değil.'));
  }

  // Ana sayfa: «Kaza ve Alışkanlık» kartı, iki satır (her zaman görünür)
  function kartlarHtml(){
    const k = kazaOku(), t = kazaToplam(k), a = alOku(), b = bugunAnahtar();
    const kazaYazi = (!t.namaz && !t.oruc) ? (t.kNamaz || t.kOruc ? '✓ Kayıtlı kaza kalmadı' : 'Kaza namaz ve oruçlarınızı kaydedin')
      : `${t.namaz ? sayi(t.namaz)+' namaz' : ''}${t.namaz && t.oruc ? ' · ' : ''}${t.oruc ? sayi(t.oruc)+' oruç' : ''} kaldı`;
    const n = a.liste.filter(x=> yapildi(a, b, x.id)).length;
    const alYazi = !a.liste.length ? 'Günlük amellerinizi işaretleyin' : n===a.liste.length ? '✓ Bugün hepsi tamam' : `Bugün ${n} / ${a.liste.length}`;
    return `<div class="ana-kart ana-kart-liste tk-ana-kart"><div class="ana-kart-baslik">Kaza ve Alışkanlık Takibi</div>
      <div class="yaklasan-satir" role="link" tabindex="0" data-git="kaza"><span class="yaklasan-ad">Kaza Takibi</span><span class="yaklasan-tarih">${kazaYazi}</span><span class="yaklasan-kalan">Aç ›</span></div>
      <div class="yaklasan-satir" role="link" tabindex="0" data-git="aliskanlik"><span class="yaklasan-ad">Alışkanlıklarım</span><span class="yaklasan-tarih">${alYazi}</span><span class="yaklasan-kalan">Aç ›</span></div>
      <div class="yaklasan-satir" role="link" tabindex="0" data-git="ozet"><span class="yaklasan-ad">Aylık Özet</span><span class="yaklasan-tarih">${MILADI_AYLAR[new Date().getMonth()]} ayındaki ibadetleriniz</span><span class="yaklasan-kalan">Aç ›</span></div></div>`;
  }
  const sekmeler = (aktif)=> `<div class="evrad-sekmeler tk-sekmeler" role="tablist" aria-label="Takip">
    <button type="button" role="tab" class="evrad-sekme${aktif==='kaza'?' aktif':''}" aria-selected="${aktif==='kaza'}" data-tk-git="kaza">Kaza Takibi</button>
    <button type="button" role="tab" class="evrad-sekme${aktif==='aliskanlik'?' aktif':''}" aria-selected="${aktif==='aliskanlik'}" data-tk-git="aliskanlik">Alışkanlıklarım</button>
    <button type="button" role="tab" class="evrad-sekme${aktif==='ozet'?' aktif':''}" aria-selected="${aktif==='ozet'}" data-tk-git="ozet">Aylık Özet</button></div>`;
  function sekmeBagla(c){ c.querySelectorAll('[data-tk-git]').forEach(b=> b.onclick = ()=> yolaGit(b.dataset.tkGit)); }

  // Stil
  const css = document.createElement('style');
  css.textContent = `
.tk-sekmeler{ justify-content:center; margin-bottom:14px; }
.tk-ana-kart .yaklasan-kalan{ min-width:0; }
.tk-giris{ text-align:center; max-width:640px; margin:4px auto 18px; }
.tk-giris h2{ font-family:'Salavat','Cormorant Garamond',serif; color:var(--crimson-dark); font-size:1.9rem; margin:6px 0 8px; }
.tk-giris p{ color:var(--ink-soft); line-height:1.6; margin:0; }
.tk-kutu{ max-width:640px; margin:0 auto 14px; background:var(--paper-card); border:1px solid var(--line); border-radius:16px; padding:16px 18px; box-shadow:var(--shadow); }
.tk-bos{ text-align:center; } .tk-bos p{ margin:0 0 12px; color:var(--ink-soft); }
.tk-ozet-sayilar{ display:grid; grid-template-columns:repeat(3,1fr); text-align:center; gap:8px; }
.tk-ozet-sayilar b{ display:block; font-family:'Salavat','Inter',sans-serif; font-size:1.6rem; color:var(--crimson-dark); font-variant-numeric:lining-nums; }
.tk-ozet-sayilar span{ font-size:12px; color:var(--ink-soft); }
.tk-cubuk{ height:8px; border-radius:8px; background:var(--crimson-wash); margin:14px 0 6px; overflow:hidden; }
.tk-cubuk span{ display:block; height:100%; background:var(--crimson); border-radius:8px; transition:width .3s; }
.tk-not{ text-align:center; font-size:12.5px; color:var(--ink-soft); }
.tk-liste{ max-width:640px; margin:0 auto; display:flex; flex-direction:column; gap:8px; }
.tk-satir{ display:grid; grid-template-columns:1fr auto auto auto; align-items:center; gap:10px; background:var(--paper-card); border:1px solid var(--line); border-radius:14px; padding:10px 12px 10px 16px; }
.tk-satir.tk-oruc{ margin-top:8px; border-color:var(--gold-soft); }
.tk-ad{ font-family:'Salavat','Cormorant Garamond',serif; font-size:1.2rem; font-weight:700; color:var(--ink); }
.tk-ad small{ display:block; font-family:'Salavat','Inter',sans-serif; font-size:11px; font-weight:400; color:var(--ink-soft); }
.tk-sayi{ min-width:64px; font-family:'Salavat','Inter',sans-serif; font-size:1.35rem; font-weight:700; font-variant-numeric:lining-nums; color:var(--crimson-dark); background:none; border:1px dashed transparent; border-radius:10px; padding:4px 8px; cursor:pointer; text-align:right; }
.tk-sayi:hover{ border-color:var(--gold-soft); }
.tk-ekle{ width:38px; height:38px; border-radius:50%; border:1px solid var(--line); background:var(--paper); color:var(--crimson-dark); font-size:20px; cursor:pointer; }
.tk-kildim{ font-family:'Salavat','Inter',sans-serif; font-weight:700; font-size:14px; padding:10px 16px; border-radius:100px; border:none; background:var(--crimson); color:var(--on-accent); cursor:pointer; min-width:84px; }
.tk-kildim:disabled{ opacity:.35; cursor:default; }
.tk-kildim:active, .tk-ekle:active{ transform:scale(.95); }
.tk-alt{ display:flex; flex-wrap:wrap; justify-content:center; gap:6px 18px; margin:18px auto 6px; }
.tk-dosya{ cursor:pointer; }
.tk-gizli{ text-align:center; font-size:12px; color:var(--ink-soft); max-width:560px; margin:4px auto 0; }
.tk-pencere .tk-hesap{ display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
.tk-aciklama{ font-size:13px; color:var(--ink-soft); line-height:1.55; margin:0 0 10px; }
.seri-kart{ display:grid; grid-template-columns:1fr auto; gap:6px 18px; align-items:center; border:1px solid var(--gold-soft); background:linear-gradient(135deg, var(--paper-card), var(--info-bg)); }
.seri-ana{ display:flex; align-items:center; gap:12px; }
.seri-isaret{ font-size:1.7rem; color:var(--gold-text); line-height:1; }
.seri-ana b{ font-family:'Salavat','Inter',sans-serif; font-size:2.6rem; line-height:1; color:var(--crimson-dark); font-variant-numeric:lining-nums; }
.seri-ana span:last-child{ font-size:13.5px; line-height:1.3; color:var(--ink-soft); }
.seri-yan{ display:flex; gap:16px; text-align:center; }
.seri-yan b{ display:block; font-family:'Salavat','Inter',sans-serif; font-size:1.25rem; color:var(--crimson-dark); font-variant-numeric:lining-nums; }
.seri-yan span{ font-size:11.5px; color:var(--ink-soft); }
.seri-durum{ grid-column:1 / -1; margin:4px 0 0; font-size:13px; color:var(--ink-soft); }
.seri-bugun .seri-durum{ color:var(--gold-text); font-weight:600; }
@media (max-width:420px){ .seri-kart{ grid-template-columns:1fr; } .seri-yan{ justify-content:flex-start; } }
.tk-ozet-al{ display:flex; align-items:baseline; justify-content:center; gap:8px; }
.tk-ozet-al b{ font-family:'Salavat','Inter',sans-serif; font-size:1.5rem; color:var(--crimson-dark); font-variant-numeric:lining-nums; }
.tk-ozet-al span{ color:var(--ink-soft); }
.al-liste{ max-width:640px; margin:0 auto; display:flex; flex-direction:column; gap:10px; }
.al-satir{ background:var(--paper-card); border:1px solid var(--line); border-radius:14px; padding:12px 14px; }
.al-satir.al-tamam{ border-color:var(--crimson); }
.al-ust{ display:flex; justify-content:space-between; align-items:baseline; gap:10px; margin-bottom:10px; }
.al-ad{ font-family:'Salavat','Cormorant Garamond',serif; font-size:1.15rem; font-weight:700; color:var(--ink); }
.al-seri{ text-align:right; font-family:'Salavat','Inter',sans-serif; font-size:12.5px; font-weight:700; color:var(--gold-text); white-space:nowrap; }
.al-seri small{ display:block; font-weight:400; color:var(--ink-soft); }
.al-alt{ display:flex; align-items:center; gap:10px; }
.al-gunler{ display:grid; grid-template-columns:repeat(7,1fr); gap:4px; flex:1; }
.al-gun{ display:flex; flex-direction:column; align-items:center; gap:2px; background:none; border:none; padding:0; cursor:pointer; color:var(--ink-soft); font-family:'Salavat','Inter',sans-serif; }
.al-gun span{ font-size:10px; }
.al-gun i{ font-style:normal; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; border:1px solid var(--line); font-size:12px; font-variant-numeric:lining-nums; background:var(--paper); }
.al-gun.dolu i{ background:var(--crimson); border-color:var(--crimson); color:var(--on-accent); }
.al-yaptim{ font-family:'Salavat','Inter',sans-serif; font-weight:700; font-size:14px; padding:10px 14px; border-radius:100px; border:1.5px solid var(--crimson); background:var(--paper-card); color:var(--crimson-dark); cursor:pointer; white-space:nowrap; min-width:92px; }
.al-yaptim.dolu{ background:var(--crimson); color:var(--on-accent); }
.al-ekle{ margin-top:14px; }
.al-form{ display:flex; gap:8px; }
.al-form input{ flex:1; min-width:0; padding:10px 12px; border:1px solid var(--line); border-radius:10px; background:var(--paper); color:var(--ink); font:inherit; }
.al-oneriler{ display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
.al-oneri{ font-family:'Salavat','Inter',sans-serif; font-size:12.5px; padding:6px 11px; border-radius:100px; border:1px solid var(--gold-soft); background:var(--info-bg); color:var(--ink-soft); cursor:pointer; }
.al-oneri:hover{ border-color:var(--crimson); color:var(--crimson-dark); }
.tk-gunluk-bas{ display:flex; justify-content:space-between; align-items:baseline; margin-bottom:10px; }
.tk-gunluk-bas b{ font-family:'Salavat','Cormorant Garamond',serif; font-size:1.15rem; color:var(--ink); }
.tk-gunluk-bas span{ font-family:'Salavat','Inter',sans-serif; font-weight:700; color:var(--crimson-dark); font-variant-numeric:lining-nums; }
.tk-gunluk-liste{ display:grid; grid-template-columns:repeat(6,1fr); gap:6px; }
.tk-gunluk-btn{ display:flex; flex-direction:column; align-items:center; gap:4px; background:none; border:none; padding:0; cursor:pointer; color:var(--ink); font-family:'Salavat','Inter',sans-serif; font-size:12px; }
.tk-gunluk-btn i{ font-style:normal; width:40px; height:40px; border-radius:50%; border:1.5px solid var(--line); background:var(--paper); display:flex; align-items:center; justify-content:center; font-size:16px; font-weight:700; }
.tk-gunluk-btn.dolu i{ background:var(--crimson); border-color:var(--crimson); color:var(--on-accent); }
.tk-gunluk-btn:disabled{ opacity:.4; cursor:default; }
.tk-gunluk .tk-aciklama{ margin:10px 0 0; text-align:center; }
.tk-dun{ border-color:var(--gold-soft); background:var(--info-bg); text-align:center; }
.tk-dun p{ margin:0 0 10px; }
.tk-dun .tp-satir{ justify-content:center; flex-wrap:wrap; gap:8px; }
.al-otomatik{ border-style:dashed; }
.al-otomatik .al-ad small{ display:block; font-family:'Salavat','Inter',sans-serif; font-size:11px; font-weight:400; color:var(--ink-soft); }
.al-otomatik .al-gun{ cursor:default; }
.oz-ay{ display:flex; align-items:center; justify-content:center; gap:14px; font-family:'Salavat','Inter',sans-serif; font-size:1.05rem; }
.oz-ay .tp-link{ font-size:1.4rem; padding:0 8px; }
.oz-ay .tp-link:disabled{ opacity:.3; }
.oz-kutu h3{ font-family:'Salavat','Cormorant Garamond',serif; color:var(--crimson-dark); font-size:1.2rem; margin:0 0 10px; }
.oz-satir{ display:grid; grid-template-columns:minmax(0,1.3fr) 1fr auto; align-items:center; gap:10px; padding:6px 0; border-top:1px solid var(--line); }
.oz-satir:first-of-type{ border-top:none; }
.oz-satir.oz-duz{ grid-template-columns:1fr auto; }
.oz-ad{ font-size:14px; color:var(--ink); }
.oz-cubuk{ height:7px; border-radius:7px; background:var(--crimson-wash); overflow:hidden; }
.oz-cubuk span{ display:block; height:100%; background:var(--crimson); border-radius:7px; }
.oz-sayi{ font-family:'Salavat','Inter',sans-serif; font-weight:700; color:var(--crimson-dark); font-size:13px; font-variant-numeric:lining-nums; white-space:nowrap; text-align:right; }
.oz-not{ font-size:12.5px; color:var(--ink-soft); padding:2px 0 6px; }
@media (max-width:520px){
  .tk-gunluk-btn i{ width:36px; height:36px; }
  .oz-satir{ grid-template-columns:1fr auto; } .oz-satir .oz-cubuk{ grid-column:1 / -1; order:3; }
  .tk-satir{ grid-template-columns:1fr auto auto; padding:10px 10px 10px 14px; gap:8px; }
  .tk-satir .tk-ad{ grid-column:1 / -1; display:flex; justify-content:space-between; align-items:baseline; }
  .tk-satir .tk-sayi{ text-align:left; }
  .al-alt{ flex-direction:column; align-items:stretch; }
  .al-yaptim{ width:100%; }
  .al-gun i{ width:34px; height:34px; }
}`;
  document.head.appendChild(css);

  return { renderKaza, renderAliskanlik, renderOzet, kartlarHtml };
})();
