/* =====================================================================
   KUR'ÂN-I KERÎM SESLİ DİNLEME
   - Mişârî Râşid el-Afâsî ve Abdulbâsıt Abdussamed: âyet âyet (everyayah.com).
     Okunan âyet işaretlenir; sûre bitince sonraki sûreye geçilir.
   ===================================================================== */
const KuranDinle = (()=>{
  const KARILER = [
    { id:'afasi', ad:'Mişârî Râşid el-Afâsî', kisaNot:'Âyet âyet', klasor:'Alafasy_128kbps' },
    { id:'abdulbasit', ad:'Abdulbâsıt Abdussamed', kisaNot:'Klasik Mısır ekolü · âyet âyet', klasor:'Abdul_Basit_Murattal_192kbps' },
  ];
  const AYET_ADRESI = (klasor, sure, ayet)=> `https://everyayah.com/data/${klasor}/${String(sure).padStart(3,'0')}${String(ayet).padStart(3,'0')}.mp3`;

  const ses = new Audio();
  ses.preload = 'auto';
  const onYukleme = new Audio(); onYukleme.preload = 'auto';
  let durum = null;   // {kari, sure, sira:[{ayet}], i}
  let otomatikGecis = false;
  let kullaniciDurdurdu = false;
  // Ezber: her âyeti N kez, seçilen aralığı M tur tekrarla; hız ayarı. Ayarlar cihazda saklanır.
  const ezberAyar = ()=> Object.assign({tekrar:1, tur:1, hiz:1, gizle:false, acik:false}, jsonOku('em_ezber', {}));
  const ezberKaydet = (a)=> jsonYaz('em_ezber', a);

  function kariSecili(){ const id = hafizaOku('em_kari', 'afasi'); return KARILER.find(k=>k.id===id) || KARILER[0]; }
  function sureBilgisi(no){ return QURAN_DATA.surahs.find(s=>s.no===no); }

  /* ---------------- çalma çubuğu ---------------- */
  function cubuk(){
    let c = document.getElementById('kuranOynatici');
    if(c) return c;
    c = document.createElement('div');
    c.id = 'kuranOynatici'; c.className = 'kuran-oynatici'; c.setAttribute('role','region'); c.setAttribute('aria-label',"Kur'ân dinleme");
    c.innerHTML = `
      <div class="ko-ust"><span class="ko-kari" id="koKari"></span><span class="ko-yer" id="koYer"></span></div>
      <div class="ko-alt">
        <button type="button" class="ko-btn" id="koGeri" aria-label="Önceki">‹‹</button>
        <button type="button" class="ko-btn ko-ana" id="koCal" aria-label="Duraklat">❚❚</button>
        <button type="button" class="ko-btn" id="koIleri" aria-label="Sonraki">››</button>
        <span class="ko-bosluk"></span>
        <button type="button" class="ko-btn ko-kapat" id="koKapat" aria-label="Dinlemeyi kapat">✕</button>
      </div>
      <div class="ko-not" id="koNot"></div>`;
    document.body.appendChild(c);
    c.querySelector('#koCal').onclick = ()=>{ if(ses.paused){ kullaniciDurdurdu = false; ses.play().catch(hataGoster); } else { kullaniciDurdurdu = true; ses.pause(); } };
    c.querySelector('#koKapat').onclick = ()=>{ durdur(); ses.removeAttribute('src'); try{ ses.load(); }catch(e){} };
    c.querySelector('#koGeri').onclick = ()=> adimla(-1);
    c.querySelector('#koIleri').onclick = ()=> adimla(1);
    return c;
  }
  function cubukGuncelle(){
    const c = document.getElementById('kuranOynatici'); if(!c || !durum) return;
    c.querySelector('#koKari').textContent = durum.kari.ad;
    const s = sureBilgisi(durum.sure);
    const a = durum.sira[durum.i];
    const ek = durum.tekrar > 1 && a.ayet !== 0 ? ` · ${durum.sayac}/${durum.tekrar}` : '';
    const tr = durum.aralik && durum.aralik.tur !== 1 ? ` · ${durum.turSayac}. tur` : '';
    c.querySelector('#koYer').textContent = `${s ? s.tr : ''} · ${a.ayet===0 ? 'Besmele' : a.ayet+'. âyet'}${ek}${tr}`;
    c.querySelector('#koCal').textContent = ses.paused ? '►' : '❚❚';
    c.querySelector('#koCal').setAttribute('aria-label', ses.paused ? 'Devam et' : 'Duraklat');
    c.querySelector('#koGeri').setAttribute('aria-label', 'Önceki âyet');
    c.querySelector('#koIleri').setAttribute('aria-label', 'Sonraki âyet');
    document.body.classList.add('kuran-oynatici-acik');
    const dugme = document.getElementById('kuranDinleBtn');
    if(dugme){ dugme.classList.toggle('aktif', !ses.paused); dugme.querySelector('span').textContent = ses.paused ? 'Dinle' : 'Duraklat'; }
  }
  ['play','pause'].forEach(o=> ses.addEventListener(o, cubukGuncelle));
  function notYaz(t){ const n = document.getElementById('koNot'); if(n) n.textContent = t || ''; }
  function hataGoster(e){
    if(e && e.name==='NotAllowedError'){ notYaz('Başlatmak için ► düğmesine dokunun.'); cubukGuncelle(); return; }
    notYaz('Ses yüklenemedi. İnternet bağlantınızı kontrol edin.');
  }
  ses.addEventListener('error', ()=>{
    // Kaynak boşaltılırken çıkan "boş kaynak" hatasını yok say
    const m = (ses.error && ses.error.message) || '';
    if(!durum || !ses.getAttribute('src') || /empty/i.test(m)) return;
    hataGoster();
  });

  /* ---------------- âyet âyet mod ---------------- */
  function ayetIsaretle(){
    document.querySelectorAll('.flow-entry.okunan-ayet').forEach(e=> e.classList.remove('okunan-ayet'));
    if(!durum) return;
    const a = durum.sira[durum.i];
    const e = document.getElementById(a.ayet===0 ? 'ayet-besmele' : 'ayet-'+a.ayet);
    if(e && aktifYol().split('/')[0]==='kuran' && aktifYol().split('/')[1]===String(durum.sure)){
      e.classList.add('okunan-ayet');
      const r = e.getBoundingClientRect();
      if(r.top < 150 || r.bottom > window.innerHeight - 170) e.scrollIntoView({behavior:'smooth', block:'center'});
    }
  }
  function siraKur(sure, baslangic){
    const n = (sureBilgisi(sure) || {}).count || 0;
    const sira = [];
    if(sure!==1 && sure!==9 && baslangic<=1) sira.push({ayet:0});
    for(let a=Math.max(1,baslangic); a<=n; a++) sira.push({ayet:a});
    return sira;
  }
  function ayetCal(){
    const a = durum.sira[durum.i];
    // Besmele için Fâtiha'nın 1. âyeti (besmele) kaydı kullanılır
    ses.src = a.ayet===0 ? AYET_ADRESI(durum.kari.klasor, 1, 1) : AYET_ADRESI(durum.kari.klasor, durum.sure, a.ayet);
    const sonraki = durum.sira[durum.i+1];
    if(sonraki) onYukleme.src = AYET_ADRESI(durum.kari.klasor, durum.sure, sonraki.ayet||1);
    notYaz('');
    ses.playbackRate = durum.hiz || 1;
    ses.play().catch(hataGoster);
    ayetIsaretle(); cubukGuncelle(); medyaOturumu();
  }
  ses.addEventListener('ended', ()=>{
    if(!durum) { cubukGuncelle(); return; }
    if(durum.sayac < durum.tekrar && durum.sira[durum.i].ayet !== 0){ durum.sayac++; ayetCal(); return; }
    durum.sayac = 1;
    if(durum.aralik){
      if(durum.i < durum.sira.length-1){ durum.i++; ayetCal(); return; }
      if(durum.aralik.tur === 0 || durum.turSayac < durum.aralik.tur){ durum.turSayac++; durum.i = 0; ayetCal(); return; }
      durdur(); return;
    }
    if(durum.i < durum.sira.length-1){ durum.i++; ayetCal(); return; }
    // Sûre bitti: sonraki sûreye geç
    if(durum.sure < 114){
      const yeni = durum.sure + 1;
      durum = { kari:durum.kari, sure:yeni, sira:siraKur(yeni, 1), i:0, tekrar:durum.tekrar, sayac:1, hiz:durum.hiz, aralik:null, turSayac:1 };
      otomatikGecis = true;
      if(aktifYol().startsWith('kuran/') && !aktifYol().startsWith('kuran/cuz')){ const s = sureBilgisi(yeni); if(s) renderSurah(s); }
      otomatikGecis = false;
      ayetCal();
    } else { durdur(); }
  });

  /* ---------------- genel ---------------- */
  function baslat(sure, ayet, aralik){
    kullaniciDurdurdu = false;
    const kari = kariSecili(), ea = ezberAyar();
    cubuk();
    let sira = siraKur(sure, ayet || 1);
    // Aralık seçildiyse besmele çalınmaz, yalnızca baş–son âyetleri
    if(aralik) sira = sira.filter(x=> x.ayet >= aralik.bas && x.ayet <= aralik.son);
    durum = { kari, sure, sira, i:0, tekrar: ea.tekrar, sayac:1, hiz: ea.hiz, aralik: aralik || null, turSayac:1 };
    ayetCal();
  }
  function ezberPaneli(s){
    const a = ezberAyar(), n = s.count;
    const sec = (id, liste, deger)=> `<select id="${id}">${liste.map(([v,t])=>`<option value="${v}" ${String(v)===String(deger)?'selected':''}>${t}</option>`).join('')}</select>`;
    return `<details class="ezber-panel"${a.acik ? ' open' : ''}><summary>Ezber modu <small>tekrar, aralık, hız, metni gizle</small></summary>
      <div class="ezber-izgara">
        <label>Her âyet ${sec('ezTekrar', [[1,'1 kez'],[2,'2 kez'],[3,'3 kez'],[5,'5 kez'],[7,'7 kez'],[10,'10 kez']], a.tekrar)}</label>
        <label>Hız ${sec('ezHiz', [[0.75,'Yavaş'],[1,'Normal'],[1.25,'Hızlı']], a.hiz)}</label>
        <label>Başlangıç âyeti <input id="ezBas" type="number" min="1" max="${n}" value="1" inputmode="numeric"></label>
        <label>Bitiş âyeti <input id="ezSon" type="number" min="1" max="${n}" value="${Math.min(n, 5)}" inputmode="numeric"></label>
        <label>Aralığı ${sec('ezTur', [[1,'1 tur'],[3,'3 tur'],[5,'5 tur'],[10,'10 tur'],[0,'Durdurana kadar']], a.tur)}</label>
        <label class="ezber-gizle"><input type="checkbox" id="ezGizle" ${a.gizle?'checked':''}> Metni gizle <small>(âyete dokununca görünür)</small></label>
      </div>
      <button type="button" class="tp-btn tp-btn-ana" id="ezBaslat">▶ Aralığı ezber için dinle</button>
    </details>`;
  }
  function ezberBagla(s){
    const p = document.querySelector('.ezber-panel'); if(!p) return;
    const kaydet = ()=>{
      const a = ezberAyar();
      a.tekrar = Number(p.querySelector('#ezTekrar').value); a.hiz = Number(p.querySelector('#ezHiz').value);
      a.tur = Number(p.querySelector('#ezTur').value); a.gizle = p.querySelector('#ezGizle').checked; a.acik = p.open;
      ezberKaydet(a);
      if(durum && durum.sure===s.no){ durum.tekrar = a.tekrar; durum.hiz = a.hiz; ses.playbackRate = a.hiz; if(durum.aralik) durum.aralik.tur = a.tur; cubukGuncelle(); }
      metniGizle(a.gizle);
    };
    p.querySelectorAll('select, input[type=checkbox]').forEach(x=> x.onchange = kaydet);
    p.addEventListener('toggle', kaydet);
    p.querySelector('#ezBaslat').onclick = ()=>{
      kaydet();
      let bas = Math.max(1, Math.min(s.count, parseInt(p.querySelector('#ezBas').value,10)||1));
      let son = Math.max(1, Math.min(s.count, parseInt(p.querySelector('#ezSon').value,10)||bas));
      if(son < bas) [bas, son] = [son, bas];
      baslat(s.no, bas, {bas, son, tur: ezberAyar().tur});
    };
    metniGizle(ezberAyar().gizle);
  }
  function metniGizle(acik){
    const yuzey = document.querySelector('.flow-surface.kitap'); if(!yuzey) return;
    yuzey.classList.toggle('ezber-gizli', !!acik);
    if(!yuzey.dataset.ezberBagli){
      yuzey.dataset.ezberBagli = '1';
      yuzey.addEventListener('click', ev=>{ if(!yuzey.classList.contains('ezber-gizli')) return; const ar = ev.target.closest('.arabic'); if(ar) ar.classList.toggle('ezber-goster'); });
    }
  }
  function adimla(yon){
    if(!durum) return;
    const yeni = durum.i + yon;
    if(yeni < 0 || yeni >= durum.sira.length) return;
    durum.i = yeni; ayetCal();
  }
  function durdur(){
    ses.pause();
    durum = null;
    const c = document.getElementById('kuranOynatici'); if(c) c.remove();
    document.body.classList.remove('kuran-oynatici-acik');
    document.querySelectorAll('.flow-entry.okunan-ayet').forEach(e=> e.classList.remove('okunan-ayet'));
    const dugme = document.getElementById('kuranDinleBtn');
    if(dugme){ dugme.classList.remove('aktif'); dugme.querySelector('span').textContent = 'Dinle'; }
  }
  function medyaOturumu(){
    if(!('mediaSession' in navigator) || !durum) return;
    const s = sureBilgisi(durum.sure);
    try{
      navigator.mediaSession.metadata = new MediaMetadata({ title: s ? s.tr+' Sûresi' : '', artist: durum.kari.ad, album: "Kur'ân-ı Kerîm", artwork:[{src:'assets/icon-512.png', sizes:'512x512', type:'image/png'}] });
      navigator.mediaSession.setActionHandler('previoustrack', ()=> adimla(-1));
      navigator.mediaSession.setActionHandler('nexttrack', ()=> adimla(1));
    }catch(e){}
  }

  // Sûre sayfası açıldığında çağrılır: kâri kartları ve Dinle düğmesi
  function sayfaHazirla(s){
    const yer = document.getElementById('kuranKariler'); if(!yer) return;
    const secili = kariSecili();
    yer.innerHTML = `<div class="kuran-kariler" role="radiogroup" aria-label="Okuyan kâri">${KARILER.map(k=>`
        <button type="button" class="kari-kart${k.id===secili.id?' secili':''}" role="radio" aria-checked="${k.id===secili.id}" data-kari="${k.id}">
          <span class="kari-ad">${k.ad}</span><span class="kari-not">${k.kisaNot}</span>
        </button>`).join('')}</div>
      <div class="tp-kucuk kuran-dinle-ipucu">Bir âyetin numarasına dokunarak oradan dinlemeye başlayabilirsiniz.</div>
      ${ezberPaneli(s)}`;
    ezberBagla(s);
    yer.querySelectorAll('[data-kari]').forEach(b=> b.onclick = ()=>{
      if(b.dataset.kari===kariSecili().id) return;
      hafizaYaz('em_kari', b.dataset.kari);
      const calistir = durum && !ses.paused;
      durdur(); sayfaHazirla(s);
      if(calistir) baslat(s.no, 1);
    });
    const dugme = document.getElementById('kuranDinleBtn');
    if(dugme) dugme.onclick = ()=>{
      if(durum && durum.sure===s.no){ if(ses.paused){ kullaniciDurdurdu = false; ses.play().catch(hataGoster); } else { kullaniciDurdurdu = true; ses.pause(); } return; }
      baslat(s.no, 1);
    };
    document.querySelectorAll('[data-ayet-dinle]').forEach(b=> b.onclick = ()=>{
      baslat(s.no, Number(b.dataset.ayetDinle));
    });
    if(durum && durum.sure===s.no){ cubukGuncelle(); ayetIsaretle(); }
  }
  // Rota değişince: Kur'ân dışına çıkılırsa ya da başka sûre elle açılırsa dur
  function rotaDegisti(yol){
    if(!durum || otomatikGecis) return;
    if(!yol.startsWith('kuran/')){ durdur(); return; }
    const no = Number(yol.split('/')[1]);
    if(no && no!==durum.sure) durdur();
  }
  const css = document.createElement('style');
  css.textContent = `
.ezber-panel{ max-width:640px; margin:10px auto 4px; background:var(--paper-card); border:1px solid var(--line); border-radius:14px; padding:10px 14px; }
.ezber-panel summary{ cursor:pointer; font-family:'Salavat','Inter',sans-serif; font-weight:700; color:var(--crimson-dark); }
.ezber-panel summary small{ font-weight:400; color:var(--ink-soft); margin-left:6px; }
.ezber-izgara{ display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; margin:12px 0; }
.ezber-izgara label{ display:flex; flex-direction:column; gap:4px; font-size:12.5px; color:var(--ink-soft); }
.ezber-izgara select, .ezber-izgara input[type=number]{ padding:8px 10px; border:1px solid var(--line); border-radius:10px; background:var(--paper); color:var(--ink); font:inherit; font-variant-numeric:lining-nums; }
.ezber-izgara .ezber-gizle{ flex-direction:row; align-items:center; gap:8px; grid-column:1 / -1; color:var(--ink); font-size:14px; }
.ezber-panel #ezBaslat{ width:100%; }
.ezber-gizli .flow-entry .arabic{ filter:blur(7px); cursor:pointer; transition:filter .2s; user-select:none; }
.ezber-gizli .flow-entry .arabic.ezber-goster{ filter:none; user-select:auto; }`;
  document.head.appendChild(css);
  return { sayfaHazirla, rotaDegisti, durdur, KARILER };
})();
