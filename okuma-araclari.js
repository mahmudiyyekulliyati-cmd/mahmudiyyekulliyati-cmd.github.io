/* =====================================================================
   OKUMA ARAÇLARI
   - EkranAcik : vird okurken ekranın kararmasını/kapanmasını engeller (Wake Lock)
   - Zikirmatik: tesbîhât ve zikir sayacı
   Bu dosya ana betikten önce yüklenir; ana betikteki yardımcılar (hafizaOku,
   bildirimGoster vb.) sadece kullanıcı etkileşimi anında çağrılır.
   ===================================================================== */

/* ---------------- EKRANI AÇIK TUT ---------------- */
const EkranAcik = (()=>{
  let kilit = null, tercih = null;
  const destek = ()=> 'wakeLock' in navigator;
  const tercihOku = ()=>{ if(tercih===null) tercih = hafizaOku('em_ekran','0')==='1'; return tercih; };
  async function al(){
    if(!destek() || kilit) return;
    try{
      kilit = await navigator.wakeLock.request('screen');
      kilit.addEventListener('release', ()=>{ kilit = null; });
    }catch(e){ kilit = null; }
  }
  function birak(){ if(kilit){ try{ kilit.release(); }catch(e){} kilit = null; } }
  function gerekli(){ return (tercihOku() && !!document.getElementById('okumaAraclari')); }
  function uygula(){ if(gerekli()) al(); else birak(); guncelle(); }
  function guncelle(){
    const b = document.getElementById('ekranBtn');
    if(!b) return;
    const ac = tercihOku();
    b.classList.toggle('aktif', ac);
    b.setAttribute('aria-pressed', String(ac));
    b.title = ac ? 'Ekran açık tutuluyor (kapatmak için dokunun)' : 'Okurken ekranı açık tut';
  }
  function degistir(){
    if(!destek()){ bildirimGoster('Tarayıcınız ekranı açık tutma özelliğini desteklemiyor.'); return; }
    tercih = !tercihOku();
    hafizaYaz('em_ekran', tercih ? '1' : '0');
    uygula();
    bildirimGoster(tercih ? 'Vird sayfalarında ekran kararmayacak.' : 'Ekran normal ayarına döndü.');
  }
  document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') uygula(); });
  return { uygula, degistir, guncelle };
})();

/* ---------------- ZİKİRMATİK ---------------- */
const Zikirmatik = (()=>{
  const ZIKIRLER = [
    { id:'tesbihat', ad:'Namaz tesbîhâtı', adimlar:[
      {ad:'Sübhânallâh', ar:'سُبْحَانَ اللّٰهِ', hedef:33},
      {ad:'Elhamdülillâh', ar:'اَلْحَمْدُ لِلّٰهِ', hedef:33},
      {ad:'Allâhu ekber', ar:'اَللّٰهُ أَكْبَرُ', hedef:33} ] },
    { id:'tevhid', ad:'Kelime-i tevhîd', adimlar:[{ad:'Lâ ilâhe illallâh', ar:'لَا إِلٰهَ إِلَّا اللّٰهُ', hedef:100}] },
    { id:'istigfar', ad:'İstiğfâr', adimlar:[{ad:'Estağfirullâh', ar:'أَسْتَغْفِرُ اللّٰهَ', hedef:100}] },
    { id:'salavat', ad:'Salavât-ı şerîfe', adimlar:[{ad:'Allâhümme salli alâ seyyidinâ Muhammed', ar:'اَللّٰهُمَّ صَلِّ عَلٰى سَيِّدِنَا مُحَمَّدٍ', hedef:100}] },
    { id:'tesbih', ad:'Sübhânallâhi ve bihamdihî', adimlar:[{ad:'Sübhânallâhi ve bihamdihî', ar:'سُبْحَانَ اللّٰهِ وَبِحَمْدِه۪', hedef:100}] },
    { id:'havkale', ad:'Lâ havle', adimlar:[{ad:'Lâ havle ve lâ kuvvete illâ billâh', ar:'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ', hedef:100}] },
    { id:'esma', ad:'Esmâ-i Hüsnâ', adimlar:[{ad:'', ar:'', hedef:0}] },   // Esmâ-i Hüsnâ sayfasından seçilen isim (d.esma)
    { id:'serbest', ad:'Serbest', adimlar:[{ad:'Serbest zikir', ar:'', hedef:0}] },
  ];
  const CEVRE = 2*Math.PI*88;
  let d = null;
  function yukle(){
    if(d) return d;
    d = Object.assign({id:'tesbihat', adim:0, sayi:0, serbestHedef:0, toplam:0, titresim:true}, jsonOku('em_zikirmatik', {}));
    if(d.esma) ZIKIRLER.find(z=>z.id==='esma').adimlar = [d.esma];
    if(!ZIKIRLER.some(z=>z.id===d.id) || (d.id==='esma' && !d.esma)){ d.id = 'tesbihat'; d.adim = 0; d.sayi = 0; }
    return d;
  }
  const kaydet = ()=> jsonYaz('em_zikirmatik', d);
  const zikir = ()=> ZIKIRLER.find(z=>z.id===d.id);
  const adim = ()=> zikir().adimlar[Math.min(d.adim, zikir().adimlar.length-1)];
  const hedef = ()=> d.id==='serbest' ? (Number(d.serbestHedef)||0) : adim().hedef;
  const sayiYaz = (n)=> Number(n).toLocaleString('tr-TR');
  const titret = (p)=>{ if(d.titresim) titresimVer(p); };

  /* Zikir defteri: her zikir türü için günlük sayı, tamamlanan tur ve toplam (sadece bu cihazda).
     em_zikir_defter = { gun:{'2026-11-30':{istigfar:100,…}}, tur:{'2026-11-30':{tesbihat:2}}, toplam:{istigfar:8300}, turToplam:{tesbihat:412} } */
  let defter = null;
  function defterYukle(){
    if(defter) return defter;
    defter = Object.assign({gun:{}, tur:{}, toplam:{}, turToplam:{}}, jsonOku('em_zikir_defter', {}));
    // Türlere ayrılmadan önce tutulan toplam «önceki kayıtlar» olarak saklanır
    if(defter.onceki===undefined){ defter.onceki = Number(yukle().toplam)||0; defterKaydet(); }
    return defter;
  }
  function defterKaydet(){
    // 400 günden eski günlük ayrıntılar silinir; toplamlar kalır
    const gunler = Object.keys(defter.gun).sort();
    if(gunler.length > 400) gunler.slice(0, gunler.length-400).forEach(g=>{ delete defter.gun[g]; delete defter.tur[g]; });
    jsonYaz('em_zikir_defter', defter);
  }
  const bugunAnahtari = ()=> tarihAnahtari(new Date());
  function defterEkle(id, turTamam){
    const df = defterYukle(), g = bugunAnahtari();
    (df.gun[g] = df.gun[g] || {})[id] = (df.gun[g][id]||0) + 1;
    df.toplam[id] = (df.toplam[id]||0) + 1;
    if(turTamam){ (df.tur[g] = df.tur[g] || {})[id] = (df.tur[g][id]||0) + 1; df.turToplam[id] = (df.turToplam[id]||0) + 1; }
    defterKaydet();
  }
  const gunSayisi = (id, g)=> ((defterYukle().gun[g]||{})[id]) || 0;
  const gunToplami = (g)=> Object.values(defterYukle().gun[g]||{}).reduce((a,b)=>a+b, 0);
  function sonGunler(n){
    const l = []; const t = new Date();
    for(let i=n-1;i>=0;i--){ const x = new Date(t.getFullYear(), t.getMonth(), t.getDate()-i); l.push(x); }
    return l;
  }
  function zikirSerisi(){
    const t = new Date(); let n = 0;
    // Bugün henüz zikir çekilmediyse seri dünden sayılır
    let i = gunToplami(tarihAnahtari(t)) ? 0 : 1;
    for(;; i++){ const x = new Date(t.getFullYear(), t.getMonth(), t.getDate()-i); if(gunToplami(tarihAnahtari(x))) n++; else break; if(n>3650) break; }
    return n;
  }

  function ciz(){
    const o = document.getElementById('zkPencere'); if(!o) return;
    const z = zikir(), a = adim(), h = hedef();
    o.querySelectorAll('[data-zk-sec]').forEach(c=> c.classList.toggle('aktif', c.dataset.zkSec===d.id));
    o.querySelector('.zk-ar').textContent = a.ar || '';
    o.querySelector('.zk-ar').hidden = !a.ar;
    o.querySelector('.zk-ad').textContent = a.ad + (z.adimlar.length>1 ? ` · ${d.adim+1}/${z.adimlar.length}` : '');
    o.querySelector('.zk-sayi').textContent = sayiYaz(d.sayi);
    o.querySelector('.zk-hedef').textContent = h ? `/ ${h}` : 'hedefsiz';
    const oran = h ? Math.min(1, d.sayi/h) : (d.sayi % 100)/100;
    o.querySelector('.zk-halka-on').style.strokeDashoffset = String(CEVRE*(1-oran));
    o.querySelector('.zk-daire').classList.toggle('tamam', !!h && d.sayi>=h);
    const g = bugunAnahtari(), df = defterYukle();
    const bugun = gunSayisi(d.id, g), toplam = df.toplam[d.id] || 0, tur = (df.tur[g]||{})[d.id] || 0;
    o.querySelector('.zk-ozet').innerHTML = `<span class="zk-ozet-ad">${escapeHtml(z.ad)}</span>
      <span class="zk-ozet-sayilar"><span><b>${sayiYaz(bugun)}</b> bugün</span>${z.adimlar.length>1 || (hedef() && d.id!=='serbest') ? `<span><b>${sayiYaz(tur)}</b> tur</span>` : ''}<span><b>${sayiYaz(toplam)}</b> toplam</span></span>`;
    o.querySelector('[data-zk="titresim"]').textContent = d.titresim ? 'Titreşim: açık' : 'Titreşim: kapalı';
    const anahtar = o.querySelector('.zk-daire .haptik-anahtar'); if(anahtar) anahtar.disabled = !d.titresim;
    const hg = o.querySelector('.zk-serbest-hedef'); hg.hidden = d.id!=='serbest';
    const hi = o.querySelector('#zkHedefGir'); if(document.activeElement!==hi) hi.value = d.serbestHedef || '';
  }
  function say(){
    const z = zikir(), h = hedef();
    if(h && d.sayi >= h){
      // Hedef tamamlanmışsa: çok adımlıysa sonraki adıma geç, değilse yeniden başla
      if(d.adim < z.adimlar.length-1){ d.adim++; d.sayi = 0; }
      else { d.adim = 0; d.sayi = 0; }
    }
    d.sayi++; d.toplam++;
    const yeniH = hedef();
    const turBitti = !!yeniH && d.sayi === yeniH && d.adim >= z.adimlar.length-1;
    defterEkle(d.id, turBitti);
    if(yeniH && d.sayi === yeniH){
      titret([70,50,70,50,120]);
      const sonAdim = d.adim >= z.adimlar.length-1;
      bildirimGoster(sonAdim ? `${z.ad} tamamlandı. Allah kabul etsin.` : `${adim().ad} tamamlandı. Sıradaki: ${z.adimlar[d.adim+1].ad}`);
      if(!sonAdim){ d.adim++; d.sayi = 0; }
    } else if(d.sayi % 33 === 0 || d.sayi % 100 === 0){ titret([40,40,40]); }
    else titret(14);
    kaydet(); ciz();
    const daire = document.querySelector('#zkPencere .zk-daire');
    if(daire){ daire.classList.remove('vurus'); void daire.offsetWidth; daire.classList.add('vurus'); }
  }
  // Esmâ-i Hüsnâ'dan bir isimle aç: aynı isimse kalınan sayıdan sürer
  function esmaAc(ad, ar, hedef){
    yukle();
    if(!(d.id==='esma' && d.esma && d.esma.ad===ad)){ d.id = 'esma'; d.adim = 0; d.sayi = 0; }
    d.esma = {ad, ar, hedef}; ZIKIRLER.find(z=>z.id==='esma').adimlar = [d.esma];
    kaydet(); ac();
  }
  function ac(){
    yukle();
    kapat();
    const o = document.createElement('div');
    o.id = 'zkPencere'; o.className = 'zk-arka';
    o.innerHTML = `<div class="zk-pencere" role="dialog" aria-modal="true" aria-labelledby="zkBaslik">
      <div class="zk-bas"><h3 id="zkBaslik">Zikirmatik</h3><button type="button" class="modal-close" data-zk="kapat" aria-label="Kapat">✕</button></div>
      <div class="zk-secimler" role="group" aria-label="Zikir seçimi">${ZIKIRLER.filter(z=> z.id!=='esma' || d.esma).map(z=>`<button type="button" class="zk-cip" data-zk-sec="${z.id}">${z.ad}</button>`).join('')}</div>
      <div class="zk-zikir"><div class="zk-ar" dir="rtl"></div><div class="zk-ad"></div></div>
      <div role="button" tabindex="0" class="zk-daire" aria-label="Zikri say (boşluk tuşu da sayar)">${HAPTIK_KATMAN}
        <svg class="zk-halka" viewBox="0 0 200 200" aria-hidden="true">
          <circle class="zk-halka-arka" cx="100" cy="100" r="88"/>
          <circle class="zk-halka-on" cx="100" cy="100" r="88" style="stroke-dasharray:${CEVRE};stroke-dashoffset:${CEVRE}"/>
        </svg>
        <span class="zk-ic"><span class="zk-sayi">0</span><span class="zk-hedef"></span><span class="zk-dokun">dokunun</span></span>
      </div>
      <div class="zk-serbest-hedef" hidden><label for="zkHedefGir">Hedef sayı</label><input id="zkHedefGir" type="number" min="0" max="100000" inputmode="numeric" placeholder="ör. 1000"></div>
      <div class="zk-alt">
        <button type="button" class="tp-btn" data-zk="sifirla">Sıfırla</button>
        <button type="button" class="tp-btn" data-zk="titresim"></button>
      </div>
      <div class="zk-ozet" aria-live="polite"></div>
      <button type="button" class="zk-defter-ac" data-zk="defter"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 3.5h9.5A2.5 2.5 0 0 1 16 6v10.5H6.5A2.5 2.5 0 0 1 4 14V3.5Z" stroke="currentColor" stroke-width="1.5"/><path d="M4 14a2.5 2.5 0 0 1 2.5-2.5H16M7.5 7h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Zikir defterim</button>
    </div>`;
    document.body.appendChild(o);
    o.addEventListener('click', e=>{
      if(e.target===o){ kapat(); return; }
      const sec = e.target.closest('[data-zk-sec]');
      if(sec){ if(sec.dataset.zkSec!==d.id){ d.id = sec.dataset.zkSec; d.adim = 0; d.sayi = 0; kaydet(); ciz(); } return; }
      const b = e.target.closest('[data-zk]');
      if(b){
        if(b.dataset.zk==='kapat') kapat();
        else if(b.dataset.zk==='sifirla'){ d.adim = 0; d.sayi = 0; kaydet(); ciz(); }
        else if(b.dataset.zk==='titresim'){ d.titresim = !d.titresim; kaydet(); ciz(); if(d.titresim) titresimVer(40); }
        else if(b.dataset.zk==='defter') defterAc();
        else if(b.dataset.zk==='defter-kapat') defterKapat();
        return;
      }
      if(haptikTiklamasiMi(e)) return;   // dokunsal anahtarın yapay tıklaması sayılmaz
      if(e.target.closest('.zk-daire')) say();
    });
    o.querySelector('#zkHedefGir').oninput = (e)=>{ d.serbestHedef = Math.max(0, Math.min(100000, parseInt(e.target.value,10)||0)); kaydet(); ciz(); };
    o.addEventListener('keydown', e=>{
      if(e.key==='Escape'){ if(o.querySelector('.zk-pencere.defter-acik')) defterKapat(); else kapat(); return; }
      if(o.querySelector('.zk-pencere.defter-acik')) return;
      if((e.key===' ' || e.key==='Enter') && !e.target.matches('input, .zk-cip, [data-zk]')){ e.preventDefault(); say(); }
    });
    document.body.classList.add('zk-acik');
    ciz();
    o.querySelector('.zk-daire').focus();
  }
  const GUN_KISA = ['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];
  function defterHtml(){
    const df = defterYukle(), g = bugunAnahtari();
    const gunler = sonGunler(7), anahtarlar = gunler.map(tarihAnahtari);
    const bugunTop = gunToplami(g);
    const haftaTop = anahtarlar.reduce((a,k)=> a + gunToplami(k), 0);
    const seri = zikirSerisi();
    const kartlar = ZIKIRLER.filter(z=> (df.toplam[z.id]||0) > 0).sort((a,b)=> (df.toplam[b.id]||0) - (df.toplam[a.id]||0));
    const satir = (z)=>{
      const hafta = anahtarlar.map(k=> gunSayisi(z.id, k));
      const enCok = Math.max(1, ...hafta);
      const bugun = gunSayisi(z.id, g), turBugun = (df.tur[g]||{})[z.id] || 0, turTop = df.turToplam[z.id] || 0;
      const turlu = z.adimlar.length>1 || z.id!=='serbest';
      return `<div class="zk-defter-kart${z.id===d.id?' secili':''}">
        <div class="zk-defter-ust"><span class="zk-defter-ad">${escapeHtml(z.ad)}</span><span class="zk-defter-toplam">${sayiYaz(df.toplam[z.id]||0)}<small> toplam</small></span></div>
        <div class="zk-defter-govde">
          <div class="zk-defter-bugun"><b>${sayiYaz(bugun)}</b><span>bugün</span>${turlu && turBugun ? `<em>${sayiYaz(turBugun)} tur tamamlandı</em>` : ''}</div>
          <div class="zk-cubuklar" role="img" aria-label="Son 7 gün: ${hafta.map((n,i)=> GUN_KISA[gunler[i].getDay()]+' '+n).join(', ')}">
            ${hafta.map((n,i)=>`<span class="zk-cubuk${i===6?' bugun':''}" title="${GUN_KISA[gunler[i].getDay()]} · ${sayiYaz(n)}"><i style="height:${n ? Math.max(8, Math.round(n/enCok*100)) : 0}%"></i><small>${i===6 ? 'Bugün' : GUN_KISA[gunler[i].getDay()]}</small></span>`).join('')}
          </div>
        </div>
        ${turlu && turTop ? `<div class="zk-defter-alt">Bugüne kadar ${sayiYaz(turTop)} tur tamamlandı</div>` : ''}
      </div>`;
    };
    return `<div class="zk-defter">
      <div class="zk-bas"><button type="button" class="zk-geri" data-zk="defter-kapat" aria-label="Zikirmatik'e dön">‹</button><h3 id="zkBaslik">Zikir defterim</h3><button type="button" class="modal-close" data-zk="kapat" aria-label="Kapat">✕</button></div>
      <div class="zk-defter-ozet">
        <div><b>${sayiYaz(bugunTop)}</b><span>bugün</span></div>
        <div><b>${sayiYaz(haftaTop)}</b><span>son 7 gün</span></div>
        <div class="${seri>=3?'ates':''}"><b>${sayiYaz(seri)}</b><span>${seri===1?'gün':'gün'} aralıksız</span></div>
      </div>
      ${kartlar.length ? kartlar.map(satir).join('') : `<div class="zk-defter-bos">Henüz kayıt yok. Zikirmatik'te çektiğiniz her zikir, türüne göre burada gün gün tutulur.</div>`}
      ${df.onceki ? `<div class="zk-defter-alt zk-defter-onceki">Zikir türleri ayrı tutulmadan önceki kayıtlar: ${sayiYaz(df.onceki)}</div>` : ''}
      <p class="zk-defter-not">Defteriniz yalnızca bu cihazda tutulur, kimseyle paylaşılmaz.</p>
    </div>`;
  }
  function defterAc(){
    const o = document.getElementById('zkPencere'); if(!o) return;
    const p = o.querySelector('.zk-pencere');
    p.classList.add('defter-acik');
    let k = p.querySelector('.zk-defter-kutu');
    if(!k){ k = document.createElement('div'); k.className = 'zk-defter-kutu'; p.appendChild(k); }
    k.innerHTML = defterHtml();
    p.scrollTop = 0;
    const geri = k.querySelector('.zk-geri'); if(geri) geri.focus();
  }
  function defterKapat(){
    const o = document.getElementById('zkPencere'); if(!o) return;
    const p = o.querySelector('.zk-pencere');
    p.classList.remove('defter-acik');
    const k = p.querySelector('.zk-defter-kutu'); if(k) k.remove();
    ciz(); const dr = o.querySelector('.zk-daire'); if(dr) dr.focus();
  }
  function kapat(){ const o = document.getElementById('zkPencere'); if(o) o.remove(); document.body.classList.remove('zk-acik'); }
  return { ac, esmaAc, kapat };
})();
