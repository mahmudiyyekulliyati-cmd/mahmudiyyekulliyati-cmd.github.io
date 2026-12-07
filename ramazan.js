/* ================= RAMAZÂN-I ŞERÎF =================
   - İmsakiye: seçili yer için Ramazan'ın bütün günlerinin vakitleri (yazdırılabilir)
   - İftar / sahur geri sayımı (sayfada ve ana sayfa kartında)
   - Fitre, fidye ve zekât hesaplayıcı: hesap cihazda yapılır, hiçbir bilgi gönderilmez.
   Ramazan'ın başı ve bayram tarihleri data/mubarek-gunler.js'ten (MUBAREK_TAKVIM) alınır. */
const Ramazan = (()=>{
  const NISAP_GRAM = 80.18; // Diyanet: altın nisabı
  const e = (s)=> escapeHtml(String(s));
  const sayi = (n, k=2)=> Number(n||0).toLocaleString('tr-TR', {maximumFractionDigits:k});
  const tlYaz = (n)=> Number(n||0).toLocaleString('tr-TR', {minimumFractionDigits:2, maximumFractionDigits:2}) + ' TL';
  const gunBas = (d)=>{ const x = new Date(d); x.setHours(0,0,0,0); return x; };
  const tarihCoz = (s)=>{ const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
  const GUN = 86400000;

  // Bütün Ramazan dönemleri: [{bas: ilk oruç günü, son: arefe (son oruç günü), gunSayisi}]
  function donemler(){
    if(typeof MUBAREK_TAKVIM === 'undefined') return [];
    const t = MUBAREK_TAKVIM.tarihler;
    return t.filter(x=> x.gun==='ramazan').map(x=>{
      const bas = tarihCoz(x.tarih);
      const bay = t.find(y=> y.gun==='ramazanBayrami' && tarihCoz(y.tarih) > bas);
      const son = bay ? new Date(tarihCoz(bay.tarih).getTime() - GUN) : new Date(bas.getTime() + 29*GUN);
      return {bas, son, gunSayisi: Math.round((gunBas(son) - gunBas(bas))/GUN) + 1};
    });
  }
  // Şu anki ya da sıradaki Ramazan
  function aktifDonem(){ const b = gunBas(new Date()); return donemler().find(d=> gunBas(d.son) >= b) || null; }
  // Verilen tarih Ramazan'ın kaçıncı günü (değilse 0)
  function kacinciGun(tarih){
    const g = gunBas(tarih);
    for(const d of donemler()){ if(g >= gunBas(d.bas) && g <= gunBas(d.son)) return Math.round((g - gunBas(d.bas))/GUN) + 1; }
    return 0;
  }
  const koordinat = ()=> AKTIF_KOORDINAT || ISTANBUL_KOORDINAT;
  const yerAdi = ()=> AKTIF_SEHIR || (KONUM_ISTANBUL_YEDEK ? 'İstanbul' : 'Konumunuz');
  function vakitMs(t, saat){
    if(!saat || saat.indexOf(':') < 0) return null;
    const [hh, mm] = saat.split(':').map(Number), tz = aktifTz();
    return tz!=null ? Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), hh - tz, mm) : new Date(t.getFullYear(), t.getMonth(), t.getDate(), hh, mm).getTime();
  }
  const vakitler = (t)=>{ const k = koordinat(); return vakitHesapla(k.lat, k.lon, t, aktifTz()); };

  // Sıradaki olay: sahur (imsak) ya da iftar (akşam). Ramazan dışında null.
  function siradaki(){
    const simdi = Date.now(), bugun = gunBas(new Date()), yarin = new Date(bugun.getTime() + GUN);
    const adaylar = [];
    if(kacinciGun(bugun)){ const v = vakitler(bugun); adaylar.push({tur:'sahur', zaman: vakitMs(bugun, v.imsak), saat: v.imsak}, {tur:'iftar', zaman: vakitMs(bugun, v.aksam), saat: v.aksam}); }
    if(kacinciGun(yarin)){ const v = vakitler(yarin); adaylar.push({tur:'sahur', zaman: vakitMs(yarin, v.imsak), saat: v.imsak, yarin:true}); }
    return adaylar.find(a=> a.zaman && a.zaman > simdi) || null;
  }
  function kalanYaz(ms){
    const s = Math.max(0, Math.floor(ms/1000)), sa = Math.floor(s/3600), dk = Math.floor(s%3600/60), sn = s%60;
    return (sa ? sa + ' sa ' : '') + (sa || dk ? dk + ' dk ' : '') + sn + ' sn';
  }
  function sayacMetni(){
    const s = siradaki();
    if(s) return {ust: s.tur==='iftar' ? 'İftara kalan' : 'Sahurun bitmesine (imsak) kalan', kalan: kalanYaz(s.zaman - Date.now()), alt: `${s.tur==='iftar' ? 'Akşam ezanı' : (s.yarin ? 'Yarın imsak' : 'İmsak')} ${s.saat} · ${yerAdi()}`};
    const d = aktifDonem();
    if(!d) return null;
    const gun = Math.round((gunBas(d.bas) - gunBas(new Date()))/GUN);
    if(gun > 0) return {ust: 'Ramazân-ı Şerîf\'e', kalan: gun === 1 ? 'yarın başlıyor' : gun + ' gün kaldı', alt: `İlk oruç ${d.bas.getDate()} ${MILADI_AYLAR[d.bas.getMonth()]} ${d.bas.getFullYear()}`};
    return {ust: 'Ramazân-ı Şerîf', kalan: 'Bugünkü oruç tamamlandı', alt: 'Bayramınız mübarek olsun'};
  }

  /* ---------- ana sayfa kartı (Ramazan'da ve Ramazan'a 20 gün kala) ---------- */
  function kartHtml(){
    const d = aktifDonem(); if(!d) return '';
    const kalanGun = Math.round((gunBas(d.bas) - gunBas(new Date()))/GUN);
    if(kalanGun > 20) return '';
    const n = kacinciGun(new Date());
    return `<div class="ana-kart rm-ana-kart" data-git="ramazan"><div class="ana-kart-baslik">${n ? `Ramazân-ı Şerîf · ${n}. gün` : 'Ramazân-ı Şerîf'}</div>
      <div class="ana-kart-isim" data-rm-sayac>${sayacHtml(true)}</div><div class="rm-kart-alt">İmsakiye, fitre ve zekât ›</div></div>`;
  }
  function sayacHtml(kisa){
    const m = sayacMetni(); if(!m) return '';
    return kisa ? `${e(m.ust)}: <b>${e(m.kalan)}</b><small>${e(m.alt)}</small>` : `<div class="rm-sayac-ust">${e(m.ust)}</div><div class="rm-sayac-kalan">${e(m.kalan)}</div><div class="rm-sayac-alt">${e(m.alt)}</div>`;
  }
  setInterval(()=>{
    if(document.visibilityState !== 'visible') return;
    document.querySelectorAll('[data-rm-sayac]').forEach(n=> n.innerHTML = sayacHtml(n.dataset.rmSayac !== 'tam'));
  }, 1000);

  /* ---------- sayfa ---------- */
  const sekmeler = (aktif)=> `<div class="evrad-sekmeler tk-sekmeler" role="tablist" aria-label="Ramazan">
    <button type="button" role="tab" class="evrad-sekme${aktif==='imsakiye'?' aktif':''}" aria-selected="${aktif==='imsakiye'}" data-rm-git="ramazan">İmsakiye</button>
    <button type="button" role="tab" class="evrad-sekme${aktif==='zekat'?' aktif':''}" aria-selected="${aktif==='zekat'}" data-rm-git="ramazan/zekat">Fitre ve Zekât</button></div>`;
  function konumSecimi(){
    const s = [`<option value="__gps"${AKTIF_SEHIR?'':' selected'}>📍 Konumumu kullan</option>`, `<optgroup label="Türkiye">`]
      .concat(ILLER.map(il=>il[0]).sort((a,b)=>a.localeCompare(b,'tr')).map(ad=>`<option value="${ad}"${AKTIF_SEHIR===ad?' selected':''}>${ad}</option>`), [`</optgroup><optgroup label="Orta Asya">`],
        DIS_SEHIRLER.map(x=>`<option value="${x[0]}"${AKTIF_SEHIR===x[0]?' selected':''}>${x[0]} (${x[4]})</option>`), [`</optgroup>`]).join('');
    return `<div class="vakit-konum rm-konum"><label for="rmKonum">Vakitler:</label><select id="rmKonum">${s}</select></div>`;
  }
  function render(alt){
    const zekat = alt === 'zekat';
    setRoute(zekat ? 'ramazan/zekat' : 'ramazan');
    const c = document.getElementById('content');
    c.innerHTML = `
      <div class="crumb"><b>Ana Sayfa</b><span class="sep">›</span>Ramazân-ı Şerîf</div>
      ${sekmeler(zekat ? 'zekat' : 'imsakiye')}
      ${zekat ? zekatHtml() : imsakiyeHtml()}
      ${footerHtml()}`;
    c.querySelectorAll('[data-rm-git]').forEach(b=> b.onclick = ()=> yolaGit(b.dataset.rmGit));
    if(zekat) zekatBagla(c);
    else {
      const sec = c.querySelector('#rmKonum');
      if(sec) sec.onchange = ()=>{ hafizaYaz('em_sehir', sec.value==='__gps' ? null : sec.value); konumBelirleVeBaslat(()=>{ calStripRender(); render(); VakitBildirim.yenile(true); }); };
      const y = c.querySelector('[data-rm-yazdir]'); if(y) y.onclick = ()=> window.print();
      c.querySelectorAll('[data-rm-indir]').forEach(b=> b.onclick = ()=> Indir.imsakiye(b.dataset.rmIndir, b));
      const tum = c.querySelector('[data-rm-tum]'); if(tum) tum.onclick = ()=>{ const k = c.querySelector('.rm-tablo-kap'); k.classList.toggle('rm-tam'); tum.textContent = k.classList.contains('rm-tam') ? 'İmsak ve iftar' : 'Bütün vakitler'; };
      const bugun = c.querySelector('.rm-bugun'); if(bugun) setTimeout(()=> bugun.scrollIntoView({block:'nearest'}), 50);
    }
    window.scrollTo({top:0});
  }
  function imsakiyeHtml(){
    const d = aktifDonem();
    if(!d) return `<div class="tk-kutu tk-bos"><p>Ramazan tarihleri henüz eklenmedi.</p></div>`;
    const bugun = gunBas(new Date()).getTime();
    const satirlar = [];
    for(let i=0; i<d.gunSayisi; i++){
      const t = new Date(d.bas.getFullYear(), d.bas.getMonth(), d.bas.getDate() + i);
      const v = vakitler(t), kadir = typeof MUBAREK_TAKVIM!=='undefined' && MUBAREK_TAKVIM.tarihler.some(x=> x.gun==='kadir' && tarihCoz(x.tarih).getTime() === t.getTime());
      satirlar.push(`<tr class="${t.getTime()===bugun ? 'rm-bugun' : ''}${t.getTime() < bugun ? ' rm-gecti' : ''}">
        <td class="rm-gun">${i+1}</td><td class="rm-tarih">${t.getDate()} ${MILADI_AYLAR[t.getMonth()].slice(0,3)} <small>${GUN_ISIMLERI[t.getDay()].slice(0,3)}</small>${kadir ? '<span class="rm-kadir" title="Bu günün akşamı Kadir Gecesi">Kadir</span>' : ''}</td>
        <td class="rm-imsak">${v.imsak}</td><td>${v.gunes}</td><td>${v.ogle}</td><td>${v.ikindi}</td><td class="rm-iftar">${v.aksam}</td><td>${v.yatsi}</td></tr>`);
    }
    const n = kacinciGun(new Date());
    return `
      <div class="tk-giris"><h2>Ramazân-ı Şerîf ${d.bas.getFullYear()}</h2><p>${n ? `Ramazan'ın <b>${n}.</b> günü.` : `İlk oruç ${d.bas.getDate()} ${MILADI_AYLAR[d.bas.getMonth()]}, son oruç (arefe) ${d.son.getDate()} ${MILADI_AYLAR[d.son.getMonth()]}.`} ${d.gunSayisi} gün.</p></div>
      <div class="tk-kutu rm-sayac" data-rm-sayac="tam">${sayacHtml(false)}</div>
      <div class="rm-arac">${konumSecimi()}<button type="button" class="tp-link rm-tum-btn" data-rm-tum>Bütün vakitler</button>${window.UYGULAMA_ICI ? '<button type="button" class="tp-link" data-rm-yazdir>🖨 Yazdır</button>' : '<span class="rm-indir"><span>İmsakiyeyi indir:</span><button type="button" class="tp-btn tp-btn-ana" data-rm-indir="pdf">PDF</button><button type="button" class="tp-btn" data-rm-indir="png">Resim</button></span>'}</div>
      <div class="rm-tablo-kap"><table class="rm-tablo">
        <thead><tr><th>Gün</th><th>Tarih</th><th>İmsak</th><th>Güneş</th><th>Öğle</th><th>İkindi</th><th>Akşam<small>iftar</small></th><th>Yatsı</th></tr></thead>
        <tbody>${satirlar.join('')}</tbody></table></div>
      <p class="tk-gizli">Vakitler <b>${e(yerAdi())}</b> için Diyanet vakitlerine göre hesaplanmıştır.</p>
      <div class="tk-alt"><a class="tp-link" href="/mubarek-gunler/ramazan">Ramazan'da okunacak duâ ve ameller ›</a><a class="tp-link" href="/mubarek-gunler/kadir">Kadir Gecesi ›</a></div>
      <p class="tk-gizli">İftar ve sahur bildirimi için ana sayfadaki <b>🔔 vakit bildirimleri</b> ayarından «Ramazan'da sahur ve iftar hatırlat» seçeneğini açın.</p>`;
  }

  // İndirilecek süslü imsakiye için veri (indir.js çizer)
  function imsakiyeVerisi(){
    const d = aktifDonem(); if(!d) return null;
    const takvim = typeof MUBAREK_TAKVIM!=='undefined' ? MUBAREK_TAKVIM.tarihler : [];
    const satirlar = [];
    for(let i=0; i<d.gunSayisi; i++){
      const t = new Date(d.bas.getFullYear(), d.bas.getMonth(), d.bas.getDate() + i);
      satirlar.push({ no:i+1, tarih:t, v:vakitler(t), kadir: takvim.some(x=> x.gun==='kadir' && tarihCoz(x.tarih).getTime() === t.getTime()) });
    }
    const orta = new Date(d.bas.getTime() + 10*GUN);
    const h = hicriFromJD(gregorianToJD(orta.getFullYear(), orta.getMonth()+1, orta.getDate()));
    const bay = takvim.find(y=> y.gun==='ramazanBayrami' && tarihCoz(y.tarih) > d.bas);
    const kadir = satirlar.find(x=> x.kadir);
    return { yil:d.bas.getFullYear(), hicriYil:h.y, yer:yerAdi(), satirlar, bayram: bay ? tarihCoz(bay.tarih) : null, kadir: kadir ? kadir.tarih : null };
  }

  /* ---------- fitre, fidye, zekât ---------- */
  const ayarOku = ()=> Object.assign({fitre:'', kisi:1, fidyeGun:0, altin:'', nakit:'', doviz:'', altinGr:'', gumus:'', ticari:'', alacak:'', borc:''}, jsonOku('em_zekat', {}));
  const sayiOku = (v)=> Math.max(0, parseFloat(String(v||'').replace(/\./g,'').replace(',', '.')) || 0);
  function alan(id, etiket, deger, ek, ipucu){
    return `<div class="form-field rm-alan"><label for="${id}">${etiket}</label><div class="rm-girdi"><input id="${id}" inputmode="decimal" autocomplete="off" value="${e(deger)}" placeholder="0">${ek ? `<span>${ek}</span>` : ''}</div>${ipucu ? `<small>${ipucu}</small>` : ''}</div>`;
  }
  function zekatHtml(){
    const a = ayarOku();
    return `
      <div class="tk-giris"><h2>Fitre ve Zekât</h2><p>Hesaplama bu cihazda yapılır; yazdığınız rakamlar hiçbir yere gönderilmez.</p></div>
      <div class="tk-kutu rm-hesap">
        <h3>Fitre (sadaka-i fıtır) ve fidye</h3>
        <p class="tk-aciklama">Fitre, Ramazan Bayramı'na ulaşan ve nisap miktarı mala sahip olan Müslümanın kendisi ve velâyeti altındakiler için verilir. Her yıl Diyanet İşleri Başkanlığı'nın açıkladığı <b>en az</b> miktarı yazın; imkânı olan hurma, kuru üzüm ya da buğday üzerinden daha fazlasını verebilir.</p>
        <div class="rm-izgara">
          ${alan('rmFitre', 'Kişi başı fitre', a.fitre, 'TL')}
          ${alan('rmKisi', 'Kişi sayısı', a.kisi, 'kişi', 'Kendiniz ve bakmakla yükümlü olduğunuz çocuklar')}
          ${alan('rmFidye', 'Fidye (gün)', a.fidyeGun || '', 'gün', 'Yaşlılık ya da iyileşmesi umulmayan hastalık sebebiyle tutulamayan oruç günü')}
        </div>
        <div class="rm-sonuc" id="rmFitreSonuc"></div>
      </div>
      <div class="tk-kutu rm-hesap">
        <h3>Zekât</h3>
        <p class="tk-aciklama">Temel ihtiyaçları ve borçları dışında, nisap miktarı (${sayi(NISAP_GRAM)} gram altın) ya da daha fazla mala sahip olan ve bu mal üzerinden bir kamerî yıl geçen kişi, malının kırkta birini (%2,5) zekât olarak verir.</p>
        <div class="rm-izgara">
          ${alan('rmAltin', 'Gram altın fiyatı', a.altin, 'TL', 'Nisap hesabı için bugünkü 24 ayar gram altın fiyatı')}
          ${alan('rmNakit', 'Nakit ve banka', a.nakit, 'TL')}
          ${alan('rmDoviz', 'Döviz (TL karşılığı)', a.doviz, 'TL')}
          ${alan('rmAltinGr', 'Elinizdeki altın', a.altinGr, 'gram', 'Ziynet dâhil, 24 ayar karşılığı')}
          ${alan('rmGumus', 'Gümüş (TL karşılığı)', a.gumus, 'TL')}
          ${alan('rmTicari', 'Ticaret malları', a.ticari, 'TL', 'Satış için tutulan mallar, bugünkü değeriyle')}
          ${alan('rmAlacak', 'Tahsili umulan alacaklar', a.alacak, 'TL')}
          ${alan('rmBorc', 'Borçlar', a.borc, 'TL', 'Ödemesi gelmiş ya da bir yıl içinde ödenecek borçlar')}
        </div>
        <div class="rm-sonuc" id="rmZekatSonuc"></div>
      </div>
      <p class="tk-gizli"><i>Bu hesap genel bir rehberdir; özel durumlar (ortak mal, kira geliri, tarım ürünleri, hayvanlar) için bir hocaya danışınız.</i></p>
      <div class="tk-alt"><button type="button" class="tp-link" data-rm-temizle>Rakamları temizle</button></div>`;
  }
  function zekatBagla(c){
    const id = {fitre:'rmFitre', kisi:'rmKisi', fidyeGun:'rmFidye', altin:'rmAltin', nakit:'rmNakit', doviz:'rmDoviz', altinGr:'rmAltinGr', gumus:'rmGumus', ticari:'rmTicari', alacak:'rmAlacak', borc:'rmBorc'};
    const hesapla = ()=>{
      const a = {}; Object.entries(id).forEach(([k, i])=> a[k] = c.querySelector('#'+i).value);
      jsonYaz('em_zekat', a);
      const n = {}; Object.keys(a).forEach(k=> n[k] = sayiOku(a[k]));
      // Fitre
      const kisi = Math.max(1, Math.round(n.kisi) || 1);
      const fs = c.querySelector('#rmFitreSonuc');
      fs.innerHTML = n.fitre ? `<div><span>Fitre</span><b>${tlYaz(n.fitre * kisi)}</b><small>${kisi} kişi × ${tlYaz(n.fitre)}</small></div>${n.fidyeGun ? `<div><span>Fidye</span><b>${tlYaz(n.fitre * n.fidyeGun)}</b><small>${sayi(n.fidyeGun,0)} gün × ${tlYaz(n.fitre)}</small></div>` : ''}`
        : `<div class="rm-bekle">Kişi başı fitre miktarını yazınca toplam burada görünür.</div>`;
      // Zekât
      const zs = c.querySelector('#rmZekatSonuc');
      const varlik = n.nakit + n.doviz + n.altinGr * n.altin + n.gumus + n.ticari + n.alacak;
      const net = varlik - n.borc;
      if(!n.altin){ zs.innerHTML = `<div class="rm-bekle">Nisabı hesaplamak için gram altın fiyatını yazın.</div>`; return; }
      const nisap = NISAP_GRAM * n.altin;
      if(!varlik){ zs.innerHTML = `<div class="rm-bekle">Nisap: <b>${tlYaz(nisap)}</b> (${sayi(NISAP_GRAM)} g altın). Mallarınızı yazınca sonuç görünür.</div>`; return; }
      zs.innerHTML = net >= nisap
        ? `<div><span>Zekâta tâbi mal</span><b>${tlYaz(net)}</b><small>Nisap ${tlYaz(nisap)}</small></div><div class="rm-ana"><span>Verilecek zekât (1/40)</span><b>${tlYaz(net/40)}</b><small>Üzerinden bir kamerî yıl geçmişse</small></div>`
        : `<div><span>Zekâta tâbi mal</span><b>${tlYaz(Math.max(0, net))}</b><small>Nisap ${tlYaz(nisap)}</small></div><div class="rm-ana"><span>Sonuç</span><b>Zekât düşmüyor</b><small>Net malınız nisabın altında</small></div>`;
    };
    Object.values(id).forEach(i=> c.querySelector('#'+i).addEventListener('input', hesapla));
    c.querySelector('[data-rm-temizle]').onclick = ()=>{ if(confirm('Yazdığınız bütün rakamlar silinsin mi?')){ jsonYaz('em_zekat', {}); render('zekat'); } };
    hesapla();
  }

  const css = document.createElement('style');
  css.textContent = `
.rm-ana-kart .ana-kart-isim b{ color:var(--crimson-dark); font-variant-numeric:lining-nums tabular-nums; }
.rm-ana-kart .ana-kart-isim small{ display:block; font-size:12px; color:var(--ink-soft); font-weight:400; margin-top:2px; }
.rm-kart-alt{ font-size:12.5px; color:var(--gold-text); margin-top:6px; font-weight:600; }
.rm-sayac{ text-align:center; }
.rm-sayac-ust{ font-size:13px; color:var(--ink-soft); }
.rm-sayac-kalan{ font-family:'Salavat','Inter',sans-serif; font-size:2rem; font-weight:700; color:var(--crimson-dark); font-variant-numeric:lining-nums tabular-nums; margin:4px 0; }
.rm-sayac-alt{ font-size:13px; color:var(--ink-soft); }
.rm-arac{ max-width:720px; margin:0 auto 10px; display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:8px 18px; }
.rm-konum{ margin:0; }
.rm-tablo-kap{ max-width:720px; margin:0 auto; overflow-x:auto; border:1px solid var(--line); border-radius:14px; background:var(--paper-card); }
.rm-tablo{ width:100%; border-collapse:collapse; font-family:'Salavat','Inter',sans-serif; font-size:13.5px; font-variant-numeric:lining-nums tabular-nums; text-align:center; }
.rm-tablo th{ position:sticky; top:0; background:var(--crimson-wash); color:var(--crimson-dark); font-weight:700; padding:9px 6px; font-size:12.5px; }
.rm-tablo th small{ display:block; font-weight:400; font-size:10.5px; }
.rm-tablo td{ padding:8px 6px; border-top:1px solid var(--line); white-space:nowrap; color:var(--ink); }
.rm-tablo td small{ color:var(--ink-soft); font-size:11px; }
.rm-tablo .rm-imsak, .rm-tablo .rm-iftar{ font-weight:700; color:var(--crimson-dark); }
.rm-tablo .rm-gun{ color:var(--ink-soft); }
.rm-tablo tr.rm-bugun td{ background:var(--crimson-wash); }
.rm-tablo tr.rm-bugun .rm-gun{ font-weight:700; color:var(--crimson-dark); }
.rm-tablo tr.rm-gecti td{ opacity:.55; }
.rm-kadir{ display:inline-block; margin-left:6px; font-size:10.5px; font-weight:700; color:var(--on-accent); background:var(--gold-text); border-radius:100px; padding:1px 7px; vertical-align:middle; }
.rm-hesap h3{ font-family:'Salavat','Cormorant Garamond',serif; color:var(--crimson-dark); font-size:1.3rem; margin:0 0 6px; }
.rm-izgara{ display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px 14px; margin-top:8px; }
.rm-alan{ margin:0; }
.rm-alan small{ display:block; font-size:11.5px; color:var(--ink-soft); margin-top:3px; line-height:1.35; }
.rm-girdi{ display:flex; align-items:center; border:1px solid var(--line); border-radius:10px; background:var(--paper); overflow:hidden; }
.rm-girdi input{ flex:1; min-width:0; border:none; background:none; padding:10px 12px; color:var(--ink); font:inherit; font-variant-numeric:lining-nums; outline:none; }
.rm-girdi:focus-within{ border-color:var(--crimson); }
.rm-girdi span{ padding:0 12px; color:var(--ink-soft); font-size:13px; }
.rm-sonuc{ display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px; margin-top:14px; }
.rm-sonuc > div{ background:var(--info-bg); border:1px solid var(--gold-soft); border-radius:12px; padding:10px 14px; text-align:center; }
.rm-sonuc span{ display:block; font-size:12.5px; color:var(--ink-soft); }
.rm-sonuc b{ display:block; font-family:'Salavat','Inter',sans-serif; font-size:1.35rem; color:var(--crimson-dark); font-variant-numeric:lining-nums; margin:2px 0; }
.rm-sonuc small{ font-size:11.5px; color:var(--ink-soft); }
.rm-sonuc .rm-ana{ border-color:var(--crimson); }
.rm-sonuc .rm-bekle{ grid-column:1 / -1; font-size:13px; color:var(--ink-soft); background:none; border-style:dashed; }
.rm-tum-btn{ display:none; }
.rm-indir{ display:inline-flex; align-items:center; gap:8px; font-size:13.5px; color:var(--ink-soft); }
.rm-indir .tp-btn{ padding:6px 14px; }
@media (max-width:560px){
  .rm-tum-btn{ display:inline; }
  .rm-tablo-kap:not(.rm-tam) .rm-tablo th:nth-child(4), .rm-tablo-kap:not(.rm-tam) .rm-tablo td:nth-child(4),
  .rm-tablo-kap:not(.rm-tam) .rm-tablo th:nth-child(5), .rm-tablo-kap:not(.rm-tam) .rm-tablo td:nth-child(5),
  .rm-tablo-kap:not(.rm-tam) .rm-tablo th:nth-child(6), .rm-tablo-kap:not(.rm-tam) .rm-tablo td:nth-child(6){ display:none; }
  .rm-tablo{ font-size:13px; } .rm-tablo td, .rm-tablo th{ padding:8px 4px; }
}
@media print{
  .rm-tablo th, .rm-tablo td{ display:table-cell !important; }
  header, nav, .topnav, .crumb, .tk-sekmeler, .rm-arac, .rm-sayac, .tk-alt, footer, .site-footer, #calStrip{ display:none !important; }
  .rm-tablo-kap{ border:none; max-width:none; overflow:visible; }
  .rm-tablo{ font-size:11pt; } .rm-tablo tr.rm-gecti td{ opacity:1; } .rm-tablo th{ position:static; }
}`;
  document.head.appendChild(css);

  return { render, kartHtml, kacinciGun, donemler, imsakiyeVerisi };
})();
