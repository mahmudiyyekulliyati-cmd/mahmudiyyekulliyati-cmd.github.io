/* ================= ESMÂ-İ HÜSNÂ =================
   /esma-i-husna     → 99 isim, kartlar hâlinde; sayfa içinde aranabilir
   /esma-i-husna/30  → tek isim: anlamı, ebced değeri, zikirmatikte çekme
   Liste data/esma.js'tedir (ESMA_LISTE: [Arapça, okunuş, anlam, ebced]). */
const Esma = (()=>{
  const e = (s)=> escapeHtml(String(s));
  const YOL = 'esma-i-husna';
  let sonNo = 0; // listeye dönünce bakılan isme kaydırmak için
  // «rızık» arayan «rızkı, rızkını» geçenleri de bulsun
  const metin = (x)=> aramaNormal(x[1] + ' ' + x[2]).replace(/rizk/g, 'rizik rizk');

  function render(no){
    const n = Number(no);
    if(Number.isInteger(n) && n >= 1 && n <= ESMA_LISTE.length) tek(n); else liste();
  }
  function liste(){
    setRoute(YOL);
    document.getElementById('content').innerHTML = `
      <div class="crumb"><b>Evrâd & Zikirler</b><span class="sep">›</span>Esmâ-i Hüsnâ</div>
      ${evradSekmeleriHtml(YOL)}
      <div class="esma-giris"><div class="arabic" lang="ar">اَلْأَسْمَاءُ الْحُسْنٰى</div><h2>Esmâ-i Hüsnâ</h2>
        <p>«Allâh'ın doksan dokuz ismi vardır; kim onları sayıp muhâfaza ederse cennete girer.»</p>
        <small>Buhârî, Tevhîd 12; Müslim, Zikir 5 (anlam olarak)</small></div>
      <input class="fihrist-search" id="esmaAra" type="search" placeholder="İsim veya anlam ara… (ör. Latîf, rızık, merhamet)" aria-label="Esmâ-i Hüsnâ'da ara">
      <div class="esma-izgara">${ESMA_LISTE.map((x, i)=> `<a class="esma-kart" id="esma-${i+1}" href="/${YOL}/${i+1}"><span class="esma-no">${i+1}</span><span class="arabic" lang="ar">${x[0]}</span><b>${e(x[1])}</b></a>`).join('')}</div>
      <div class="search-empty" id="esmaBos" hidden>Bu aramaya uyan isim bulunamadı.</div>
      <p class="esma-not">Sıra, Tirmizî'nin (Daavât 82) rivâyetine göredir. Anlamlar kısa tutulmuştur.</p>
      ${footerHtml()}`;
    evradSekmeleriBagla();
    const kartlar = [...document.querySelectorAll('.esma-kart')], metinler = ESMA_LISTE.map(metin);
    document.getElementById('esmaAra').oninput = (ev)=>{
      const k = aramaNormal(ev.target.value).trim().split(' ').filter(Boolean); let var_ = 0;
      kartlar.forEach((kart, i)=>{ const uy = k.every(w=> metinler[i].includes(w)); kart.style.display = uy ? '' : 'none'; if(uy) var_++; });
      document.getElementById('esmaBos').hidden = var_ > 0;
    };
    const hedef = sonNo && document.getElementById('esma-' + sonNo);
    if(hedef) setTimeout(()=> hedef.scrollIntoView({block:'center'}), 60); else window.scrollTo({top:0});
    sonNo = 0;
  }
  function tek(n){
    const [ar, ad, anlam, ebced] = ESMA_LISTE[n-1], son = ESMA_LISTE.length;
    setRoute(YOL + '/' + n); sonNo = n;
    document.getElementById('content').innerHTML = `
      <div class="crumb"><a href="/${YOL}">Esmâ-i Hüsnâ</a><span class="sep">›</span>${e(ad)}</div>
      <div class="esma-tek"><div class="esma-ebced">${n} / ${son}</div>
        <div class="arabic" lang="ar">${ar}</div><h2>${e(ad)}</h2><p>${e(anlam)}</p>
        <div class="esma-ebced">Ebced değeri: <b>${ebced.toLocaleString('tr-TR')}</b></div>
        <div class="esma-dugmeler"><button type="button" class="tp-btn tp-btn-ana" id="esmaCek">Zikirmatikte çek</button><a class="tp-btn" style="text-decoration:none" href="/${YOL}">Bütün isimler</a></div>
      </div>
      <div class="esma-gec">${n > 1 ? `<a class="tp-btn" href="/${YOL}/${n-1}">‹ ${e(ESMA_LISTE[n-2][1])}</a>` : '<span></span>'}${n < son ? `<a class="tp-btn" href="/${YOL}/${n+1}">${e(ESMA_LISTE[n][1])} ›</a>` : '<span></span>'}</div>
      <p class="esma-not">Zikirmatik, ismin ebced değerine kurulur. Ebced sayısınca zikir yaygın bir uygulamadır; farz ya da sünnet değildir.</p>
      ${footerHtml()}`;
    document.getElementById('esmaCek').onclick = ()=> Zikirmatik.esmaAc(ad, ar, ebced);
    window.scrollTo({top:0});
  }
  // Genel arama (üstteki büyüteç)
  function ara(kelimeler){
    const uyar = (t)=> kelimeler.every(k=> t.includes(k)), l = [];
    if(uyar('esmai husna esmaul husna esma ul i allahin 99 ismi doksan dokuz')) l.push({yol:YOL, ad:"Allâh-u Te'âlâ'nın doksan dokuz güzel ismi"});
    ESMA_LISTE.forEach((x, i)=>{ if(uyar(metin(x))) l.push({yol:YOL + '/' + (i+1), ad:`${e(x[1])}: ${e(x[2])}`}); });
    return l;
  }
  return { render, ara };
})();
