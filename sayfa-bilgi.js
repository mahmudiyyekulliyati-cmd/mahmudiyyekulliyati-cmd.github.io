/* Her sayfanın başlığı ve açıklaması (Google sonuçları, sekme adı, WhatsApp önizlemesi).
   Hem sitede (setRoute) hem de Cloudflare'de (_worker.js, sayfayı ilk gönderirken) kullanılır.
   Kullandığı veriler: FIHRIST, QURAN_DATA.surahs, CUZ_BASLARI, SECTIONS. */
const SITE_ADI = 'Evrâd-ı Mahmûdiyye Külliyâtı';
const SITE_ACIKLAMA = "Kur'ân-ı Kerîm ve Sünnet-i Seniyye ışığında; günlük, haftalık ve aylık virdler ile muhtelif duâ ve zikirlerden oluşan Evrâd-ı Mahmûdiyye Külliyâtı. Arapça metin, Türkçe okunuş, meal ve kaynaklarıyla.";
const BOLUM_ACIKLAMALARI = {
  hakkinda: "Evrâd-ı Mahmûdiyye Külliyâtı hakkında: eserin muhtevâsı, hazırlanış usûlü ve kaynakları.",
  kuran: "Kur'ân-ı Kerîm: 114 sûre ve 30 cüz. Arapça metin, hâfız tilâvetiyle dinleme, kaldığınız yeri işaretleme ve hatim takibi.",
  evrad: "Günlük, haftalık ve aylık virdler ile muhtelif duâ ve zikirler; Arapça metin, Türkçe okunuş ve kaynaklarıyla.",
  yazilar: "Topluluk: yazılar, resimler ve sohbet odalarında kardeşlerinizle buluşun.",
  sohbet: "Topluluk sohbet odaları: kardeşlerinizle canlı sohbet, duâ isteği ve vird takibi.",
  resimler: "Topluluk resimleri: üyelerin paylaştığı görseller.",
  profil: "Topluluk profiliniz.",
  uye: "Topluluk üyesinin profili.",
  favoriler: "Favorilerinize eklediğiniz duâ ve virdler.",
  kaynakca: "Evrâd-ı Mahmûdiyye'deki rivâyetlerin kaynakları ve kitap sayfaları.",
  iletisim: "Evrâd-ı Mahmûdiyye Külliyâtı ile iletişime geçin.",
  uygulama: "Evrâd-ı Mahmûdiyye'yi telefonunuza uygulama olarak kurun.",
  kaza: "Kaza namazlarınızı ve oruçlarınızı kaydedin, kıldıkça işaretleyin; ne kadar kaldığını görün.",
  aliskanlik: "Teheccüd, Kur'ân, vird, salevât gibi günlük amellerinizi işaretleyin; devamlılığınızı takip edin.",
  ozet: "Aylık özet: okunan virdler, çekilen zikirler, kılınan kazalar ve alışkanlıklarınızın devamlılığı.",
  ramazan: "Ramazan imsakiyesi: il il imsak ve iftar vakitleri, iftar ve sahur geri sayımı, fitre ve zekât hesaplama.",
  'hatim-halkasi': "Hatim Halkası: kardeşlerinizle 30 cüzü paylaşarak birlikte hatim edin; cüz alın, okuyunca işaretleyin.",
  gizlilik: "Gizlilik politikası ve kişisel verilerin korunması (KVKK) aydınlatma metni."
};
const BOLUM_ADLARI = { kaza:'Kaza Takibi', aliskanlik:'Alışkanlıklarım', ozet:'Aylık Özet', 'hatim-halkasi':'Hatim Halkası', sohbet:'Sohbet Odaları', resimler:'Resimler', profil:'Profilim', uye:'Üye Profili', uygulama:'Uygulamayı Kur', gizlilik:'Gizlilik Politikası' };

function _kisalt(t, n){ t = String(t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n-1).replace(/[\s,;·.]+\S*$/, '') + '…' : t; }
function _sure(no){ return QURAN_DATA.surahs.find(s=> s.no === no); }

function sayfaBilgisi(yol){
  const p = String(yol || '').split('/').filter(Boolean);
  const b = p[0] || '';
  const sonuc = (baslik, aciklama)=> ({ baslik: baslik ? `${baslik} | ${SITE_ADI}` : SITE_ADI, aciklama: _kisalt(aciklama || SITE_ACIKLAMA, 160) });
  if(!b || b === 'anasayfa') return { baslik: SITE_ADI, aciklama: SITE_ACIKLAMA };

  const grp = FIHRIST.find(g=> g.groupKey === b);
  if(grp){
    const hazir = grp.items.filter(i=> i.ready).length;
    if(!p[1]) return sonuc(grp.name, `${grp.name}: ${hazir} vird. Arapça metin, Türkçe okunuş, meal ve kaynaklarıyla Evrâd-ı Mahmûdiyye Külliyâtı.`);
    const it = FIHRIST.flatMap(g=> g.items).find(i=> i.no === Number(p[1]));
    if(it) return sonuc(_kisalt(it.title, 70), `${it.title} — ${grp.name}, ${it.no}. vird. Arapça metni, Türkçe okunuşu, meali ve kaynaklarıyla.`);
    return sonuc(grp.name, '');
  }

  if(b === 'kuran'){
    if(p[1] === 'cuz' && p[2]){
      const n = Math.max(1, Math.min(30, Number(p[2]) || 1));
      const bas = CUZ_BASLARI[n-1], son = CUZ_BASLARI[n];
      let sonS, sonA;
      if(son){ sonS = son[1] > 1 ? son[0] : son[0]-1; sonA = son[1] > 1 ? son[1]-1 : (_sure(son[0]-1) || {}).count; }
      else { sonS = 114; sonA = (_sure(114) || {}).count; }
      const ad = (no)=> (_sure(no) || {}).tr || no;
      return sonuc(`${n}. Cüz · Kur'ân-ı Kerîm`, `Kur'ân-ı Kerîm ${n}. cüz: ${ad(bas[0])} ${bas[1]}. âyetten ${ad(sonS)} ${sonA}. âyete kadar. Arapça metin, dinleme ve hatim takibi.`);
    }
    const s = p[1] && _sure(Number(p[1]));
    if(s){
      const a = Number(p[2]);
      if(a >= 1 && a <= s.count) return sonuc(`${s.tr} Sûresi ${a}. Âyet · Kur'ân-ı Kerîm`, `${s.tr} Sûresi ${a}. âyet (${s.no}. sûre, ${s.count} âyet). Arapça metni ve hâfız tilâvetiyle dinleme.`);
      return sonuc(`${s.tr} Sûresi · Kur'ân-ı Kerîm`, `${s.tr} Sûresi: Kur'ân-ı Kerîm'in ${s.no}. sûresi, ${s.count} âyet. Arapça metni, hâfız tilâvetiyle dinleme ve kaldığınız yeri işaretleme.`);
    }
    return sonuc("Kur'ân-ı Kerîm", BOLUM_ACIKLAMALARI.kuran);
  }

  if(b === 'mubarek-gunler'){
    const T = typeof MUBAREK_TAKVIM !== 'undefined' ? MUBAREK_TAKVIM : null;
    const g = T && p[1] ? T.gunler[p[1]] : null;
    if(g) return sonuc(`${g.ad} · Mübârek Gün ve Geceler`, `${g.ad}: ${g.not} Evrâd-ı Mahmûdiyye'ye göre bu ${g.tur === 'kandil' ? 'gece' : 'gün'} okunacak duâlar, kılınacak namazlar ve yapılacak ameller.`);
    return sonuc('Mübârek Gün ve Geceler', "Kandiller, Üç Aylar, Kadir Gecesi, Arefe, Bayramlar ve Âşûrâ: tarihleri ve Evrâd-ı Mahmûdiyye'ye göre okunacak duâ, namaz ve ameller.");
  }
  if(b === 'esma-i-husna'){
    const x = typeof ESMA_LISTE !== 'undefined' && p[1] ? ESMA_LISTE[Number(p[1]) - 1] : null;
    if(x) return sonuc(`${x[1]} (${x[0]}) · Esmâ-i Hüsnâ`, `${x[1]}: ${x[2]} Esmâ-i Hüsnâ'nın ${Number(p[1])}. ismi; Arapçası, anlamı ve ebced değeri (${x[3]}).`);
    return sonuc('Esmâ-i Hüsnâ', "Esmâ-i Hüsnâ: Allâh-u Te'âlâ'nın doksan dokuz güzel ismi; Arapçası, okunuşu, anlamı ve ebced değeriyle.");
  }
  if(b === 'ramazan'){
    if(p[1] === 'zekat') return sonuc('Fitre ve Zekât Hesaplama · Ramazân-ı Şerîf', 'Fitre, fidye ve zekât hesaplayıcı: nisap (80,18 gram altın) kontrolü ve verilecek zekât miktarı. Hesap cihazınızda yapılır.');
    return sonuc('Ramazan İmsakiyesi · Ramazân-ı Şerîf', BOLUM_ACIKLAMALARI.ramazan);
  }
  if(b === 'hatim-halkasi' && p[1]) return sonuc('Hatim Halkası', 'Bu hatme katılın: boştaki bir cüzü alın, okuyunca «Okudum» deyin. 30 cüz okununca hatim tamamlanır.');
  if(b === 'kaynakca' && p[1]){
    if(p[1] === 'kod' && p[2]) return sonuc(`Kaynak ${p[2]} · Kaynakça`, `${p[2]} kodlu kaynak: Evrâd-ı Mahmûdiyye'deki rivâyetin kaynağı ve kitap sayfası.`);
    const it = FIHRIST.flatMap(g=> g.items).find(i=> i.no === Number(p[1]));
    if(it) return sonuc(`${_kisalt(it.title, 60)} · Kaynakça`, `${it.title} — rivâyetlerin kaynakları ve kitap sayfaları.`);
  }

  const bol = (typeof SECTIONS !== 'undefined' ? SECTIONS : []).find(s=> s.key === b);
  const ad = BOLUM_ADLARI[b] || (bol && bol.name);
  if(ad) return sonuc(ad, BOLUM_ACIKLAMALARI[b] || SITE_ACIKLAMA);
  return sonuc('', SITE_ACIKLAMA);
}
