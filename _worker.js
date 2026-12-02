// OTOMATİK ÜRETİLDİ — elle düzenlemeyin. Kaynak: cloudflare/sayfa-worker-olustur.py
// Sayfa adresleri (/kuran/36 gibi) için index.html'i gönderirken başlık ve açıklamayı o sayfaya göre yazar.
// Diğer bütün dosyalar (resim, betik, yazı tipi) bu koda hiç uğramaz (_routes.json).
const FIHRIST = [
  { groupKey:'gunluk', name:"Günlük Virdler", items:[
    {no:1, title:"Uyku arası ve uyandıktan sonra okunacaklar virdi", ready:true, key:'v1'},
    {no:2, title:"Kazâ-i hâcet, abdest ve giyinme duâları virdi", ready:true, key:'v2'},
    {no:3, title:"Teheccüd namazıyla ilgili duâlar virdi", ready:true, key:'v3'},
    {no:4, title:"Evden çıkış, sefer, mescid ve ezân duâları virdi", ready:true, key:'v4'},
    {no:5, title:"Sabah namazı virdi", ready:true, key:'v5'}, {no:6, title:"Sabah okunacaklar virdi", ready:true, key:'v6'},
    {no:7, title:"Güneş doğarken okunacaklar virdi", ready:true, key:'v7'}, {no:8, title:"Öğle namazı virdi", ready:true, key:'v8'},
    {no:9, title:"İkindi namazı virdi", ready:true, key:'v9'}, {no:10, title:"Güneş batmadan önce okunacaklar virdi", ready:true, key:'v10'},
    {no:11, title:"Akşam namazı virdi", ready:true, key:'v11'}, {no:12, title:"Akşam okunacaklar virdi", ready:true, key:'v12'},
    {no:13, title:"Yatsı namazı virdi", ready:true, key:'v13'}, {no:14, title:"Uykudan önce okunacaklar virdi", ready:true, key:'v14'},
    {no:15, title:"Her gün okunacaklar virdi", ready:true, key:'v15'}, {no:16, title:"Her gün okunacak salât-ü selâmlar virdi", ready:true, key:'v16'},
  ]},
  { groupKey:'haftalik', name:"Haftalık Virdler", items:[
    {no:17, title:"Cuma namazı virdi", ready:true, key:'v17'}, {no:18, title:"Cuma günü okunacaklar virdi", ready:true, key:'v18'},
    {no:19, title:"Cuma günü okunacak salât-ü selâmlar virdi", ready:true, key:'v19'},
    {no:20, title:"Kabir ziyâretlerinde okunacaklar virdi", ready:true, key:'v20'},
  ]},
  { groupKey:'aylik', name:"Aylık Mecmûalar", items:[
    {no:21, title:"Muharrem Ayı Mecmûası", ready:true, key:'v21'}, {no:22, title:"Safer Ayı Mecmûası", ready:true, key:'v22'}, {no:23, title:"Rabîulevvel Ayı Mecmûası", ready:true, key:'v23'}, {no:24, title:"Rabîulâhır Ayı Mecmûası", ready:true, key:'v24'},
    {no:25, title:"Cemâziyelevvel Ayı Mecmûası", ready:true, key:'v25'}, {no:26, title:"Cemâziyelâhır Ayı Mecmûası", ready:true, key:'v26'}, {no:27, title:"Recep Ayı Mecmûası", ready:true, key:'v27'}, {no:28, title:"Şa'bân Ayı Mecmûası", ready:true, key:'v28'},
    {no:29, title:"Ramazan Ayı Mecmûası", ready:true, key:'v29'}, {no:30, title:"Şevvâl Ayı Mecmûası", ready:true, key:'v30'}, {no:31, title:"Zülka'de Ayı Mecmûası", ready:true, key:'v31'}, {no:32, title:"Zülhicce Ayı Mecmûası", ready:true, key:'v32'},
  ]},
  { groupKey:'muhtelif', name:"Muhtelif", items:[
    {no:33, title:"Kilitli işleri açan ve bir keresi altı yüz bin salevât-ı şerîfe okumaya denk olan Salâtü'l Fâtih sîğa-i şerîfesi", ready:true, key:'m1'},
    {no:34, title:"Her gün yüz kere okumaya devâm edenlerin yüzünü Kıyâmet günü ayın on dördü gibi parlatacak Kelime-i Tevhîd zikri", ready:true, key:'m2'},
    {no:35, title:"Kur'ân-ı Kerîm'i okumaya başlama duâsı", ready:true, key:'m3'},
    {no:36, title:"Esmâ-i İdrîsiyye yâni İdrîs (Aleyhisselâm)a vahyedilen kırk ism-i şerîf olan Erba'în-i İdrîsiyye, kırk birinci duâ-i şerîf, ihtitâm ve isticâbet duâları", ready:true, key:'m4'},
    {no:37, title:"Okuyanın muradını keskin kılıç gibi süratle temin eden ve «Saklı inci» ve «Korunmuş sır» diye tesmiye edilen Seyf-i Kātı' sırrı masûn ve dürr-ü meknûn hızb-i şerîfi", ready:true, key:'m5'},
    {no:38, title:"Kıyâmete kadar meleklerin salât edeceği ve bir keresi bin salevât-ı şerîfe okumaya denk olan Rasûlüllâh (ﷺ)in hakkını tazîm ifade eden bir salât sîğası.", ready:true, key:'m6'},
    {no:39, title:"Alî ibni Ebî Tâlib (Radıyallâhu anh)dan rivâyet edilen bütün dertleri ve sıkıntıları kaldıran, rızkı bollaştıran ve tüm mihnetleri gideren istiğfâr.", ready:true, key:'m7'},
    {no:40, title:"Kur'an-ı Kerîm'deki bütün harflerin bin katı kadar sevâp kazandıracak bir salât-u selâm.", ready:true, key:'m8'},
    {no:41, title:"Bütün tehlikelerden hırz ve emân olan istiğfarlar.", ready:true, key:'m9'},
    {no:42, title:"Genel olarak her farz namazdan sonra, özel olarak ise cumâ namazlarından sonra okunmaya devâm edildiği takdirde korkulardan emîn kılan, düşmanlara karşı gâlibiyet ihsân eden ve bol rızıklara nail kılıp borçların ödenmesini kolaylaştıran çok kıymetli bir duâ.", ready:true, key:'m10'},
    {no:43, title:"Rasûlüllâh (ﷺ)in elinden tutup cennete girdirmesine vesîle olacak bir salevât.", ready:true, key:'m11'},
    {no:44, title:"Vesvese ve karışık düşüncelerden kurtuluş, ince anlayışa sahip olmak, gizli ve kapalı mevzûları keşfetmek için okunacak çok fazîletli bir salevât-ı şerîfe.", ready:true, key:'m12'},
    {no:45, title:"Her ayın başında okunarak korkulardan ve zelîl durumdan kurtulup azîz olmaya vesîle olacak mühim bir duâ.", ready:true, key:'m13'},
    {no:46, title:"Kur'ân-ı Kerîm tilâvetinden sonra kırâat esnâsında vukû bulan hatâların affı için okunacak eşsiz bir duâ.", ready:true, key:'m14'},
    {no:47, title:"Cinleri uzaklaştırmak ve büyüleri iptal etmek için haftalık okunacak veyâ üzerine taşınacak isti'âze (sığınma) duâsı.", ready:true, key:'m15'},
    {no:48, title:"Her ayın son çarşambasında duâların kabûlü, işlerin kolaylaşması ve sıkıntıların açılması için Salı gecesinde okunacak «Âyete'l-Kürsî'nin sırrı» isimli mühim duâ.", ready:true, key:'m16'},
    {no:49, title:"Helâl rızık ve hayırlı evlatlara sâhip olmak için meşâyıhtan bir zâta ilhâm edilen kıymetli bir duâ.", ready:true, key:'m17'},
    {no:50, title:"Seyyid İbrâhîm-i Düsûkî (Kuddise Sirruhû)nun salâtı.", ready:true, key:'m18'},
    {no:51, title:"En yüksek velîlerden olmak, şeytandan ve düşmanlardan korunmak, dâimâ Allâh-u Te'âlâ'nın nazarı önünde bulunmak ve mutlakā imânlı ölmek gibi nice faydalar kazandıracak ism-i şerîfler.", ready:true, key:'m19'},
    {no:52, title:"İlk Baharda okunacak bir salât-ü selâm.", ready:true, key:'m20'},
    {no:53, title:"On kere okuyana o gün dünyâda sevap işleyenlerin tümünün ecri kadar sevap ihsân edilecek bir salevât-ı şerîfe.", ready:true, key:'m21'},
    {no:54, title:"Hasen ibnü Alî (Radıyallahu Anh)a rızkın kolaylaşması için Rasûlüllâh (ﷺ)in mânâ âleminde öğrettiği duâ.", ready:true, key:'m22'},
    {no:55, title:"Rasûlüllâh (ﷺ) Efendimiz'in kendisi hakkında okumamızı emrettiği salât-ü selâm sîğası.", ready:true, key:'m23'},
    {no:56, title:"Helâlleşmek mümkün değilse okunması gereken istiğfâr.", ready:true, key:'m24'},
    {no:57, title:"Kendisini okuyanın hatta bakanın büyük şefâate ulaşacağı «Salavâtü'l-hitam ale'n-nebiyyi'l hattâm» sîğası.", ready:true, key:'m25'},
    {no:58, title:"«Nûr Salâtı», «Mi'râciyye Salâtı» ve «Mehabbet Salâtı»", ready:true, key:'m26'},
    {no:59, title:"Salevât-ı Şerîfe okumaya başlamadan okunacak âyet-i kerîme ve duâ.", ready:true, key:'m27'},
    {no:60, title:"Cibrîl (Aleyhisselâm)ın, Rasûlüllâh (ﷺ)e Mî'râca götürüldüğü gece öğrettiği her türlü şeyin şerrinden sığınma duâsı.", ready:true, key:'m28'},
    {no:61, title:"Özellikle cumâ namazlarından sonra olmak üzere her vakit namazdan sonra okunacak rızık bolluğu için kendisinde özel bir sır olan kıymetli bir duâ.", ready:true, key:'m29'},
    {no:62, title:"Yetmiş nebî sevâbı kazandıracak, yedi kat göklerden ve yerlerden büyük de olsa günahlarını afvettirecek, bütün isteklerini yerine getirecek, bütün akrabâsını dahî cehennemden âzâd ettirecek ve bütün âlemlerin ibâdetlerinin sevâbını kazandıracak eşsiz bir duâ.", ready:true, key:'m30'},
    {no:63, title:"Yüz kere okuyanın bulunduğu iklimin korunmasına vesîle olacak bir salât-ü selâm.", ready:true, key:'m31'},
    {no:64, title:"Bin isteğin gerçekleşmesi için kılınacak bir hâcet namazı.", ready:true, key:'m32'},
    {no:65, title:"Çok sevâba nâil olmak, azaptan korunmak, mağfiret ve şifâya kavuşmak, dertlerden ve borçtan kurtulmak, hayırlı muratlara nâiliyet, hâfızanın, rızkın ve ömrün bereketi ve âfetlerden muhâfaza için Rasûlüllâh (ﷺ)in Kur'ân-ı Kerîm'den sonra ümmetine bıraktığı en fazîletli bir duâ.", ready:true, key:'m33'},
    {no:66, title:"Rasûlüllâh (ﷺ)in evlâdı hürmetine Allâh-u Te'âlâ'dan bir şey istenmesi için tevessül bâbında okunacak süratle icâbet eseri görülen ebyât-ı münîfe.", ready:true, key:'m34'},
    {no:67, title:"Rasûlüllâh (ﷺ)i rüyâda görmek ve himmetlerine nâiliyet için uyumadan okunacak duâ.", ready:true, key:'m35'},
    {no:68, title:"Allâh-u Te'âlâ'nın Rasûlüllâh (ﷺ) Efendimiz hakkında okunmasını teşvik ettiği çok fazîletli salât-ü selâmlar.", ready:true, key:'m36'},
    {no:69, title:"Sahâbeden birinin iftirâdan berâati için devenin dile gelmesine, Medîne sokaklarının meleklerle dolmasına ve okuyan kişinin Sırat'tan kolay geçmesine vesîle olacak bir salât-ü selâm.", ready:true, key:'m37'},
    {no:70, title:"İsteklerin gerçekleşmesi için okunacak Salât-ı Kâmile ve Beyt-i Şerîfler.", ready:true, key:'m38'},
    {no:71, title:"Rasûlüllâh (ﷺ)i rüyâda görmeyi, Kıyâmet gününde görmeyi, şefâatine ermeyi ve Havz-ı Şerîf'inden içmeyi kazandıracak ve okuyanın canını cehenneme haram kıldıracak çok fazîletli Salâtü'r-Rûh.", ready:true, key:'m39'},
    {no:72, title:"Rasûlüllâh (ﷺ)e «Allâh Muhammed'e salât etsin» sîğası ile salevât-ı şerîfe okumanın fazîletleri hakkında vârid olan hadîs-i şerîfler ve rivâyetler.", ready:true, key:'m40'},
    {no:73, title:"Vâkı'a Sûresi'nin azameti, muhtevâsı ve sûre hakkında bâzı havâs.", ready:true, key:'m41'},
    {no:74, title:"Sıkıntıların, dertlerin ve kederlerin açılması, rızka ulaşımın kolaylaşması, hapistekinin kurtulması, isteklerin âcil yerine gelmesi için okunacak «Lâtif» ism-i şerîf'inin duâsı.", ready:true, key:'m42'},
    {no:75, title:"İmâm-ı Âzam Ebû Hanîfe (Radıyallâhu Te'âlâ Anh)ın kırk sene yatsının abdestiyle sabah namazını kılabilmesi için gerekli olan kuvveti kendisine kazandıran Feth Sûresi'nin son âyeti ve onunla birlikte okuduğu esmâ-i şerîfe ve duâları", ready:true, key:'m43'},
  ]},
];
const SECTIONS = [
  {key:'anasayfa', name:'Ana Sayfa'}, {key:'hakkinda', name:'Hakkında'}, {key:'kuran', name:"Kur'ân-ı Kerîm"},
  {key:'evrad', name:'Evrâd & Zikirler'},
  {key:'yazilar', name:'Topluluk'}, {key:'favoriler', name:'Favorilerim'},
  {key:'kaynakca', name:'Kaynakça'}, {key:'iletisim', name:'İletişim'},
];
const CUZ_BASLARI = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
const QURAN_DATA = { surahs: [{"no":1,"tr":"Fâtiha","count":7},{"no":2,"tr":"Bakara","count":286},{"no":3,"tr":"Âl-i İmrân","count":200},{"no":4,"tr":"Nisâ","count":176},{"no":5,"tr":"Mâide","count":120},{"no":6,"tr":"En'âm","count":165},{"no":7,"tr":"A'râf","count":206},{"no":8,"tr":"Enfâl","count":75},{"no":9,"tr":"Tevbe","count":129},{"no":10,"tr":"Yûnus","count":109},{"no":11,"tr":"Hûd","count":123},{"no":12,"tr":"Yûsuf","count":111},{"no":13,"tr":"Ra'd","count":43},{"no":14,"tr":"İbrâhîm","count":52},{"no":15,"tr":"Hicr","count":99},{"no":16,"tr":"Nahl","count":128},{"no":17,"tr":"İsrâ","count":111},{"no":18,"tr":"Kehf","count":110},{"no":19,"tr":"Meryem","count":98},{"no":20,"tr":"Tâhâ","count":135},{"no":21,"tr":"Enbiyâ","count":112},{"no":22,"tr":"Hac","count":78},{"no":23,"tr":"Mü'minûn","count":118},{"no":24,"tr":"Nûr","count":64},{"no":25,"tr":"Furkān","count":77},{"no":26,"tr":"Şuarâ","count":227},{"no":27,"tr":"Neml","count":93},{"no":28,"tr":"Kasas","count":88},{"no":29,"tr":"Ankebût","count":69},{"no":30,"tr":"Rûm","count":60},{"no":31,"tr":"Lokmân","count":34},{"no":32,"tr":"Secde","count":30},{"no":33,"tr":"Ahzâb","count":73},{"no":34,"tr":"Sebe'","count":54},{"no":35,"tr":"Fâtır","count":45},{"no":36,"tr":"Yâsîn","count":83},{"no":37,"tr":"Sâffât","count":182},{"no":38,"tr":"Sâd","count":88},{"no":39,"tr":"Zümer","count":75},{"no":40,"tr":"Mü'min (Gâfir)","count":85},{"no":41,"tr":"Fussilet","count":54},{"no":42,"tr":"Şûrâ","count":53},{"no":43,"tr":"Zuhruf","count":89},{"no":44,"tr":"Duhân","count":59},{"no":45,"tr":"Câsiye","count":37},{"no":46,"tr":"Ahkāf","count":35},{"no":47,"tr":"Muhammed","count":38},{"no":48,"tr":"Fetih","count":29},{"no":49,"tr":"Hucurât","count":18},{"no":50,"tr":"Kāf","count":45},{"no":51,"tr":"Zâriyât","count":60},{"no":52,"tr":"Tûr","count":49},{"no":53,"tr":"Necm","count":62},{"no":54,"tr":"Kamer","count":55},{"no":55,"tr":"Rahmân","count":78},{"no":56,"tr":"Vâkıa","count":96},{"no":57,"tr":"Hadîd","count":29},{"no":58,"tr":"Mücâdele","count":22},{"no":59,"tr":"Haşr","count":24},{"no":60,"tr":"Mümtehine","count":13},{"no":61,"tr":"Saff","count":14},{"no":62,"tr":"Cum'a","count":11},{"no":63,"tr":"Münâfikûn","count":11},{"no":64,"tr":"Tegābün","count":18},{"no":65,"tr":"Talâk","count":12},{"no":66,"tr":"Tahrîm","count":12},{"no":67,"tr":"Mülk","count":30},{"no":68,"tr":"Kalem","count":52},{"no":69,"tr":"Hâkka","count":52},{"no":70,"tr":"Meâric","count":44},{"no":71,"tr":"Nûh","count":28},{"no":72,"tr":"Cin","count":28},{"no":73,"tr":"Müzzemmil","count":20},{"no":74,"tr":"Müddessir","count":56},{"no":75,"tr":"Kıyâme","count":40},{"no":76,"tr":"İnsân","count":31},{"no":77,"tr":"Mürselât","count":50},{"no":78,"tr":"Nebe'","count":40},{"no":79,"tr":"Nâziât","count":46},{"no":80,"tr":"Abese","count":42},{"no":81,"tr":"Tekvîr","count":29},{"no":82,"tr":"İnfitâr","count":19},{"no":83,"tr":"Mutaffifîn","count":36},{"no":84,"tr":"İnşikāk","count":25},{"no":85,"tr":"Bürûc","count":22},{"no":86,"tr":"Târık","count":17},{"no":87,"tr":"A'lâ","count":19},{"no":88,"tr":"Gāşiye","count":26},{"no":89,"tr":"Fecr","count":30},{"no":90,"tr":"Beled","count":20},{"no":91,"tr":"Şems","count":15},{"no":92,"tr":"Leyl","count":21},{"no":93,"tr":"Duhâ","count":11},{"no":94,"tr":"İnşirâh","count":8},{"no":95,"tr":"Tîn","count":8},{"no":96,"tr":"Alak","count":19},{"no":97,"tr":"Kadr","count":5},{"no":98,"tr":"Beyyine","count":8},{"no":99,"tr":"Zilzâl","count":8},{"no":100,"tr":"Âdiyât","count":11},{"no":101,"tr":"Kāria","count":11},{"no":102,"tr":"Tekâsür","count":8},{"no":103,"tr":"Asr","count":3},{"no":104,"tr":"Hümeze","count":9},{"no":105,"tr":"Fîl","count":5},{"no":106,"tr":"Kureyş","count":4},{"no":107,"tr":"Mâûn","count":7},{"no":108,"tr":"Kevser","count":3},{"no":109,"tr":"Kâfirûn","count":6},{"no":110,"tr":"Nasr","count":3},{"no":111,"tr":"Mesed (Tebbet)","count":5},{"no":112,"tr":"İhlâs","count":4},{"no":113,"tr":"Felak","count":5},{"no":114,"tr":"Nâs","count":6}] };
// OTOMATİK ÜRETİLDİ: cloudflare/mubarek-gunler-olustur.py
const MUBAREK_TAKVIM = {"kaynak":"Diyanet İşleri Başkanlığı dinî günler listesi","tarihler":[{"gun":"ucaylar","tarih":"2026-12-10"},{"gun":"regaib","tarih":"2026-12-10"},{"gun":"mirac","tarih":"2027-01-04"},{"gun":"berat","tarih":"2027-01-22"},{"gun":"ramazan","tarih":"2027-02-08"},{"gun":"kadir","tarih":"2027-03-05"},{"gun":"ramazanArefe","tarih":"2027-03-08"},{"gun":"ramazanBayrami","tarih":"2027-03-09"},{"gun":"kurbanArefe","tarih":"2027-05-15"},{"gun":"kurbanBayrami","tarih":"2027-05-16"},{"gun":"hicriYilbasi","tarih":"2027-06-06"},{"gun":"asure","tarih":"2027-06-15"},{"gun":"mevlid","tarih":"2027-08-13"},{"gun":"ucaylar","tarih":"2027-11-29"},{"gun":"regaib","tarih":"2027-12-02"},{"gun":"mirac","tarih":"2027-12-24"},{"gun":"berat","tarih":"2028-01-11"},{"gun":"ramazan","tarih":"2028-01-28"},{"gun":"kadir","tarih":"2028-02-22"},{"gun":"ramazanArefe","tarih":"2028-02-25"},{"gun":"ramazanBayrami","tarih":"2028-02-26"},{"gun":"kurbanArefe","tarih":"2028-05-04"},{"gun":"kurbanBayrami","tarih":"2028-05-05"},{"gun":"hicriYilbasi","tarih":"2028-05-25"},{"gun":"asure","tarih":"2028-06-03"},{"gun":"mevlid","tarih":"2028-08-02"},{"gun":"ucaylar","tarih":"2028-11-18"},{"gun":"regaib","tarih":"2028-11-23"},{"gun":"mirac","tarih":"2028-12-13"},{"gun":"berat","tarih":"2028-12-30"}],"gunler":{"ucaylar":{"ad":"Üç Ayların Başlangıcı","tur":"gun","not":"Receb-i Şerîf ayının ilk günü. Receb, Şa'bân ve Ramazân aylarından oluşan Üç Aylar başlar.","bolumler":[{"baslik":"Receb-i Şerîf'e giriş","vird":27,"ogeler":[{"i":7,"t":"Receb-i Şerîfe giriş duâsı."},{"i":8,"t":"Receb-i Şerîf ayının ilk gece duâsı."}]},{"baslik":"Ay başında yapılacak vazîfeler","vird":27,"ogeler":[{"i":0,"t":"Hayırlara nâiliyet, şerlerden emniyet, şifâ ve rızık bereketi için hicrî ayın başında yapılacak mühim vazîfeler."},{"i":1,"t":"Yeni ay görüldüğünde okunacak Lafza-i Celâl zikri."},{"i":2,"t":"Ayın başında okunacak Erba'în-i İdrîsiyyeden otuz dördüncü ism-i şerîf."},{"i":4,"t":"Bol rızıklara nâil olmak için Hicrî ayın başında Fâtiha sûresi okumak."}]},{"baslik":"İlk gecenin namazları","vird":27,"ogeler":[{"i":20,"t":"Receb ayının ilk gecesi akşam ile yatsı arasında kılanlar için can, mal, âile, evlât, dîn, dünyâ ve âhiret husûsunda koruma vaad edilen yirmi rekatlik namaz."},{"i":21,"t":"Receb-i Şerîf'in ilk gecesinin fazîletleri namazları."},{"i":23,"t":"Receb-i Şerîf'in ilk gecesinde bütün günahların mağfireti için yatsıdan sonra kılınacak iki rekâtlık namaz."},{"i":26,"t":"Receb-i Şerif'in ilk üç gecesinin namazları."}]},{"baslik":"Receb ayının zikir ve istiğfârları","vird":27,"ogeler":[{"i":11,"t":"Receb-i Şerîf ayının her on gününün zikirleri."},{"i":12,"t":"Receb-i Şerîf'in bâzı fazîletli zikirleri."},{"i":14,"t":"Receb-i Şerîf'te istiğfâr."},{"i":15,"t":"Receb-i Şerîf'in her gecesinde okunacak Bütün tehlikelerden hırz ve emân olan istiğfarlar."}]}]},"regaib":{"ad":"Regâib Kandili","tur":"kandil","not":"Receb-i Şerîf'in ilk cuma gecesi.","bolumler":[{"baslik":"Regâib gecesi","vird":27,"ogeler":[{"i":27,"t":"Receb-i Şerîf ayının ilk cumâ gecesi kılınacak Reğâib namazı."},{"i":28,"t":"Receb-i Şerîf ayının ilk perşembesini oruçlu geçirerek cumâ gecesi kılınacak bir namaz."}]},{"baslik":"İlk cuma günü","vird":27,"ogeler":[{"i":29,"t":"Receb-i Şerîf ayının ilk cumâ günü namazı."}]}]},"mirac":{"ad":"Mi'râc Kandili","tur":"kandil","not":"Receb-i Şerîf'in yirmi yedinci gecesi.","bolumler":[{"baslik":"Mi'râc gecesi ve günü","vird":27,"ogeler":[{"i":32,"t":"Receb-i Şerîf'in yirmi yedinci (Mi'râc) gecesinde kılınacak fazîletli namazlar."},{"i":33,"t":"Receb-i Şerîf'in yirmi yedinci (Mi'râc) günü kılınacak namaz."}]}]},"berat":{"ad":"Berât Kandili","tur":"kandil","not":"Şa'bân-ı Şerîf'in on beşinci gecesi.","bolumler":[{"baslik":"Berât gecesi namazları","vird":28,"ogeler":[{"i":29,"t":"Bir sene boyunca hayırlı kaderler yazılması, ömrün uzayıp o sene ölümden korunulması, rızka bereket hâsıl olup insanlara muhtâc olunmaması için yapılacaklar."},{"i":30,"t":"(E58) Berâat gecesinin fazîletleri ve kılınacak namazları."},{"i":31,"t":"(Berâat gecesi) (Üzerinde kul hakkı olanların hak sâhiplerini Allâh-u Te'âlâ'nın mahşerde râzı etmesi için kılınacak) İrzâü'l-Husûm (Hasım (düşman)ları râzı etme) namazı."}]},{"baslik":"Berât gecesi duâları","vird":28,"ogeler":[{"i":32,"t":"Berâat gecesi okunması yetmiş bin meleğin istiğfârına ve mağfirete nâiliyet gibi birçok fazîletleri olan Duhân Sûresi."},{"i":33,"t":"Berâat gecesi'nde hayırlı kazâ ve kader için okunacak duâ."},{"i":34,"t":"Berâat gecesinde bazı meşâyıhın duâları."},{"i":35,"t":"Berâat gecesinin fazîletleri ve yapılacak bazı amelleri."},{"i":36,"t":"Berâat gecesinde salât-ü selâm."}]},{"baslik":"Berât günü","vird":28,"ogeler":[{"i":37,"t":"Berâat gününün fazîletleri ve yapılacak bazı amelleri."}]},{"baslik":"Berât gecesine kadar okunacak","vird":28,"ogeler":[{"i":10,"t":"Hâcetlerin husûlü için Şa'bân-ı Şerîf'in ilk gecesi okunacak ve ilk gecesinden başlanıp Berâat gecesi'ne kadar her gece okunacak âyet-i kerîmeler."}]}]},"ramazan":{"ad":"Ramazân-ı Şerîf'in Başlangıcı","tur":"gun","not":"İlk oruç bu gün tutulur; ilk terâvîh bir önceki akşam kılınır.","bolumler":[{"baslik":"İftâr ve terâvîh","vird":29,"ogeler":[{"i":8,"t":"Orucun ve terâvîhin kabûlü için iftârdan önce Kadr Sûresi okumak."},{"i":9,"t":"Ramazân-ı Şerîf'te okunacak iftâr duâları."},{"i":14,"t":"Terâvîh namazı ve zikirleri."}]},{"baslik":"Ramazân'da zikir ve istiğfâr","vird":29,"ogeler":[{"i":7,"t":"Ramazân-ı Şerîf'te duâ."},{"i":11,"t":"Ramazân-ı Şerîf'te zikir."},{"i":12,"t":"Ramazân-ı Şerîf'te istiğfâr."},{"i":13,"t":"Ramazân-ı Şerîf'te çok yapılması emredilen dört zikir."}]},{"baslik":"İlk gece ve gün namazları","vird":29,"ogeler":[{"i":27,"t":"Ramazân-ı Şerîf'in ilk gece ve gün namazları."}]},{"baslik":"Hatim ve mukâbele","vird":29,"ogeler":[{"i":17,"t":"Ramazân-ı Şerîf'te Kur'ân-ı Kerîm hatmi ve mukâbele."}]}]},"kadir":{"ad":"Kadir Gecesi","tur":"kandil","not":"Ramazân-ı Şerîf'in yirmi yedinci gecesi.","bolumler":[{"baslik":"Kadir gecesinin amelleri","vird":29,"ogeler":[{"i":35,"t":"Kadir gecesi hangi gecedir?"},{"i":36,"t":"Kadir Gecesi duâları."},{"i":37,"t":"Kadir gecesi namazları."}]},{"baslik":"Yirmi yedinci gece namazı","vird":29,"ogeler":[{"i":32,"t":"Yirmi yedinci gece namazı."}]}]},"ramazanArefe":{"ad":"Ramazân Bayramı Arefesi","tur":"gun","not":"Bu akşam Bayram gecesidir.","bolumler":[{"baslik":"Bayram gecesinin amelleri (bu akşam)","vird":30,"ogeler":[{"i":9,"t":"Ramazân Bayramı gecesi okunacak tekbirler."},{"i":10,"t":"Ramazân Bayramı gecesi'nin fazîletli namazları."},{"i":11,"t":"Bayram gecesi okunacak bir duâ."}]},{"baslik":"Ramazân'ın vedâsı ve son gece","vird":29,"ogeler":[{"i":26,"t":"Ramazân-ı Şerîf'in vedası."},{"i":34,"t":"Ramazân-ı Şerîf'in otuzuncu (veyâ son) gece namazları."}]}]},"ramazanBayrami":{"ad":"Ramazân Bayramı","tur":"gun","not":"Bayramın birinci günü.","bolumler":[{"baslik":"Bayram sabahı ve namazı","vird":30,"ogeler":[{"i":12,"t":"Bayram sabahında yapılacak vazîfeler."},{"i":13,"t":"Bayram günü sabah namazından sonra istiğfâr etmek."},{"i":14,"t":"Bayram namazından önce okunacak zikirler."},{"i":15,"t":"İki Bayramda Rasûlüllâh (ﷺ)in okuduğu mühim bir duâ."}]},{"baslik":"Bayram gününün namaz ve duâları","vird":30,"ogeler":[{"i":16,"t":"Ramazân Bayramı gününün fazîletli namazları."},{"i":18,"t":"Ömer ibnü Abdilazîz (Radıyallâhu Anh) Hazretleri'nin Ramazân Bayramı günü mescidde namazı bitirince okuduğu bir duâ."},{"i":19,"t":"Müslümanların ölmüşlerinin kabirlerine bin nur girdirecek zikir."},{"i":20,"t":"İki Bayram günlerinde okunacak enbiyâ duâları."},{"i":21,"t":"Nebî (ﷺ)in ashâbı'nın bayram tebrîk duâsı."}]}]},"kurbanArefe":{"ad":"Arefe Günü","tur":"gun","not":"Kurban Bayramı arefesi. Arefe gecesi bir önceki akşam, Bayram gecesi bu akşamdır. Teşrîk tekbirleri bu sabah başlar.","bolumler":[{"baslik":"Arefe gecesi (önceki akşam)","vird":32,"ogeler":[{"i":17,"t":"Arefe gecesinin duâları."},{"i":18,"t":"Arefe gecesi namazları."}]},{"baslik":"Arefe günü","vird":32,"ogeler":[{"i":19,"t":"Arefe sabahı, sabah namazından sonra başlayıp, bayramın son günü ikindi namazından sonra bitecek teşrîk tekbirleri."},{"i":20,"t":"Arefe gününün fazîletli zikir ve duâları."},{"i":21,"t":"Arefe gününün namazları."},{"i":23,"t":"Arefe günü okuyanın duâlarını kabûl ettirecek ve bütün hacılara dahî şefâat etme salâhiyeti kazandıracak zikirler."},{"i":24,"t":"Arefe günü Rasûlüllâh (ﷺ)in ve sahâbe-i kirâmın okuduğu bâzı duâlar."}]},{"baslik":"Kurban Bayramı gecesi (bu akşam)","vird":32,"ogeler":[{"i":25,"t":"Kurban Bayramı gecesi'nin fazîletli namazları."}]}]},"kurbanBayrami":{"ad":"Kurban Bayramı","tur":"gun","not":"Bayramın birinci günü.","bolumler":[{"baslik":"Bayram sabahı ve namazı","vird":32,"ogeler":[{"i":26,"t":"Bayram sabahında yapılacak vazîfeler."},{"i":27,"t":"Kurban kesilinceye kadar bir şey yiyip içmemenin fazîleti."},{"i":28,"t":"Bayram günü sabah namazından sonra istiğfâr etmek."},{"i":29,"t":"Bayram namazından önce okunacak zikirler."},{"i":30,"t":"İki Bayramda Rasûlüllâh (ﷺ)in okuduğu mühim bir duâ."}]},{"baslik":"Bayram gününün namaz ve duâları","vird":32,"ogeler":[{"i":31,"t":"Kurban Bayramı gününün fazîletli namazları."},{"i":33,"t":"Müslümanların ölmüşlerinin kabirlerine bin nur girdirecek zikir."},{"i":34,"t":"İki Bayram günlerinde okunacak enbiyâ duâları."},{"i":35,"t":"Nebî (ﷺ)in ashâbı'nın bayram tebrîk duâsı."}]}]},"hicriYilbasi":{"ad":"Hicrî Yılbaşı","tur":"gun","not":"Muharrem ayının ilk günü. Sene sonu duâ ve namazı bir önceki gün yapılır.","bolumler":[{"baslik":"Sene sonu ve başı","vird":21,"ogeler":[{"i":8,"t":"Hicrî sene sonu ve başı duâları."},{"i":9,"t":"Sene sonunda okunacak saâdet duâsı."},{"i":10,"t":"Hızır (Aleyhisselâm)ın yeni yıl duâsı."},{"i":15,"t":"Sene sonu namazı."},{"i":16,"t":"Sene başı namazı."}]},{"baslik":"Muharrem'in ilk gece ve günü","vird":21,"ogeler":[{"i":7,"t":"Muharrem'in ilk günü yapılacaklar."},{"i":11,"t":"Muharrem ayının evvelinde okunması çok fazîletli olan duâ."},{"i":12,"t":"Bir yıl boyunca şeytandan korunmak için Muharrem'in ilk on günü okunacak duâ."},{"i":17,"t":"Muharrem ayı ilk gece namazları."},{"i":18,"t":"Muharrem ayı ilk gün namazları."}]}]},"asure":{"ad":"Âşûrâ Günü","tur":"gun","not":"Muharrem'in onuncu günü. Âşûrâ gecesi bir önceki akşamdır.","bolumler":[{"baslik":"Âşûrâ gecesi (önceki akşam)","vird":21,"ogeler":[{"i":19,"t":"Âşûrâ gecesi namazları."},{"i":20,"t":"Sene boyunca bütün kötülüklerden korunmak için Âşûrâ gecesi yapılacaklar."}]},{"baslik":"Âşûrâ günü","vird":21,"ogeler":[{"i":21,"t":"Bir senelik kaçırılan amellerin telafisi için Âşûrâ günü sâlih ameller işlemek."},{"i":22,"t":"Âşûrâ günü namazları."},{"i":24,"t":"Âşûrâ günü okunacak duâlar."},{"i":25,"t":"Âşûrâ günü, imkân dâhilinde şu yirmi beş haslet (fazîletli amel) işlenir."}]},{"baslik":"Muharrem orucu","vird":21,"ogeler":[{"i":26,"t":"Muharrem ayı oruçları."}]}]},"mevlid":{"ad":"Mevlid Kandili","tur":"kandil","not":"Rebîulevvel'in on ikinci gecesi. Kitapta bu gece için ayrı bir bölüm yoktur; Rebîulevvel ayının amelleri aşağıdadır.","bolumler":[{"baslik":"Rebîulevvel ayının amelleri","vird":23,"ogeler":[{"i":7,"t":"Bütün senenin bolluk ve bereket içerisinde geçmesi için Rabi'ulevvel ayının başında okunacak çok fazîletli bir duâ."},{"i":8,"t":"Rabîulevvel ayının zikirleri."},{"i":9,"t":"Rabîulevvel ayı ilk gece namazı."}]}]}}};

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

const GUVENLIK = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https:; connect-src 'self' https://ses.evradimahmudiyye.com https://cloudflareinsights.com https://formspree.io; frame-src https://challenges.cloudflare.com; media-src 'self' https://everyayah.com blob:; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://formspree.io; frame-ancestors 'self'; upgrade-insecure-requests",
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=(self), payment=(), usb=(), interest-cohort=()",
  "Strict-Transport-Security": "max-age=31536000"
};
const SAYFA = /^\/(hakkinda|kuran|evrad|gunluk|haftalik|aylik|muhtelif|yazilar|resimler|sohbet|profil|uye|favoriler|kaynakca|iletisim|uygulama|gizlilik|mubarek-gunler|kaza|aliskanlik|ozet|ramazan|hatim-halkasi)(\/|$)/;

export default {
  async fetch(istek, env) {
    const url = new URL(istek.url);
    if (!['GET', 'HEAD'].includes(istek.method) || !SAYFA.test(url.pathname)) return env.ASSETS.fetch(istek);
    try {
      const yanit = await env.ASSETS.fetch(new Request(new URL('/', url), { headers: istek.headers }));
      if (!yanit.ok || !(yanit.headers.get('content-type') || '').includes('text/html')) return env.ASSETS.fetch(istek);
      let yol = url.pathname.replace(/^\/+|\/+$/g, '');
      try { yol = decodeURIComponent(yol); } catch (e) {}
      const b = sayfaBilgisi(yol);
      const adres = 'https://evradimahmudiyye.com' + url.pathname.replace(/\/+$/, '');
      const icerik = (deger)=> ({ element(e) { e.setAttribute('content', deger); } });
      const donusmus = new HTMLRewriter()
        .on('title', { element(e) { e.setInnerContent(b.baslik); } })
        .on('meta[name="description"]', icerik(b.aciklama))
        .on('meta[property="og:title"]', icerik(b.baslik))
        .on('meta[property="og:description"]', icerik(b.aciklama))
        .on('meta[property="og:url"]', icerik(adres))
        .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', adres); } })
        .transform(yanit);
      const h = new Headers(donusmus.headers);
      for (const [k, v] of Object.entries(GUVENLIK)) h.set(k, v);
      h.set('Content-Type', 'text/html; charset=utf-8');
      h.delete('ETag'); h.delete('Content-Length');
      return new Response(donusmus.body, { status: 200, headers: h });
    } catch (e) {
      return env.ASSETS.fetch(istek);
    }
  }
};
