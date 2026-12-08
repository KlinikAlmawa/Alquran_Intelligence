// Authentic Classical Metadata: Urutan Turunnya Wahyu (berdasarkan riwayat Ibnu Abbas & Jabir bin Zaid dalam Al-Itqan fi Ulum Al-Qur'an karya Imam As-Suyuthi)
// Catatan Ilmiah: Para ulama berbeda pendapat tentang sebagian urutan surah; urutan ini adalah daftar masyhur yang dirujuk mayoritas literatur Ulumul Qur'an.

export const REVELATION_ORDER_MAP: Record<number, number> = {
  96: 1, 68: 2, 73: 3, 74: 4, 1: 5, 111: 6, 81: 7, 87: 8, 92: 9, 89: 10,
  93: 11, 94: 12, 103: 13, 100: 14, 108: 15, 102: 16, 107: 17, 109: 18, 105: 19, 113: 20,
  114: 21, 112: 22, 53: 23, 80: 24, 97: 25, 91: 26, 85: 27, 95: 28, 106: 29, 101: 30,
  75: 31, 104: 32, 77: 33, 50: 34, 90: 35, 86: 36, 54: 37, 38: 38, 7: 39, 72: 40,
  36: 41, 25: 42, 35: 43, 19: 44, 20: 45, 56: 46, 26: 47, 27: 48, 28: 49, 17: 50,
  10: 51, 11: 52, 12: 53, 15: 54, 6: 55, 37: 56, 31: 57, 34: 58, 39: 59, 40: 60,
  41: 61, 42: 62, 43: 63, 44: 64, 45: 65, 46: 66, 51: 67, 88: 68, 18: 69, 16: 70,
  71: 71, 14: 72, 21: 73, 23: 74, 32: 75, 52: 76, 67: 77, 69: 78, 70: 79, 78: 80,
  79: 81, 82: 82, 84: 83, 30: 84, 29: 85, 83: 86, 2: 87, 8: 88, 3: 89, 33: 90,
  60: 91, 4: 92, 99: 93, 57: 94, 47: 95, 13: 96, 55: 97, 76: 98, 65: 99, 98: 100,
  59: 101, 24: 102, 22: 103, 63: 104, 58: 105, 49: 106, 66: 107, 64: 108, 61: 109, 62: 110,
  48: 111, 5: 112, 9: 113, 110: 114,
};

export interface SurahCuratedDetail {
  namingBackground: string;
  mainThemes: string[];
  relationPrev: string;
  relationNext: string;
  virtuesHadith: Array<{
    text: string;
    narrator: string;
    source: string;
    grade: string;
  }>;
}

export const SURAH_CURATED_DETAILS: Record<number, SurahCuratedDetail> = {
  1: {
    namingBackground:
      'Dinamakan Al-Fatihah (Pembukaan) karena menjadi pembuka mushaf Al-Qur\'an secara tertulis dan pembuka bacaan dalam shalat. Juga dikenal sebagai Ummul Qur\'an (Induk Al-Qur\'an) dan As-Sab\'ul Matsani (Tujuh Ayat yang Diulang-ulang) merujuk pada QS. Al-Hijr: 87.',
    mainThemes: ['Tauhid Rububiyah & Uluhiyah', 'Ibadah & Isti\'anah', 'Permohonan Hidayah', 'Jalan Orang Beriman vs Murka & Sesat'],
    relationPrev: 'Merupakan surah pembuka mushaf; berisi doa hidayah menuju jalan yang lurus.',
    relationNext: 'Surah Al-Baqarah hadir sebagai jawaban langsung atas doa "Ihdinash-shirathal mustaqim" pada Al-Fatihah melalui ayat pembuka "Dzalikal kitabu la raiba fih, hudal lil muttaqin".',
    virtuesHadith: [
      {
        text: 'Demi Dzat yang jiwaku berada di tangan-Nya, tidak diturunkan dalam Taurat, Injil, Zabur, maupun Al-Qur\'an surah yang semisal dengannya; ia adalah As-Sab\'ul Matsani dan Al-Qur\'anul \'Azhim yang diberikan kepadaku.',
        narrator: 'Abu Hurairah & Ubay bin Ka\'ab radhiyallahu \'anhuma',
        source: 'Shahih Al-Bukhari no. 4474, Sunan At-Tirmidzi no. 2875',
        grade: 'Shahih',
      },
    ],
  },
  2: {
    namingBackground:
      'Dinamakan Al-Baqarah (Sapi Betina) karena memuat kisah perintah Allah kepada Bani Israil untuk menyembelih sapi betina sebagai ujian ketaatan dan pembuktian pembunuhan (ayat 67–73).',
    mainThemes: ['Klasifikasi Manusia: Mukmin, Kafir, Munafik', 'Kisah Penciptaan Adam & Khilafah', 'Sejarah Bani Israil', 'Syariat Puasa, Haji, Muamalah, & Ayat Kursi'],
    relationPrev: 'Menjawab permohonan hidayah pada akhir QS. Al-Fatihah dengan menegaskan Al-Qur\'an sebagai petunjuk bagi orang bertakwa.',
    relationNext: 'Diikuti oleh QS. Ali \'Imran; keduanya dijuluki Az-Zahrawain (dua cahaya) yang saling melengkapi dalam penetapan akidah tauhid, hukum syariat, dan dialog dengan Ahlul Kitab.',
    virtuesHadith: [
      {
        text: 'Jangan jadikan rumah kalian seperti kuburan; sesungguhnya setan lari dari rumah yang dibacakan di dalamnya Surah Al-Baqarah.',
        narrator: 'Abu Hurairah radhiyallahu \'anhu',
        source: 'Shahih Muslim no. 780',
        grade: 'Shahih',
      },
      {
        text: 'Barang siapa membaca dua ayat terakhir Surah Al-Baqarah pada malam hari, maka keduanya telah mencukupinya.',
        narrator: 'Abu Mas\'ud Al-Anshari radhiyallahu \'anhu',
        source: 'Shahih Al-Bukhari no. 5009, Shahih Muslim no. 808',
        grade: 'Shahih',
      },
    ],
  },
  3: {
    namingBackground:
      'Dinamakan Ali \'Imran (Keluarga \'Imran) karena mengisahkan keutamaan keluarga \'Imran, kelahiran Maryam, Nabi Yahya, serta kelahiran mukjizat Nabi Isa \'alaihissalam.',
    mainThemes: ['Muhkam & Mutasyabih', 'Dialog Teologis dengan Ahlul Kitab', 'Pelajaran Perang Uhud', 'Keteguhan Komunitas Mukmin'],
    relationPrev: 'Melanjutkan tema dialog dengan Bani Israil pada Al-Baqarah dengan memperluas pembahasan terhadap kaum Nasrani Najran dan kisah keluarga \'Imran.',
    relationNext: 'Akhiran Ali \'Imran memerintahkan takwa dan kesabaran sosial; pembukaan An-Nisa langsung memerintahkan takwa dalam menjaga hak keluarga dan anak yatim.',
    virtuesHadith: [
      {
        text: 'Bacalah Az-Zahrawain, yaitu Surah Al-Baqarah dan Ali \'Imran, karena keduanya akan datang pada hari kiamat bagaikan dua awan atau dua naungan yang membela pembacanya.',
        narrator: 'Abu Umamah Al-Bahili radhiyallahu \'anhu',
        source: 'Shahih Muslim no. 804',
        grade: 'Shahih',
      },
    ],
  },
  18: {
    namingBackground:
      'Dinamakan Al-Kahfi (Gua) karena memuat kisah heroik para pemuda beriman (Ashabul Kahfi) yang berlindung di dalam gua demi mempertahankan akidah tauhid.',
    mainThemes: ['Fitnah Agama (Ashabul Kahfi)', 'Fitnah Harta (Pemilik Dua Kebun)', 'Fitnah Ilmu (Nabi Musa & Khidir)', 'Fitnah Kekuasaan (Dzulqarnain)'],
    relationPrev: 'Penutup Al-Isra menegaskan tasbih dan kemuliaan Al-Qur\'an; pembuka Al-Kahfi melanjutkan dengan tahmid atas diturunkannya Al-Kitab yang lurus.',
    relationNext: 'Al-Kahfi memuat kisah-kisah ajaib yang menjadi ujian kenabian, disusul QS. Maryam yang juga mengisahkan keajaiban kelahiran Yahya dan Isa \'alaihimassalam.',
    virtuesHadith: [
      {
        text: 'Barang siapa menghafal sepuluh ayat pertama Surah Al-Kahfi, maka ia terlindungi dari fitnah Dajjal.',
        narrator: 'Abu Darda radhiyallahu \'anhu',
        source: 'Shahih Muslim no. 809',
        grade: 'Shahih',
      },
    ],
  },
  36: {
    namingBackground:
      'Dinamakan Yasin sesuai huruf muqaththa\'ah (Ya-Sin) yang membuka surah ini.',
    mainThemes: ['Kebenaran Risalah Nabi Muhammad ﷺ', 'Kisah Penduduk Negeri & Pembela Rasul', 'Tanda Kekuasaan Allah di Alam Semesta', 'Hari Kebangkitan'],
    relationPrev: 'Penutup QS. Fathir menegaskan kepastian janji Allah dan kebangkitan; Yasin membukanya dengan sumpah atas Al-Qur\'an al-Hakim yang meneguhkan risalah.',
    relationNext: 'Yasin memaparkan bukti kekuasaan Allah pada penciptaan langit dan bumi, lalu Ash-Shaffat memerinci barisan malaikat dan tauhid secara lebih luas.',
    virtuesHadith: [
      {
        text: 'Catatan Ilmiah: Beberapa hadis tentang keutamaan khusus membaca Yasin (seperti "Yasin adalah jantung Al-Qur\'an" riwayat At-Tirmidzi no. 2887) dinilai dha\'if oleh mayoritas muhadditsin seperti Ad-Daraquthni dan Al-Albani. Keutamaan membacanya tetap masuk dalam keumuman pahala membaca Al-Qur\'an (HR. At-Tirmidzi no. 2910).',
        narrator: 'Analisis Sanad Muhadditsin',
        source: 'Sunan At-Tirmidzi & Silsilah Al-Ahadits Adh-Dha\'ifah',
        grade: 'Catatan Kritis Hadis',
      },
    ],
  },
  67: {
    namingBackground:
      'Dinamakan Al-Mulk (Kerajaan) dari ayat pertama "Tabarakalladzi biyadihil mulk", menegaskan kedaulatan mutlak Allah atas kehidupan, kematian, dan alam semesta.',
    mainThemes: ['Kesempurnaan Ciptaan Tujuh Langit', 'Hikmah Ujian Hidup & Mati', 'Ancaman bagi Pengingkar Hari Akhir', 'Rezeki & Tawakal'],
    relationPrev: 'Penutup At-Tahrim menampilkan teladan wanita mukminah dan kafir; Al-Mulk memperluas perspektif pada kedaulatan Allah atas seluruh makhluk.',
    relationNext: 'Diikuti oleh QS. Al-Qalam yang membela kedudukan akhlak Rasulullah ﷺ terhadap tuduhan kaum musyrikin.',
    virtuesHadith: [
      {
        text: 'Ada satu surah dalam Al-Qur\'an berjumlah tiga puluh ayat yang memberi syafaat bagi pembacanya hingga ia diampuni, yaitu Tabarakalladzi biyadihil mulk.',
        narrator: 'Abu Hurairah radhiyallahu \'anhu',
        source: 'Sunan Abu Dawud no. 1400, Sunan At-Tirmidzi no. 2891',
        grade: 'Hasan Shahih',
      },
    ],
  },
  96: {
    namingBackground:
      'Dinamakan Al-\'Alaq (Segumpal Darah) karena ayat kedua menyebut proses awal penciptaan manusia dari \'alaq, sekaligus surah dengan wahyu pertama (ayat 1–5).',
    mainThemes: ['Perintah Membaca & Ilmu Pengetahuan', 'Penciptaan Manusia dari \'Alaq', 'Sifat Melampaui Batas karena Merasa Cukup', 'Sujud & Mendekatkan Diri kepada Allah'],
    relationPrev: 'Penutup At-Tin menyebut penciptaan manusia dalam bentuk terbaik; Al-\'Alaq menjelaskan asal mula penciptaan itu serta kemuliaan ilmu melalui qalam.',
    relationNext: 'Al-\'Alaq berisi wahyu pertama yang diturunkan di Gua Hira; QS. Al-Qadr berikutnya mengabadikan malam kemuliaan turunnya Al-Qur\'an.',
    virtuesHadith: [
      {
        text: 'Hadis shahih tentang turunnya 5 ayat pertama QS. Al-\'Alaq di Gua Hira sebagai permulaan wahyu kenabian.',
        narrator: 'Aisyah Ummul Mukminin radhiyallahu \'anha',
        source: 'Shahih Al-Bukhari no. 3, Shahih Muslim no. 160',
        grade: 'Shahih',
      },
    ],
  },
  112: {
    namingBackground:
      'Dinamakan Al-Ikhlas (Memurnikan Keesaan Allah) karena seluruh isinya memurnikan tauhid dan menyucikan Allah dari sekutu, anak, dan keserupaan dengan makhluk.',
    mainThemes: ['Keesaan Mutlak (Ahad)', 'Allah Tempat Bergantung (Ash-Shamad)', 'Penafian Keturunan & Sekutu'],
    relationPrev: 'QS. Al-Lahab membantah kesombongan harta dan nasab Abu Lahab; Al-Ikhlas menegaskan bahwa kemuliaan sejati hanya milik Allah Yang Maha Esa.',
    relationNext: 'Setelah memurnikan tauhid dalam Al-Ikhlas, dua surah penutup (Al-Falaq & An-Nas) mengajarkan permohonan perlindungan hanya kepada Allah dari segala keburukan.',
    virtuesHadith: [
      {
        text: 'Demi Dzat yang jiwaku di tangan-Nya, sesungguhnya ia (Surah Al-Ikhlas) sebanding dengan sepertiga Al-Qur\'an.',
        narrator: 'Abu Sa\'id Al-Khudri radhiyallahu \'anhu',
        source: 'Shahih Al-Bukhari no. 5013',
        grade: 'Shahih',
      },
    ],
  },
  113: {
    namingBackground:
      'Dinamakan Al-Falaq (Waktu Subuh) dari ayat pertama "Qul a\'udzu birabbil falaq", sebagai bagian dari Al-Mu\'awwidzatain.',
    mainThemes: ['Perlindungan dari Kejahatan Makhluk', 'Perlindungan dari Kegelapan Malam', 'Perlindungan dari Sihir & Hasad'],
    relationPrev: 'Menyusul Al-Ikhlas untuk memohon perlindungan dari kejahatan eksternal dengan berpegang pada Allah Yang Maha Esa.',
    relationNext: 'Berpasangan erat dengan QS. An-Nas: Al-Falaq memohon perlindungan dari kejahatan eksternal, sedangkan An-Nas dari bisikan internal (waswas).',
    virtuesHadith: [
      {
        text: 'Tidakkah engkau lihat ayat-ayat yang diturunkan malam ini yang tidak ada bandingannya? Yaitu Qul a\'udzu birabbil falaq dan Qul a\'udzu birabbinnas.',
        narrator: 'Uqbah bin \'Amir radhiyallahu \'anhu',
        source: 'Shahih Muslim no. 814',
        grade: 'Shahih',
      },
    ],
  },
  114: {
    namingBackground:
      'Dinamakan An-Nas (Manusia) yang berulang lima kali dalam surah ini, menutup seluruh mushaf Al-Qur\'an.',
    mainThemes: ['Rububiyah, Mulkiyah, & Uluhiyah Allah atas Manusia', 'Perlindungan dari Bisikan Jin & Manusia'],
    relationPrev: 'Melengkapi QS. Al-Falaq sebagai kesatuan doa perlindungan (Al-Mu\'awwidzatain).',
    relationNext: 'Menutup mushaf Al-Qur\'an, menciptakan simetri agung dengan pembuka Al-Fatihah: memulai dengan pujian kepada Rabb seluruh alam dan menutup dengan perlindungan kepada Rabb manusia.',
    virtuesHadith: [
      {
        text: 'Nabi ﷺ biasa membaca Al-Ikhlas, Al-Falaq, dan An-Nas lalu meniupkan ke kedua telapak tangan dan mengusapkan ke tubuh menjelang tidur.',
        narrator: 'Aisyah radhiyallahu \'anha',
        source: 'Shahih Al-Bukhari no. 5017',
        grade: 'Shahih',
      },
    ],
  },
};
