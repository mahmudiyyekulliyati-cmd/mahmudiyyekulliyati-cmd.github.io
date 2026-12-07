/* ================= İNDİRME: KİTAP / VİRD PDF'LERİ ve SÜSLÜ İMSAKİYE =================
   - /indir sayfası: külliyâtın tamamı ve dört bölüm PDF kitap olarak; her vird ayrı PDF olarak.
     PDF'ler önceden üretilir (cloudflare/pdf-olustur.py → indir/kitap/*.pdf, indir/vird/*.pdf, data/indir-liste.js).
   - Vird sayfasında başlığın yanında «PDF indir» düğmesi.
   - Ramazan imsakiyesi: seçili il için cihazda süslü bir sayfa çizilir; PDF ya da resim (PNG) olarak indirilir.
   - Baskı görünümü (?baski=v1 | ?baski=kitap:gunluk | ?baski=kitap:hepsi): PDF üretimi içindir; Chrome bu görünümü PDF'e basar.
     Her sayfada amblem soluk bir altlık (filigran) olarak durur, altta künye ve sayfa numarası yer alır. */
const Indir = (()=>{
  const e = (s)=> escapeHtml(String(s == null ? '' : s));
  const SITE = 'Evrâd-ı Mahmûdiyye Külliyâtı';
  const ALT_YAZI = "Cübbeli Ahmet Hocaefendi'nin (Sellemehullâh) neşir ve beyânlarından derlenen fazîletli ameller";
  const KITAPLAR = [
    {k:'hepsi', ad:'Külliyâtın Tamamı', aciklama:'Günlük, haftalık ve aylık virdler ile muhtelif duâ ve zikirler tek kitapta.'},
    {k:'gunluk', ad:'Günlük Virdler', aciklama:'Uyanıştan uykuya, vakit vakit okunacak virdler.'},
    {k:'haftalik', ad:'Haftalık Virdler', aciklama:'Cuma ve kabir ziyâreti virdleri.'},
    {k:'aylik', ad:'Aylık Mecmûalar', aciklama:'On iki ayın mecmûaları.'},
    {k:'muhtelif', ad:'Muhtelif Duâ ve Zikirler', aciklama:'Çeşitli hâcetler için duâ ve zikirler.'},
  ];
  const harfDuz = (s)=> String(s).replace(/[çÇ]/g, m=> m==='ç'?'c':'C').replace(/[ğĞ]/g, m=> m==='ğ'?'g':'G').replace(/[ıİ]/g, m=> m==='ı'?'i':'I')
    .replace(/[öÖ]/g, m=> m==='ö'?'o':'O').replace(/[şŞ]/g, m=> m==='ş'?'s':'S').replace(/[üÜ]/g, m=> m==='ü'?'u':'U')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const boyutYaz = (b)=> b >= 1048576 ? (b/1048576).toLocaleString('tr-TR', {maximumFractionDigits:1}) + ' MB' : Math.max(1, Math.round(b/1024)) + ' KB';
  const virdAdresi = (key)=> 'indir/vird/' + key + '.pdf';
  const kitapAdresi = (k)=> 'indir/kitap/' + k + '.pdf';
  const virdDosyaAdi = (key)=> harfDuz('Evrad-i Mahmudiyye - ' + duzMetin(VIRD_TITLES[key] || key)) + '.pdf';
  const kitapDosyaAdi = (k)=> harfDuz('Evrad-i Mahmudiyye Kulliyati - ' + (KITAPLAR.find(x=>x.k===k)||{ad:k}).ad) + '.pdf';
  const IKON_INDIR = '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3v9.5M6 8.8l4 4 4-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 13.5v2.2c0 .7.6 1.3 1.3 1.3h10.4c.7 0 1.3-.6 1.3-1.3v-2.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

  // PDF listesi (boyut, sayfa sayısı): data/indir-liste.js → INDIR_LISTE
  let listeSozu = null;
  function listeYukle(){
    if(typeof INDIR_LISTE !== 'undefined') return Promise.resolve(INDIR_LISTE);
    return listeSozu || (listeSozu = betikYukle('data/indir-liste.js').then(()=> typeof INDIR_LISTE !== 'undefined' ? INDIR_LISTE : null).catch(()=>{ listeSozu = null; return null; }));
  }
  const bilgi = (l, tur, k)=> l && l[tur] && l[tur][k];
  const bilgiMetni = (b)=> b ? `PDF · ${b.sayfa} sayfa · ${boyutYaz(b.boyut)}` : 'PDF';

  /* ---------- vird sayfasındaki düğme ---------- */
  function virdDugmeHtml(key){
    if(window.UYGULAMA_ICI) return '';
    return `<a class="ikon-btn indir-ikon" href="${virdAdresi(key)}" download="${e(virdDosyaAdi(key))}" title="PDF olarak indir" aria-label="PDF olarak indir">${IKON_INDIR}</a>`;
  }

  /* ---------- /indir sayfası ---------- */
  function render(){
    setRoute('indir');
    const c = document.getElementById('content');
    const ciz = (l)=>{
      const kitapKart = (x)=> `<a class="indir-kitap${x.k==='hepsi'?' indir-kitap-ana':''}" href="${kitapAdresi(x.k)}" download="${e(kitapDosyaAdi(x.k))}">
          <span class="indir-kitap-sirt"></span>
          <span class="indir-kitap-govde"><span class="eyebrow">${x.k==='hepsi' ? 'Kitap' : 'Cilt'}</span><b>${e(x.ad)}</b><small>${e(x.aciklama)}</small><span class="indir-kitap-bilgi">${IKON_INDIR} ${bilgiMetni(bilgi(l, 'kitap', x.k))}</span></span>
        </a>`;
      const gruplar = FIHRIST.map(g=>{
        const virdler = g.items.filter(i=> i.ready && MASTER_DATA[i.key]);
        if(!virdler.length) return '';
        return `<details class="indir-grup"><summary><b>${e(g.name)}</b><span>${virdler.length} vird</span></summary><ul>${virdler.map(i=>{
          const b = bilgi(l, 'vird', i.key);
          return `<li><span class="indir-no">${i.no}.</span><a href="${itemYolu(i)}" class="indir-ad">${e(duzMetin(VIRD_TITLES[i.key] || i.title))}</a><a class="indir-link" href="${virdAdresi(i.key)}" download="${e(virdDosyaAdi(i.key))}" aria-label="${e(duzMetin(VIRD_TITLES[i.key] || i.title))} PDF indir">${IKON_INDIR}<span>${b ? boyutYaz(b.boyut) : 'PDF'}</span></a></li>`;
        }).join('')}</ul></details>`;
      }).join('');
      c.innerHTML = `
        <div class="crumb"><b>Kitap İndir</b></div>
        <div class="tp-giris-kart indir-giris">
          <img src="assets/amblem.png" alt="" width="96" height="90" class="indir-amblem">
          <div>
            <span class="eyebrow">Ücretsiz · PDF</span>
            <h2>Evrâd-ı Mahmûdiyye'yi kitap olarak indirin</h2>
            <p>Virdleri PDF kitap olarak telefonunuza ya da bilgisayarınıza kaydedin; internet olmadan okuyun, yazdırın, kardeşlerinizle paylaşın. Kitaplarda Türkçe okunuş, vird hakkında ma'lûmât ve kaynak kodları yer alır.</p>
          </div>
        </div>
        ${window.UYGULAMA_ICI ? `<div class="tk-kutu"><p>Kitapları indirmek için siteyi tarayıcıda açın: <b>evradimahmudiyye.com/indir</b></p></div>` : `
        <h3 class="indir-baslik">Kitaplar</h3>
        <div class="indir-kitaplar">${KITAPLAR.map(kitapKart).join('')}</div>
        <h3 class="indir-baslik">Ramazân-ı Şerîf İmsâkiyesi</h3>
        <a class="indir-imsakiye" href="/ramazan"><span class="indir-imsakiye-yildiz">۞</span><span><b>Süslü imsâkiye</b><small>İlinizi seçin, imsâkiyeyi PDF ya da resim olarak indirin.</small></span><span class="indir-ok">›</span></a>
        <h3 class="indir-baslik">Virdleri tek tek indirin</h3>
        <div class="indir-gruplar">${gruplar}</div>
        <p class="tk-gizli">${l && l.tarih ? `Son güncelleme: ${e(l.tarih)}. ` : ''}Metinler sitedeki hâliyle hazırlanır; sitede yapılan düzeltmeler bir sonraki güncellemede kitaplara da yansır.</p>`}
        ${footerHtml()}`;
    };
    ciz(typeof INDIR_LISTE !== 'undefined' ? INDIR_LISTE : null);
    if(typeof INDIR_LISTE === 'undefined') listeYukle().then(l=>{ if(l && aktifYol() === 'indir') ciz(l); });
    window.scrollTo({top:0});
  }

  /* ---------- en basit PDF: her sayfası bir JPEG resim ---------- */
  function utf16Hex(s){ let h = 'FEFF'; for(const ch of String(s)){ const k = ch.codePointAt(0); if(k > 0xFFFF){ const v = k - 0x10000; h += (0xD800 + (v >> 10)).toString(16).padStart(4,'0') + (0xDC00 + (v & 0x3FF)).toString(16).padStart(4,'0'); } else h += k.toString(16).padStart(4,'0'); } return '<' + h.toUpperCase() + '>'; }
  function resimliPdf(jpeg, genislik, yukseklik, baslik){
    const PW = 595.28, PH = 841.89;   // A4 (nokta)
    const parcalar = [], konum = []; let uzunluk = 0;
    const ekle = (x)=>{ const b = typeof x === 'string' ? new TextEncoder().encode(x) : x; parcalar.push(b); uzunluk += b.length; };
    ekle('%PDF-1.4\n%âãÏÓ\n');
    const nesne = (n, govde)=>{ konum[n] = uzunluk; ekle(`${n} 0 obj\n${govde}\nendobj\n`); };
    nesne(1, '<< /Type /Catalog /Pages 2 0 R >>');
    nesne(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    nesne(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    konum[4] = uzunluk;
    ekle(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${genislik} /Height ${yukseklik} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
    ekle(jpeg); ekle('\nendstream\nendobj\n');
    const akis = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    nesne(5, `<< /Length ${akis.length} >>\nstream\n${akis}\nendstream`);
    nesne(6, `<< /Title ${utf16Hex(baslik)} /Author ${utf16Hex(SITE)} /Creator (evradimahmudiyye.com) >>`);
    const xref = uzunluk;
    ekle('xref\n0 7\n0000000000 65535 f \n' + [1,2,3,4,5,6].map(n=> String(konum[n]).padStart(10,'0') + ' 00000 n \n').join(''));
    ekle(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parcalar, {type:'application/pdf'});
  }
  function dosyaKaydet(blob, ad){
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = ad; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 8000);
  }
  const resimYukle = (src)=> new Promise((ok, ret)=>{ const r = new Image(); r.onload = ()=> ok(r); r.onerror = ret; r.src = src; });

  /* ---------- süslü imsakiye ---------- */
  const R = { kagit:'#fbf6ec', kagit2:'#f4ead8', kirmizi:'#7d1d2b', koyu:'#55111b', altin:'#b08a3c', altinAcik:'#e3cf9f', murekkep:'#2b211b', soluk:'#75655a' };
  const TR = "'EB Garamond', 'Salavat', Georgia, serif", BAS = "'Cormorant Garamond', 'EB Garamond', Georgia, serif", SAYI = "Inter, 'Segoe UI', Arial, sans-serif", AR = "'Scheherazade New', 'Amiri', serif";
  // Sekiz köşeli yıldız (iki kare): Osmanlı tezhibindeki «۞» motifi
  function yildiz(x, cx, cy, r, dolgu, cizgi, ic){
    x.beginPath();
    for(let i=0; i<16; i++){ const a = -Math.PI/2 + i*Math.PI/8, rr = i % 2 ? r*0.7654 : r; x.lineTo(cx + rr*Math.cos(a), cy + rr*Math.sin(a)); }
    x.closePath(); x.fillStyle = dolgu; x.fill();
    if(cizgi){ x.lineWidth = Math.max(1.5, r/14); x.strokeStyle = cizgi; x.stroke(); }
    if(ic){ x.beginPath(); x.arc(cx, cy, r*0.32, 0, Math.PI*2); x.fillStyle = ic; x.fill(); }
  }
  function baklava(x, cx, cy, r, renk){ x.beginPath(); x.moveTo(cx, cy-r); x.lineTo(cx+r*0.7, cy); x.lineTo(cx, cy+r); x.lineTo(cx-r*0.7, cy); x.closePath(); x.fillStyle = renk; x.fill(); }
  function ayrac(x, cx, cy, yari){
    const g = x.createLinearGradient(cx-yari, 0, cx+yari, 0);
    g.addColorStop(0, 'rgba(176,138,60,0)'); g.addColorStop(.25, R.altin); g.addColorStop(.75, R.altin); g.addColorStop(1, 'rgba(176,138,60,0)');
    x.fillStyle = g; x.fillRect(cx-yari, cy-1.5, yari*2, 3);
    [-1,1].forEach(y=>{ baklava(x, cx + y*58, cy, 9, R.altin); baklava(x, cx + y*92, cy, 6, R.kirmizi); });
    yildiz(x, cx, cy, 26, R.kirmizi, R.altin, R.altinAcik);
  }
  function cerceve(x, W, H){
    // dış kalın çizgi, altın ara çizgi, iç ince çizgi
    x.strokeStyle = R.kirmizi; x.lineWidth = 7; x.strokeRect(44, 44, W-88, H-88);
    x.strokeStyle = R.altin; x.lineWidth = 2.5; x.strokeRect(62, 62, W-124, H-124);
    x.strokeStyle = R.kirmizi; x.lineWidth = 1.5; x.strokeRect(74, 74, W-148, H-148);
    // iki çizgi arasında küçük baklava zinciri
    for(let px = 110; px < W-110; px += 30){ baklava(x, px, 53, 4.5, R.altin); baklava(x, px, H-53, 4.5, R.altin); }
    for(let py = 110; py < H-110; py += 30){ baklava(x, 53, py, 4.5, R.altin); baklava(x, W-53, py, 4.5, R.altin); }
    // köşe yıldızları
    [[68,68],[W-68,68],[68,H-68],[W-68,H-68]].forEach(([cx,cy])=>{
      x.beginPath(); x.arc(cx, cy, 40, 0, Math.PI*2); x.fillStyle = R.kagit; x.fill();
      yildiz(x, cx, cy, 36, R.kirmizi, R.altin, R.altinAcik);
    });
    // üst ve alt orta süs
    [[W/2, 44], [W/2, H-44]].forEach(([cx,cy])=>{
      x.fillStyle = R.kagit; x.fillRect(cx-70, cy-16, 140, 32);
      baklava(x, cx-46, cy, 9, R.altin); baklava(x, cx+46, cy, 9, R.altin); yildiz(x, cx, cy, 22, R.kirmizi, R.altin, R.altinAcik);
    });
  }
  function yaz(x, metin, px, py, font, renk, hiza){ x.font = font; x.fillStyle = renk; x.textAlign = hiza || 'center'; x.fillText(metin, px, py); }
  function sigdir(x, metin, font, azami){ // yazı tipi boyutunu sığacak kadar küçült
    let [_, agirlik, boy, aile] = font.match(/^(\S+(?: \S+)?) (\d+)px (.+)$/) || [];
    if(!boy) return font;
    boy = Number(boy);
    while(boy > 10){ x.font = `${agirlik} ${boy}px ${aile}`; if(x.measureText(metin).width <= azami) break; boy -= 1; }
    return `${agirlik} ${boy}px ${aile}`;
  }

  async function imsakiyeCiz(v){
    await Promise.all([`600 80px ${BAS}`, `400 30px ${TR}`, `italic 400 30px ${TR}`, `600 30px ${TR}`, `600 30px ${SAYI}`, `700 30px ${SAYI}`, `400 50px ${AR}`]
      .map(f=> document.fonts && document.fonts.load(f).catch(()=>{})));
    let amblem = null; try{ amblem = await resimYukle('assets/amblem.png'); }catch(err){}
    const W = 1654, H = 2339;   // A4, 200 dpi
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    // kâğıt
    const zemin = x.createRadialGradient(W/2, H*0.45, 200, W/2, H/2, H*0.75);
    zemin.addColorStop(0, R.kagit); zemin.addColorStop(1, R.kagit2);
    x.fillStyle = zemin; x.fillRect(0, 0, W, H);
    cerceve(x, W, H);

    // başlık
    let y = 118;
    if(amblem){ const h = 178, w = amblem.width * h / amblem.height; x.drawImage(amblem, W/2 - w/2, y, w, h); y += h + 14; }
    yaz(x, 'Ramazân-ı Şerîf İmsâkiyesi', W/2, y + 62, `600 84px ${BAS}`, R.koyu);
    y += 112;
    const ust = `Hicrî ${v.hicriYil}  ·  Milâdî ${v.yil}`;
    yaz(x, ust, W/2, y, `400 34px ${TR}`, R.soluk);
    y += 58;
    yaz(x, v.yer.toLocaleUpperCase('tr'), W/2, y, `600 46px ${TR}`, R.kirmizi);
    x.save(); x.font = `600 46px ${TR}`; x.restore();
    y += 46;
    ayrac(x, W/2, y, 430);
    y += 50;

    // tablo
    const tx = 112, tw = W - 224;
    const sut = [{ad:'Gün', w:86}, {ad:'Tarih', w:368}];
    const kalan = (tw - 86 - 368) / 6;
    ['İmsak','Güneş','Öğle','İkindi','Akşam','Yatsı'].forEach(ad=> sut.push({ad, w:kalan}));
    const basY = y, basH = 76;
    const altBosluk = 430;   // tablonun altında duâ, notlar ve künye
    const satirH = Math.min(52, Math.floor((H - altBosluk - (basY + basH)) / v.satirlar.length));
    const tabloH = basH + satirH * v.satirlar.length;

    // filigran (amblem, çok soluk)
    if(amblem){ x.save(); x.globalAlpha = 0.07; const w = 980, h = amblem.height * w / amblem.width; x.drawImage(amblem, W/2 - w/2, basY + tabloH/2 - h/2, w, h); x.restore(); }

    // başlık satırı
    x.save();
    x.beginPath(); x.roundRect(tx, basY, tw, tabloH, 18); x.clip();
    x.fillStyle = R.kirmizi; x.fillRect(tx, basY, tw, basH);
    let sx = tx;
    sut.forEach((s, i)=>{
      const orta = sx + s.w/2;
      if(s.ad === 'Akşam'){ yaz(x, 'Akşam', orta, basY + 38, `600 30px ${TR}`, '#fff'); yaz(x, 'iftar', orta, basY + 64, `italic 400 22px ${TR}`, R.altinAcik); }
      else if(s.ad === 'İmsak'){ yaz(x, 'İmsak', orta, basY + 38, `600 30px ${TR}`, '#fff'); yaz(x, 'sahur', orta, basY + 64, `italic 400 22px ${TR}`, R.altinAcik); }
      else yaz(x, s.ad, orta, basY + 48, `600 30px ${TR}`, '#fff');
      sx += s.w;
    });
    // satırlar
    v.satirlar.forEach((r, i)=>{
      const ry = basY + basH + i * satirH, my = ry + satirH/2 + 10;
      if(r.kadir){ x.fillStyle = 'rgba(227,207,159,.62)'; x.fillRect(tx, ry, tw, satirH); }
      else if(i % 2){ x.fillStyle = 'rgba(176,138,60,.075)'; x.fillRect(tx, ry, tw, satirH); }
      // imsak ve iftar sütunlarına hafif renk
      let cx = tx + sut[0].w + sut[1].w;
      x.fillStyle = 'rgba(125,29,43,.055)'; x.fillRect(cx, ry, sut[2].w, satirH);
      const iftarX = tx + sut.slice(0, 6).reduce((t, s)=> t + s.w, 0);
      x.fillRect(iftarX, ry, sut[6].w, satirH);
      // hücreler
      let px = tx;
      yaz(x, String(r.no), px + sut[0].w/2, my, `600 28px ${SAYI}`, R.soluk); px += sut[0].w;
      const t = r.tarih, gunAd = GUN_ISIMLERI[t.getDay()];
      const tarihMetni = `${t.getDate()} ${MILADI_AYLAR[t.getMonth()]} ${gunAd}`;
      if(r.kadir){
        const etiket = '۞ Kadir Gecesi';
        x.font = `600 28px ${TR}`; const tg = x.measureText(tarihMetni).width;
        x.font = `italic 600 22px ${TR}`; const eg = x.measureText(etiket).width;
        if(24 + tg + 14 + eg + 12 <= sut[1].w){   // tek satıra sığıyorsa yan yana
          yaz(x, tarihMetni, px + 24, my, `600 28px ${TR}`, R.murekkep, 'left');
          yaz(x, etiket, px + sut[1].w - 12, my - 1, `italic 600 22px ${TR}`, R.kirmizi, 'right');
        } else {
          yaz(x, tarihMetni, px + 24, my - 7, `600 25px ${TR}`, R.murekkep, 'left');
          yaz(x, etiket, px + 24, my + 13, `italic 600 18px ${TR}`, R.kirmizi, 'left');
        }
      } else yaz(x, tarihMetni, px + 24, my, `400 29px ${TR}`, R.murekkep, 'left');
      px += sut[1].w;
      ['imsak','gunes','ogle','ikindi','aksam','yatsi'].forEach((k, j)=>{
        const vurgu = k === 'imsak' || k === 'aksam';
        yaz(x, r.v[k] || '', px + sut[2+j].w/2, my, `${vurgu ? 700 : 500} ${vurgu ? 31 : 28}px ${SAYI}`, vurgu ? R.kirmizi : R.murekkep);
        px += sut[2+j].w;
      });
    });
    x.restore();
    // tablo kenarı ve sütun çizgileri
    x.strokeStyle = R.altin; x.lineWidth = 2.5; x.beginPath(); x.roundRect(tx, basY, tw, tabloH, 18); x.stroke();
    x.strokeStyle = 'rgba(176,138,60,.35)'; x.lineWidth = 1;
    let lx = tx; sut.slice(0, -1).forEach(s=>{ lx += s.w; x.beginPath(); x.moveTo(lx, basY + basH); x.lineTo(lx, basY + tabloH); x.stroke(); });
    for(let i=1; i<v.satirlar.length; i++){ const ly = basY + basH + i*satirH; x.beginPath(); x.moveTo(tx, ly); x.lineTo(tx + tw, ly); x.stroke(); }

    // iftar duâsı
    y = basY + tabloH + 52;
    yaz(x, 'İftar Duâsı', W/2, y, `600 29px ${TR}`, R.altin);
    x.save(); x.direction = 'rtl';
    yaz(x, 'اَللّٰهُمَّ لَكَ صُمْتُ وَعَلٰى رِزْقِكَ أَفْطَرْتُ', W/2, y + 64, `400 50px ${AR}`, R.koyu);
    x.restore();
    yaz(x, 'Allâhümme leke sumtü ve alâ rızkıke eftartü', W/2, y + 112, `italic 400 30px ${TR}`, R.murekkep);
    yaz(x, '«Allâh\'ım! Senin rızân için oruç tuttum ve Senin rızkınla orucumu açtım.»', W/2, y + 150, `400 25px ${TR}`, R.soluk);

    // notlar ve künye
    y += 204;
    const notlar = [];
    if(v.kadir) notlar.push(`Kadir Gecesi: ${v.kadir.getDate()} ${MILADI_AYLAR[v.kadir.getMonth()]} ${GUN_ISIMLERI[v.kadir.getDay()]} akşamı`);
    if(v.bayram) notlar.push(`Ramazan Bayramı: ${v.bayram.getDate()} ${MILADI_AYLAR[v.bayram.getMonth()]} ${GUN_ISIMLERI[v.bayram.getDay()]}`);
    if(notlar.length) yaz(x, notlar.join('   ۞   '), W/2, y, sigdir(x, notlar.join('   ۞   '), `600 27px ${TR}`, tw), R.kirmizi);
    yaz(x, `Vakitler ${v.yer} için Diyanet vakitlerine göre hesaplanmıştır.`, W/2, y + 40, `italic 400 23px ${TR}`, R.soluk);
    yaz(x, 'Evrâd-ı Mahmûdiyye Külliyâtı  ·  evradimahmudiyye.com', W/2, H - 98, `600 25px ${TR}`, R.koyu);
    return c;
  }

  async function imsakiye(tur, dugme){
    const v = typeof Ramazan !== 'undefined' && Ramazan.imsakiyeVerisi();
    if(!v){ bildirimGoster('Ramazan tarihleri henüz eklenmedi.'); return; }
    const eski = dugme ? dugme.textContent : '';
    if(dugme){ dugme.disabled = true; dugme.textContent = 'Hazırlanıyor…'; }
    try{
      const c = await imsakiyeCiz(v);
      const ad = harfDuz(`Ramazan Imsakiyesi ${v.yil} - ${v.yer}`);
      if(tur === 'png'){
        const blob = await new Promise(ok=> c.toBlob(ok, 'image/jpeg', 0.93));   // telefonda paylaşmaya uygun boyut
        dosyaKaydet(blob, ad + '.jpg');
      } else {
        const blob = await new Promise(ok=> c.toBlob(ok, 'image/jpeg', 0.92));
        const jpeg = new Uint8Array(await blob.arrayBuffer());
        dosyaKaydet(resimliPdf(jpeg, c.width, c.height, `Ramazân-ı Şerîf İmsâkiyesi ${v.yil} – ${v.yer}`), ad + '.pdf');
      }
    }catch(err){ bildirimGoster('İmsâkiye hazırlanamadı. Lütfen tekrar deneyin.'); }
    finally{ if(dugme){ dugme.disabled = false; dugme.textContent = eski; } }
  }

  /* ---------- baskı görünümü (PDF üretimi) ---------- */
  function virdBaskiHtml(item){
    renderVirdContent(item, undefined, true);
    const c = document.getElementById('content');
    c.querySelectorAll('.back-bar, .vird-toolbar, .site-footer, .dua-aksiyon, .indir-ikon, .kaynak-view-btn, .note-toggle, .sayac-wrap').forEach(n=> n.remove());
    c.querySelectorAll('.malumat-body').forEach(n=> n.classList.add('open'));
    c.querySelectorAll('.m-head .toggle-txt').forEach(n=> n.remove());
    c.querySelectorAll('[id]').forEach(n=> n.removeAttribute('id'));
    const sec = FIHRIST.find(s=> s.items.some(i=> i.key === item.key));
    return `<section class="baski-vird"><div class="baski-vird-ust"><span>${e(sec ? sec.name : '')}</span><span class="baski-no">${item.no}</span></div>${c.innerHTML}</section>`;
  }
  function onYaziHtml(){
    renderHakkinda();
    const kart = document.querySelector('#content .hero-card');
    if(!kart) return '';
    const parca = [];
    for(const n of kart.children){
      if(n.classList.contains('about-section')) break;
      if(n.classList.contains('eyebrow')) continue;
      parca.push(n.outerHTML);
    }
    const roma = ['I.','II.','III.','IV.','V.','VI.'];
    if(parca.length && /:\s*<\/p>$/.test(parca[parca.length-1])) parca.push(`<ul class="about-list-plain baski-bolumler">${FIHRIST.map((g, i)=> `<li><b>${roma[i] || ''}</b> ${e(g.name)}</li>`).join('')}</ul>`);
    return `<section class="baski-onyazi"><h2 class="baski-bolum-baslik">Ön Söz</h2>${parca.join('')}</section>`;
  }
  function kapakHtml(baslik, altBaslik){
    return `<section class="baski-kapak"><div class="bk-cerceve"><span class="bk-kose bk-k1">۞</span><span class="bk-kose bk-k2">۞</span><span class="bk-kose bk-k3">۞</span><span class="bk-kose bk-k4">۞</span>
      <img class="bk-amblem" src="assets/amblem.png" alt="">
      <div class="bk-site">${SITE}</div>
      <h1>${e(baslik)}</h1>
      ${altBaslik ? `<div class="bk-alt">${e(altBaslik)}</div>` : ''}
      <div class="bk-ayrac">۞</div>
      <div class="bk-alt-yazi">${e(ALT_YAZI)}</div>
      <div class="bk-adres">evradimahmudiyye.com · ${new Date().getFullYear()}</div>
    </div></section>`;
  }
  function fihristHtml(gruplar){
    return `<section class="baski-fihrist"><h2 class="baski-bolum-baslik">Fihrist</h2>${gruplar.map(g=>{
      const l = g.items.filter(i=> i.ready && MASTER_DATA[i.key]);
      return l.length ? `<h3>${e(g.name)}</h3><ol>${l.map(i=> `<li><span>${i.no}.</span> ${VIRD_TITLES[i.key] || e(i.title)}</li>`).join('')}</ol>` : '';
    }).join('')}</section>`;
  }
  async function baski(hedef){
    const kok = document.documentElement;
    kok.classList.add('baski'); kok.setAttribute('data-theme', 'light');
    langMode = 'tr';   // PDF'ler Türkçe okunuşla (kaydedilmez)
    const parca = [];
    if(hedef.startsWith('kitap:')){
      const k = hedef.slice(6);
      const kitap = KITAPLAR.find(x=> x.k === k);
      const gruplar = k === 'hepsi' ? FIHRIST : FIHRIST.filter(g=> g.groupKey === k);
      await virdVerisiYukle();
      parca.push(kapakHtml(k === 'hepsi' ? SITE : kitap.ad, k === 'hepsi' ? 'Günlük · Haftalık · Aylık Virdler ve Muhtelif Duâlar' : kitap.aciklama));
      parca.push(onYaziHtml());
      parca.push(fihristHtml(gruplar));
      gruplar.forEach(g=>{
        const l = g.items.filter(i=> i.ready && MASTER_DATA[i.key]);
        if(!l.length) return;
        if(k === 'hepsi') parca.push(`<section class="baski-bolum-kapak"><div class="bk-ayrac">۞</div><h2>${e(g.name)}</h2><div class="bk-ayrac">۞</div></section>`);
        l.forEach(i=> parca.push(virdBaskiHtml(i)));
      });
      document.title = `${kitap ? kitap.ad : SITE} | ${SITE}`;
    } else {
      const item = FIHRIST.flatMap(g=> g.items).find(i=> i.key === hedef);
      if(!item) return;
      await virdVerisiYukle(hedef);
      parca.push(`<div class="baski-ust"><img src="assets/amblem.png" alt=""><div><b>${SITE}</b><span>${e(ALT_YAZI)}</span></div></div>`);
      parca.push(virdBaskiHtml(item));
      document.title = `${duzMetin(VIRD_TITLES[hedef])} | ${SITE}`;
    }
    const c = document.getElementById('content');
    c.innerHTML = `<div class="baski-filigran" aria-hidden="true"><img src="assets/amblem.png" alt=""></div><div class="baski-icerik">${parca.join('')}</div>`;
    if(typeof adjustTextAlignment === 'function') adjustTextAlignment();
    await Promise.all([...c.querySelectorAll('img')].map(i=> i.complete ? 0 : new Promise(ok=>{ i.onload = i.onerror = ok; })));
    if(document.fonts) await document.fonts.ready;
    window.__baskiHazir = true;
  }
  window.addEventListener('load', ()=>{
    const h = new URLSearchParams(location.search).get('baski');
    if(h) setTimeout(()=> baski(h).catch(err=>{ document.title = 'BASKI HATASI'; console.error(err); }), 50);
  });

  /* ---------- görünüm ---------- */
  const css = document.createElement('style');
  css.textContent = `
.indir-ikon{ text-decoration:none; }
.indir-giris{ align-items:center; }
.indir-amblem{ width:96px; height:auto; flex-shrink:0; }
.indir-baslik{ max-width:760px; margin:26px auto 12px; font-family:'Salavat','Cormorant Garamond',serif; font-size:1.35rem; color:var(--crimson-dark); text-align:center; }
.indir-kitaplar{ max-width:760px; margin:0 auto; display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:14px; }
.indir-kitap{ display:flex; text-decoration:none; color:inherit; border:1px solid var(--line); border-radius:12px; overflow:hidden; background:var(--paper-card); transition:border-color .15s, transform .15s; }
.indir-kitap:hover{ border-color:var(--crimson); transform:translateY(-2px); }
.indir-kitap-sirt{ width:14px; flex-shrink:0; background:linear-gradient(90deg, var(--crimson-dark), var(--crimson)); box-shadow:inset -3px 0 0 var(--gold); }
.indir-kitap-govde{ display:flex; flex-direction:column; gap:4px; padding:14px 16px; }
.indir-kitap-govde b{ font-family:'Salavat','Cormorant Garamond',serif; font-size:1.25rem; color:var(--crimson-dark); line-height:1.25; }
.indir-kitap-govde small{ font-size:13px; color:var(--ink-soft); line-height:1.45; }
.indir-kitap-bilgi{ display:inline-flex; align-items:center; gap:6px; margin-top:6px; font:600 12.5px 'Inter',sans-serif; font-variant-numeric:lining-nums; color:var(--crimson); }
.indir-kitap-ana{ grid-column:1 / -1; }
.indir-kitap-ana .indir-kitap-govde b{ font-size:1.5rem; }
.indir-imsakiye{ max-width:760px; margin:0 auto; display:flex; align-items:center; gap:14px; padding:14px 18px; border:1px solid var(--gold-soft); border-radius:12px; background:var(--info-bg); text-decoration:none; color:inherit; }
.indir-imsakiye:hover{ border-color:var(--crimson); }
.indir-imsakiye-yildiz{ font-size:2rem; color:var(--crimson); line-height:1; }
.indir-imsakiye b{ display:block; font-family:'Salavat','Cormorant Garamond',serif; font-size:1.2rem; color:var(--crimson-dark); }
.indir-imsakiye small{ font-size:13px; color:var(--ink-soft); }
.indir-ok{ margin-left:auto; font-size:1.6rem; color:var(--crimson); }
.indir-gruplar{ max-width:760px; margin:0 auto; display:flex; flex-direction:column; gap:10px; }
.indir-grup{ border:1px solid var(--line); border-radius:12px; background:var(--paper-card); }
.indir-grup summary{ display:flex; justify-content:space-between; align-items:center; padding:12px 16px; cursor:pointer; color:var(--crimson-dark); font-family:'Salavat','Cormorant Garamond',serif; font-size:1.1rem; }
.indir-grup summary span{ font:500 12.5px 'Inter',sans-serif; color:var(--ink-soft); }
.indir-grup ul{ list-style:none; margin:0; padding:0 8px 10px; }
.indir-grup li{ display:flex; align-items:center; gap:8px; padding:7px 8px; border-top:1px solid var(--line); }
.indir-no{ width:30px; flex-shrink:0; color:var(--ink-soft); font:500 13px 'Inter',sans-serif; font-variant-numeric:lining-nums; }
.indir-ad{ flex:1; color:var(--ink); text-decoration:none; line-height:1.4; }
.indir-ad:hover{ color:var(--crimson); }
.indir-link{ display:inline-flex; align-items:center; gap:5px; flex-shrink:0; padding:5px 10px; border:1px solid var(--line); border-radius:100px; color:var(--crimson-dark); text-decoration:none; font:600 12px 'Inter',sans-serif; font-variant-numeric:lining-nums; }
.indir-link:hover{ border-color:var(--crimson); background:var(--crimson-wash); }

/* ---- baskı (PDF) görünümü ---- */
html.baski body{ background:#fff; }
html.baski .topbar, html.baski #calStrip, html.baski .topnav, html.baski #topnav, html.baski .global-search-panel, html.baski .site-footer, html.baski .ziyaret-rozet,
html.baski .cevrimdisi-serit, html.baski .skip-link, html.baski .crumb{ display:none !important; }
html.baski #content{ max-width:none; padding:0; margin:0; }
html.baski .flow-surface, html.baski .malumat-panel, html.baski .hero-card{ background:transparent !important; box-shadow:none !important; }
html.baski .flow-surface.kitap::before{ display:none; }
html.baski .baski-filigran{ position:fixed; left:0; right:0; top:0; bottom:0; display:flex; align-items:center; justify-content:center; z-index:0; pointer-events:none; }
html.baski .baski-filigran img{ width:118mm; opacity:.065; }
html.baski .baski-icerik{ position:relative; z-index:1; }
html.baski .baski-ust{ display:flex; align-items:center; gap:12px; padding-bottom:8px; margin-bottom:14px; border-bottom:1.5px solid var(--gold); }
html.baski .baski-ust img{ width:58px; }
html.baski .baski-ust b{ display:block; font-family:'Cormorant Garamond',serif; font-size:17pt; color:var(--crimson-dark); line-height:1.1; }
html.baski .baski-ust span{ font-size:9.5pt; color:var(--ink-soft); font-style:italic; }
html.baski .baski-vird{ break-before:page; }
html.baski .baski-ust + .baski-vird{ break-before:auto; }
html.baski .baski-vird-ust{ display:flex; justify-content:space-between; font:600 8.5pt 'Inter',sans-serif; letter-spacing:.12em; text-transform:uppercase; color:var(--gold-text); border-bottom:1px solid var(--gold-soft); padding-bottom:4px; margin-bottom:10px; }
html.baski .vird-header h2{ text-align:center; font-size:20pt; }
html.baski .malumat-body{ display:block !important; }
html.baski .flow-entry{ break-inside:auto !important; orphans:3; widows:3; }
html.baski .flow-head{ break-after:avoid; }
html.baski .tr-text, html.baski .arabic, html.baski .rt-response, html.baski .sigha-block, html.baski .flow-note{ break-inside:avoid; }
html.baski .flow-section-title, html.baski .flow-bolum-title{ break-after:avoid; }
html.baski .baski-kapak{ page:kapak; break-after:page; height:297mm; display:flex; align-items:stretch; justify-content:stretch; padding:14mm; box-sizing:border-box; }
html.baski .bk-cerceve{ position:relative; flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; border:2.5pt solid var(--crimson); outline:1pt solid var(--gold); outline-offset:-7pt; padding:20mm 18mm; background:radial-gradient(circle at 50% 45%, #fdf9f1, #f4ead8); }
html.baski .bk-kose{ position:absolute; font-size:24pt; color:var(--crimson); line-height:1; }
html.baski .bk-k1{ top:4mm; left:5mm; } html.baski .bk-k2{ top:4mm; right:5mm; } html.baski .bk-k3{ bottom:4mm; left:5mm; } html.baski .bk-k4{ bottom:4mm; right:5mm; }
html.baski .bk-amblem{ width:92mm; margin-bottom:12mm; }
html.baski .bk-site{ font:600 10pt 'Inter',sans-serif; letter-spacing:.22em; text-transform:uppercase; color:var(--gold-text); margin-bottom:5mm; }
html.baski .baski-kapak h1{ font-family:'Cormorant Garamond',serif; font-size:34pt; color:var(--crimson-dark); margin:0 0 4mm; line-height:1.15; }
html.baski .bk-alt{ font-size:14pt; color:var(--ink-soft); font-style:italic; }
html.baski .bk-ayrac{ font-size:20pt; color:var(--gold); margin:9mm 0; }
html.baski .bk-alt-yazi{ max-width:120mm; font-size:12pt; color:var(--ink); line-height:1.6; }
html.baski .bk-adres{ position:absolute; bottom:14mm; left:0; right:0; font:500 9.5pt 'Inter',sans-serif; letter-spacing:.08em; color:var(--ink-soft); }
html.baski .baski-onyazi, html.baski .baski-fihrist{ break-after:page; }
html.baski .baski-bolum-baslik{ text-align:center; font-family:'Cormorant Garamond',serif; font-size:22pt; color:var(--crimson-dark); margin:4mm 0 8mm; }
html.baski .baski-onyazi .about-p{ text-align:justify; }
html.baski .baski-onyazi .about-p, html.baski .baski-onyazi li{ font-size:10.8pt; line-height:1.55; margin:0 0 2.6mm; }
html.baski .baski-onyazi .basmala-block{ margin:0 0 5mm; }
html.baski .baski-onyazi .basmala-line{ font-size:15pt; line-height:1.75; }
html.baski .baski-bolumler{ list-style:none; padding:0; margin:3mm auto 0; display:flex; flex-wrap:wrap; justify-content:center; gap:2mm 9mm; }
html.baski .baski-bolumler li{ padding:0; font-size:12pt; color:var(--crimson-dark); }
html.baski .baski-bolumler b{ font-family:'Cormorant Garamond',serif; margin-right:2mm; color:var(--gold-text); }
html.baski .baski-fihrist h3{ font-family:'Cormorant Garamond',serif; font-size:15pt; color:var(--crimson); margin:6mm 0 2mm; border-bottom:1px solid var(--gold-soft); }
html.baski .baski-fihrist ol{ list-style:none; margin:0; padding:0; columns:1; }
html.baski .baski-fihrist li{ padding:1.2mm 0; font-size:11pt; }
html.baski .baski-fihrist li span{ display:inline-block; width:9mm; color:var(--ink-soft); font-family:'Inter',sans-serif; font-size:9.5pt; font-variant-numeric:lining-nums; }
html.baski .baski-bolum-kapak{ break-before:page; break-after:page; height:240mm; display:flex; flex-direction:column; align-items:center; justify-content:center; }
html.baski .baski-bolum-kapak h2{ font-family:'Cormorant Garamond',serif; font-size:32pt; color:var(--crimson-dark); margin:0; }
@media print{
  html.baski .baski-filigran{ display:flex !important; }
}
@page{ size:A4; margin:15mm 14mm 17mm;
  @bottom-center{ content:"Evrâd-ı Mahmûdiyye Külliyâtı  ·  evradimahmudiyye.com"; font-family:'EB Garamond',serif; font-size:8.5pt; color:#8a7766; }
  @bottom-right{ content:counter(page); font-family:Inter,sans-serif; font-size:8.5pt; color:#7d1d2b; }
}
@page kapak{ margin:0; @bottom-center{ content:none; } @bottom-right{ content:none; } }
`;
  document.head.appendChild(css);

  return { render, virdDugmeHtml, imsakiye, listeYukle };
})();
