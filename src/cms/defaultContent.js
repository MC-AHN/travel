import { packages, testimonials } from '../data.js';

export const defaultPackages = packages;

export const defaultSiteContent = {
  site: {
    name: 'Safar Wisata Madina',
    tagline: 'Safar Wisata Madina, teman perjalanan ibadah dan wisata Anda.',
    whatsapp: '6282375101979',
    phoneDisplay: '+62 823-7510-1979',
    address: 'Jl. Ganjaran No.51, Bernung, Kec. Gedong Tataan, Kabupaten Pesawaran, Lampung 35312, Indonesia',
    openingHours: 'Senin–Sabtu, 07.00–17.00; Minggu tutup',
    logo: '/assets/brand/safar-wisata-madina-logo.png',
    symbol: '/assets/brand/safar-wisata-madina-icon-blue.png',
    backgroundMusic: '/assets/audio/sad-piano-emotional-rain-story-575883.mp3',
    footerNote: 'Konsep rekonstruksi frontend untuk evaluasi desain.'
  },
  welcomePoster: {
    image: '/assets/packages/umrah-awal-musim-lampung-2027-overview.jpeg',
    alt: 'Poster pilihan paket Umrah Awal Musim Lampung Juni dan Juli 2027',
    message: 'Tutup poster untuk memutar musik latar.'
  },
  hero: {
    eyebrow: 'TEMAN PERJALANAN IBADAH ANDA',
    title: 'Umroh mudah,\nhati lebih tenang.',
    description: 'Persiapkan perjalanan menuju Tanah Suci bersama tim yang mendampingi Anda dari proses pendaftaran hingga kembali ke rumah.',
    primaryLabel: 'Jelajahi Paket',
    secondaryLabel: 'Kenali Safar Wisata Madina',
    noteTitle: 'Mendampingi setiap langkah',
    noteDescription: 'Informasi jelas, layanan terarah',
    bottomLeft: 'PERJALANAN PENUH MAKNA',
    bottomRight: 'MAKKAH · MADINAH · DUNIA',
    videos: [
      { video: '/assets/videos/hero-pembimbing.mp4', poster: '/assets/videos/gallery-hero-pembimbing.webp' },
      { video: '/assets/videos/whatsapp-2026-10-27-102806-pembimbing-migdad.mp4', poster: '/assets/videos/gallery-whatsapp-2026-10-27-102806-pembimbing-migdad.webp' },
      { video: '/assets/videos/hero-ibadah.mp4', poster: '/assets/videos/hero-ibadah-poster.webp' },
      { video: '/assets/videos/hero-madinah.mp4', poster: '/assets/videos/hero-madinah-poster.webp' }
    ]
  },
  trust: {
    items: [
      { icon: 'shield', title: 'Legalitas Terverifikasi', description: 'Nomor izin PPIU: 07032300544950005.' },
      { icon: 'book', title: 'Pembimbing Berpengalaman', description: 'Didampingi pembimbing dalam persiapan dan pelaksanaan ibadah.' },
      { icon: 'heart', title: 'Pelayanan Bersahabat', description: 'Pelayanan dan pendampingan yang mengutamakan kebutuhan jamaah.' },
      { icon: 'headset', title: 'Pendampingan Menyeluruh', description: 'Informasi dan bantuan sejak persiapan hingga perjalanan selesai.' }
    ]
  },
  services: {
    eyebrow: 'JELAJAHI LAYANAN',
    title: 'Satu tempat untuk\nmerencanakan perjalanan.',
    description: 'Mulai dari menentukan jenis perjalanan hingga memahami fasilitasnya. Temukan informasi awal yang membantu Anda memilih dengan lebih percaya diri.',
    items: [
      { number: '01', title: 'Umrah', description: 'Pilihan perjalanan dengan durasi, hotel, dan fasilitas yang dapat dibandingkan.', image: 'https://images.unsplash.com/photo-1564769625905-50e93615e769?auto=format&fit=crop&w=1000&q=85', label: 'IBADAH DI TANAH SUCI', href: '#paket' },
      { number: '02', title: 'Haji khusus', description: 'Kenali gambaran program, proses konsultasi, dan dokumen yang perlu dipersiapkan.', image: 'https://images.unsplash.com/photo-1591604129939-f1efa4d9f7fa?auto=format&fit=crop&w=1000&q=85', label: 'PERJALANAN IBADAH', href: '#persiapan' },
      { number: '03', title: 'Wisata halal', description: 'Perjalanan ke destinasi bersejarah dan budaya dengan agenda yang tertata.', image: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=1000&q=85', label: 'JELAJAH DUNIA', href: '#destinasi' },
      { number: '04', title: 'Badal & layanan lain', description: 'Pelajari pilihan layanan tambahan dan konsultasikan kebutuhan secara langsung.', image: 'https://images.unsplash.com/photo-1542816417-0983c9c9ad53?auto=format&fit=crop&w=1000&q=85', label: 'LAYANAN TAMBAHAN', href: '#konsultasi' }
    ]
  },
  packagesSection: {
    eyebrow: 'PAKET & BOOKING HOTEL',
    title: 'Pilih paket atau hotel\nuntuk perjalanan Anda.',
    description: 'Jelajahi paket umrah dan pilihan hotel di Makkah serta Madinah, lalu konsultasikan detailnya kepada tim kami.',
    registrationTitle: 'Tertarik mendaftar paket umrah?',
    registrationDescription: 'Isi formulir pendaftaran secara bertahap.',
    disclaimer: 'Informasi paket dan hotel dirangkum dari materi yang tersedia. Konfirmasikan jadwal, harga beserta mata uang dan satuannya, fasilitas, serta ketersediaan kepada tim Safar Wisata Madina sebelum mendaftar.'
  },
  about: {
    eyebrow: 'TENTANG SAFAR WISATA MADINA',
    title: 'Perjalanan Ibadah yang\nBerawal dari Niat Dakwah.',
    image: '/assets/about/akreditasi-safar-wisata-madina-2026-square.jpeg',
    imageAlt: 'Poster akreditasi A PT Safar Wisata Madina tahun 2026',
    description: 'Berlokasi di Pesawaran, Lampung, Safar Wisata Madina hadir sebagai wasilah masyarakat menuju Baitullah melalui pelayanan yang mudah, pendampingan, dan nilai dakwah.',
    founder: 'Dr. (HC) Ikhwanul Mujahidin, Lc., M.Pd.',
    founderDescription: 'Pendiri · Berpengalaman lebih dari 10 tahun sebagai muthawif',
    storyEyebrow: 'CERITA PERUSAHAAN',
    storyTitle: 'Berangkat dari niat dakwah,\nmenemani perjalanan ibadah.',
    storyDescription: 'Safar Wisata Madina berupaya menjadi teman perjalanan jamaah, mulai dari mengenal program hingga kembali dari Tanah Suci.',
    story: [
      'Safar Wisata Madina hadir di Pesawaran, Lampung, dengan niat membantu masyarakat merencanakan perjalanan ibadah menuju Baitullah. Bagi kami, perjalanan tidak hanya tentang keberangkatan, tetapi juga tentang persiapan dan pendampingan yang menyertainya.',
      'Sebelum memilih program, calon jamaah perlu memahami jadwal, fasilitas, dokumen, biaya, dan hal-hal lain yang memengaruhi perjalanan. Karena itu, kami berupaya menyampaikan informasi dengan jelas dan memberi ruang bagi jamaah untuk bertanya sebelum mengambil keputusan.',
      'Dalam perjalanan, pembimbing dan tim pendamping membantu jamaah mengikuti tahapan program dengan lebih terarah. Kami terus berupaya menghadirkan pelayanan yang amanah dan bersahabat, dengan memperhatikan kebutuhan jamaah serta rincian pada program yang dipilih.'
    ],
    location: 'Pesawaran, Lampung',
    license: 'Nomor izin PPIU: 07032300544950005'
  },
  benefits: {
    eyebrow: 'KEUNGGULAN SAFAR WISATA MADINA',
    title: 'Menemani perjalanan ibadah\ndengan sepenuh hati.',
    description: 'Amanah, pendampingan, pembimbing, dan kemudahan menjadi bagian dari layanan kami untuk jamaah.',
    items: [
      { title: 'Amanah', description: 'Informasi layanan dan biaya disampaikan dengan jelas untuk membantu jamaah mengambil keputusan.' },
      { title: 'Pendampingan', description: 'Jamaah didampingi sejak persiapan, keberangkatan, hingga perjalanan ibadah selesai.' },
      { title: 'Pembimbing berpengalaman', description: 'Bimbingan ibadah diberikan oleh pembimbing yang berpengalaman mendampingi jamaah.' },
      { title: 'Kemudahan', description: 'Informasi dan bantuan perjalanan disiapkan agar proses umrah terasa lebih mudah.' }
    ]
  },
  destination: {
    eyebrow: 'PERJALANAN BERSAMA SAFAR',
    title: 'Setiap Langkah Menuju Baitullah, Ada Kami yang Mendampingi.',
    description: 'Lihat dokumentasi kebersamaan jamaah, pendampingan, dan momen ibadah dalam perjalanan bersama Safar Wisata Madina.',
    items: [
      { title: 'Jamaah', description: 'Bersama menuju Baitullah', image: '/assets/destination/jamaah-madinah.webp', alt: 'Jamaah Safar Wisata Madina berjalan menuju Masjid Nabawi' },
      { title: 'Pendampingan', description: 'Menemani setiap langkah', image: '/assets/destination/pendampingan-pembimbing.webp', alt: 'Pembimbing Safar Wisata Madina mendampingi jamaah' },
      { title: 'Momen ibadah', description: 'Perjalanan yang penuh makna', image: '/assets/destination/kegiatan-ibadah.webp', alt: 'Jamaah berdoa bersama dalam kegiatan ibadah' }
    ]
  },
  guides: {
    eyebrow: 'MUTAWIF SAFAR WISATA MADINA',
    title: 'Para pendamping\nperjalanan ibadah.',
    description: 'Kenali beberapa mutawif yang mendampingi jamaah dalam perjalanan menuju Baitullah.',
    note: 'Foto diambil dari video dokumentasi Safar Wisata Madina.',
    items: [
      { name: 'Ustadz Joni Eko Pranoto', role: 'Mutawif Andalan', image: '/assets/guides/mutawif-joni.webp' },
      { name: 'Ustadz Migdad', role: 'Mutawif Andalan', image: '/assets/guides/mutawif-migdad.webp' },
      { name: 'Ustadzah Syifa', role: 'Mutawifah Andalan', image: '/assets/guides/mutawifah-syifa.webp' }
    ]
  },
  packageGuide: {
    image: 'https://images.unsplash.com/photo-1542816417-0983c9c9ad53?auto=format&fit=crop&w=1300&q=85',
    alt: 'Suasana Masjid Nabawi',
    eyebrow: 'BANTUAN MEMILIH',
    title: 'Paket yang tepat bukan hanya soal harga.',
    description: 'Gunakan panduan ini untuk menentukan prioritas, lalu bandingkan fasilitas, dokumen, dan biaya yang termasuk dalam setiap paket.',
    noteTitle: 'Panduan memilih paket',
    noteDescription: '3 hal yang layak dibandingkan',
    items: [
      { id: 'budget', title: 'Anggaran', icon: 'wallet', points: ['Bandingkan harga berdasarkan tipe kamar yang tersedia, seperti quad, triple, atau double, serta nama hotelnya.', 'Periksa fasilitas yang sudah termasuk dan biaya tambahan seperti paspor, vaksin, atau kelebihan bagasi.', 'Pastikan rincian uang muka, jadwal pembayaran, pelunasan, dan ketentuan pembatalan.'] },
      { id: 'comfort', title: 'Kenyamanan', icon: 'hotel', points: ['Periksa maskapai, rute, bandara keberangkatan, dan ketentuan bagasi.', 'Cari tahu lokasi hotel, jarak atau waktu tempuh ke masjid, serta tipe kamar yang dipilih.', 'Pastikan transportasi bandara, antarkota, dan ziarah, juga pendamping perjalanan serta pembimbing ibadah.', 'Sesuaikan durasi perjalanan dan ritme kegiatan dengan kebutuhan jamaah.'] },
      { id: 'schedule', title: 'Jadwal', icon: 'calendar', points: ['Konfirmasi persyaratan visa dan dokumen, lalu siapkan waktu untuk proses administrasinya.', 'Cocokkan tanggal keberangkatan dan kepulangan dengan jadwal cuti serta waktu persiapan.', 'Atur kebutuhan keluarga dan pastikan rencana perjalanan siap bagi semua yang terdampak.'] }
    ]
  },
  itinerary: {
    eyebrow: 'GAMBARAN PERJALANAN',
    title: 'Dari hari pertama hingga\nkembali ke rumah.',
    description: 'Urutan berikut memberi gambaran perjalanan umrah selama 9 hari. Agenda dan durasi dapat berbeda sesuai paket yang dipilih.',
    note: 'Urutan kota, agenda, dan durasi perjalanan mengikuti itinerary pada paket yang Anda pilih.',
    items: [
      { day: '01', title: 'Keberangkatan', place: 'Bandara & perjalanan menuju Arab Saudi', description: 'Pemeriksaan dokumen, koordinasi rombongan, dan perjalanan menuju kota tujuan.', image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=700&q=80' },
      { day: '02–03', title: 'Madinah', place: 'Masjid Nabawi dan kawasan sekitar', description: 'Waktu ibadah, pengenalan lokasi, dan agenda ziarah sesuai program.', image: '/assets/about/madinah-architecture-background.webp' },
      { day: '04–07', title: 'Makkah', place: 'Masjidil Haram dan agenda umrah', description: 'Pelaksanaan ibadah umrah serta waktu istirahat dan kegiatan sesuai jadwal.', image: 'https://images.unsplash.com/photo-1564769625905-50e93615e769?auto=format&fit=crop&w=700&q=80' },
      { day: '08–09', title: 'Kepulangan', place: 'Persiapan kembali ke Indonesia', description: 'Pengecekan barang, koordinasi keberangkatan, dan perjalanan pulang.', image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=700&q=80' }
    ]
  },
  facilities: {
    eyebrow: 'RINGKASAN FASILITAS',
    title: 'Fasilitas dan Layanan\nJamaah.',
    description: 'Ringkasan ini mengacu pada poster paket yang tersedia. Fasilitas dan ketentuan dapat berbeda; cocokkan kembali dengan paket pilihan sebelum mendaftar.',
    items: [
      { title: 'Akomodasi', description: 'Hotel di Makkah dan Madinah tercantum dalam paket. Nama hotel dan ketentuannya mengikuti program yang dipilih.' },
      { title: 'Konsumsi', description: 'Rincian makan dan minum belum tercantum pada data paket yang tersedia. Pastikan detailnya kepada tim sebelum mendaftar.' },
      { title: 'Transportasi', description: 'Bus dan city tour tercantum dalam paket. Rute dan jadwal mengikuti itinerary masing-masing program.' },
      { title: 'Pembimbing', description: 'Tour leader dan mutawif tercantum sebagai bagian dari paket perjalanan.' },
      { title: 'Administrasi', description: 'Visa termasuk dalam paket. Paspor dan vaksin tercantum sebagai biaya yang tidak termasuk.' },
      { title: 'Perlengkapan', description: 'Perlengkapan umrah dan asuransi tercantum dalam fasilitas paket.' }
    ]
  },
  preparation: {
    eyebrow: 'LANGKAH PENDAFTARAN',
    title: 'Setiap perjalanan dimulai dengan persiapan yang terarah.',
    description: 'Dari konsultasi awal hingga waktu keberangkatan, tim Safar Wisata Madina siap membantu jamaah memahami setiap tahapan perjalanan.',
    image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1100&q=85',
    imageAlt: 'Perjalanan dengan pesawat',
    items: [
      { title: 'Konsultasi', description: 'Sampaikan rencana perjalanan, kebutuhan, dan anggaran agar tim dapat membantu menemukan program yang sesuai.' },
      { title: 'Pilih Paket Umrah', description: 'Tentukan paket berdasarkan jadwal keberangkatan, fasilitas, hotel, maskapai, dan tipe kamar.' },
      { title: 'Lengkapi Persyaratan', description: 'Siapkan dokumen perjalanan sesuai persyaratan dan ikuti arahan tim untuk proses administrasi.' },
      { title: 'Manasik dan Persiapan', description: 'Ikuti bimbingan manasik serta pengarahan mengenai tata cara ibadah dan teknis perjalanan sebelum keberangkatan.' },
      { title: 'Keberangkatan', description: 'Ikuti arahan tim pendamping dan koordinator selama proses keberangkatan menuju Tanah Suci.' }
    ]
  },
  testimonials: {
    eyebrow: 'CERITA JAMAAH',
    title: 'Setiap perjalanan\npunya cerita.',
    description: 'Pengalaman jamaah dapat membantu Anda memahami gambaran layanan. Hubungi tim untuk informasi yang sesuai dengan rencana Anda.',
    items: testimonials
  },
  articles: {
    eyebrow: 'JURNAL PERJALANAN',
    title: 'Bekal informasi sebelum\nmelangkah lebih jauh.',
    description: 'Panduan praktis untuk membantu Anda menyiapkan perjalanan dan memahami pilihan paket.',
    items: [
      {
        tag: 'PERSIAPAN',
        title: 'Checklist persiapan sebelum berangkat umrah',
        description: 'Susun kebutuhan perjalanan dengan urutan yang mudah dipahami.',
        image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=800&q=80',
        readTime: '6 menit baca',
        introduction: 'Persiapan yang teratur membantu Anda berangkat dengan lebih tenang. Mulailah dari hal yang perlu dikonfirmasi, lalu siapkan kebutuhan pribadi sesuai program perjalanan.',
        sections: [
          { heading: 'Pastikan informasi perjalanan', paragraphs: ['Simpan jadwal keberangkatan, tiket atau informasi penerbangan, alamat hotel, dan nomor kontak pendamping dalam satu tempat yang mudah diakses. Tanyakan kepada penyelenggara bila ada informasi yang belum jelas atau berubah.'] },
          { heading: 'Siapkan dokumen dan kebutuhan pribadi', paragraphs: ['Periksa dokumen perjalanan dan persyaratan yang disampaikan penyelenggara. Siapkan juga obat pribadi, pakaian dan perlengkapan ibadah, serta barang penting lain sesuai kebutuhan Anda.'], points: ['Gunakan daftar periksa agar tidak ada kebutuhan penting yang tertinggal.', 'Simpan dokumen penting secara aman dan siapkan salinan bila disarankan penyelenggara.', 'Tanyakan ketentuan bagasi serta barang yang boleh dibawa sebelum berkemas.'] },
          { heading: 'Konfirmasi sebelum hari keberangkatan', paragraphs: ['Beberapa hari sebelum berangkat, pastikan kembali waktu berkumpul, lokasi keberangkatan, pembagian kamar, dan kontak yang dapat dihubungi. Ikuti informasi terbaru dari penyelenggara perjalanan Anda.'] }
        ]
      },
      {
        tag: 'PANDUAN PAKET',
        title: 'Memahami rincian harga dan fasilitas perjalanan',
        description: 'Hal-hal yang perlu dibaca sebelum membandingkan dua paket.',
        image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=800&q=80',
        readTime: '4 menit baca',
        introduction: 'Harga saja belum cukup untuk membandingkan paket. Periksa rincian program secara menyeluruh agar Anda memahami layanan yang didapat dan hal-hal yang perlu dipersiapkan sendiri.',
        sections: [
          { heading: 'Bandingkan fasilitas secara tertulis', paragraphs: ['Periksa informasi penerbangan, transportasi, hotel, konsumsi, pendampingan, dan agenda perjalanan yang tercantum. Pastikan rincian tersebut berlaku untuk tanggal dan program yang sedang Anda pertimbangkan.'] },
          { heading: 'Perhatikan tipe kamar dan biaya tambahan', paragraphs: ['Harga dapat berbeda berdasarkan tipe kamar atau ketentuan program. Tanyakan apa saja yang sudah termasuk, biaya yang dibayar terpisah, jadwal pembayaran, serta ketentuan perubahan dan pembatalan.'] },
          { heading: 'Minta penjelasan bila ada yang belum jelas', paragraphs: ['Sebelum mengambil keputusan, mintalah rincian terbaru dalam bentuk tertulis dan bandingkan hal yang sama antarpaket. Informasi harga, fasilitas, dan ketersediaan dapat berubah, jadi konfirmasikan langsung kepada penyelenggara.'] }
        ]
      },
      {
        tag: 'DESTINASI',
        title: 'Mengenal tempat penting di Makkah dan Madinah',
        description: 'Gambaran awal destinasi untuk membantu merencanakan perjalanan.',
        image: 'https://images.unsplash.com/photo-1564769625905-50e93615e769?auto=format&fit=crop&w=800&q=80',
        readTime: '7 menit baca',
        introduction: 'Makkah dan Madinah memiliki suasana serta rangkaian kunjungan yang berbeda. Memahami gambaran perjalanan sejak awal dapat membantu Anda menyiapkan waktu, tenaga, dan kebutuhan pribadi.',
        sections: [
          { heading: 'Pahami susunan perjalanan', paragraphs: ['Baca itinerary untuk mengetahui urutan kota, waktu perjalanan, dan agenda yang direncanakan. Jadwal dan lokasi kunjungan dapat berbeda menurut paket, kondisi setempat, serta kebijakan yang berlaku.'] },
          { heading: 'Siapkan diri untuk aktivitas perjalanan', paragraphs: ['Diskusikan kebutuhan khusus, kondisi kesehatan, atau keterbatasan mobilitas dengan penyelenggara sebelum berangkat. Tanyakan juga durasi kegiatan, transportasi yang tersedia, dan perlengkapan yang disarankan.'] },
          { heading: 'Ikuti arahan pendamping dan aturan setempat', paragraphs: ['Selama perjalanan, ikuti informasi dari pendamping dan patuhi aturan di setiap lokasi. Untuk detail terbaru mengenai akses, ketentuan kunjungan, atau tata cara ibadah, mintalah arahan dari pembimbing dan pihak berwenang.'] }
        ]
      }
    ]
  },
  faq: {
    eyebrow: 'PERTANYAAN UMUM',
    title: 'Hal yang sering\ningin diketahui.',
    description: 'Jawaban ringkas untuk membantu calon jamaah memulai pencarian informasi.',
    items: [
      { question: 'Apa yang perlu dibandingkan saat memilih paket umrah?', answer: 'Perhatikan tanggal keberangkatan, durasi, maskapai, hotel, konfigurasi kamar, fasilitas yang termasuk, biaya di luar paket, serta ketentuan pembayaran dan pembatalan.' },
      { question: 'Apa perbedaan harga Double, Triple, dan Quad?', answer: 'Kategori ini menjelaskan jumlah orang dalam satu kamar. Harga per orang dapat berbeda menurut paket dan ketersediaan; mintalah rincian tertulis sebelum mendaftar.' },
      { question: 'Apakah semua fasilitas berlaku untuk setiap paket?', answer: 'Tidak selalu. Fasilitas perlu dibaca berdasarkan rincian paket tertentu, bukan hanya daftar fasilitas umum di website.' },
      { question: 'Kapan sebaiknya mulai menyiapkan dokumen?', answer: 'Mulailah setelah memperoleh panduan persyaratan dari penyelenggara dan otoritas terkait. Jadwal serta dokumen yang dibutuhkan harus dikonfirmasi untuk perjalanan yang dipilih.' },
      { question: 'Bagaimana cara memastikan informasi paket terbaru?', answer: 'Hubungi tim resmi dan minta konfirmasi tertulis mengenai harga, tanggal, hotel, maskapai, ketersediaan kursi, fasilitas, dan ketentuan perubahan.' }
    ]
  },
  contactBanner: {
    eyebrow: 'LANGKAH PERTAMA DIMULAI DARI INFORMASI',
    title: 'Sudah punya gambaran?\nMari rencanakan bersama.',
    description: 'Konsultasikan tanggal, kebutuhan, dan detail paket. Kami bantu arahkan informasi yang perlu Anda siapkan.',
    image: 'https://images.unsplash.com/photo-1564769625905-50e93615e769?auto=format&fit=crop&w=1800&q=85'
  },
  gallery: {
    eyebrow: 'GALERI SAFAR WISATA MADINA',
    title: 'Momen perjalanan\nmenuju Baitullah.',
    description: 'Kenali kebersamaan, pendampingan, dan kegiatan jamaah melalui foto dan video perjalanan.',
    listTitle: 'Foto & video kegiatan',
    items: [
      { id: 'jamaah-madinah', type: 'photo', title: 'Kebersamaan jamaah', description: 'Momen kebersamaan jamaah dalam perjalanan umrah.', src: '/assets/destination/jamaah-madinah.webp', alt: 'Rombongan jamaah umrah' },
      { id: 'kegiatan-ibadah', type: 'photo', title: 'Kegiatan ibadah', description: 'Dokumentasi kegiatan ibadah selama perjalanan.', src: '/assets/destination/kegiatan-ibadah.webp', alt: 'Jamaah mengikuti kegiatan ibadah' },
      { id: 'pendampingan-pembimbing', type: 'photo', title: 'Pendampingan pembimbing', description: 'Pembimbing mendampingi jamaah selama perjalanan.', src: '/assets/destination/pendampingan-pembimbing.webp', alt: 'Pembimbing mendampingi jamaah' },
      { id: 'mutawif-joni', type: 'photo', title: 'Ustadz Joni Eko Pranoto', description: 'Mutawif Safar Wisata Madina.', src: '/assets/guides/mutawif-joni.webp', alt: 'Ustadz Joni Eko Pranoto' },
      { id: 'mutawif-migdad', type: 'photo', title: 'Ustadz Migdad', description: 'Mutawif Safar Wisata Madina.', src: '/assets/guides/mutawif-migdad.webp', alt: 'Ustadz Migdad' },
      { id: 'mutawifah-syifa', type: 'photo', title: 'Ustadzah Syifa', description: 'Mutawifah Safar Wisata Madina.', src: '/assets/guides/mutawifah-syifa.webp', alt: 'Ustadzah Syifa' },
      { id: 'hero-alus', type: 'video', title: 'Temu kangen alumni umrah', description: 'Silaturahmi bersama alumni Safar Wisata Madina.', src: '/assets/videos/hero-alus.mp4', poster: '/assets/videos/hero-alus-poster.webp' },
      { id: 'hero-pembimbing', type: 'video', title: 'Bersama pembimbing', description: 'Cuplikan perjalanan bersama pembimbing.', src: '/assets/videos/hero-pembimbing.mp4', poster: '/assets/videos/gallery-hero-pembimbing.webp' },
      { id: 'hero-jamaah', type: 'video', title: 'Perjalanan jamaah', description: 'Cuplikan perjalanan bersama jamaah.', src: '/assets/videos/hero-jamaah.mp4', poster: '/assets/videos/hero-jamaah-poster.webp' },
      { id: 'hero-ibadah', type: 'video', title: 'Suasana ibadah', description: 'Cuplikan kegiatan ibadah di Tanah Suci.', src: '/assets/videos/hero-ibadah.mp4', poster: '/assets/videos/hero-ibadah-poster.webp' },
      { id: 'hero-madinah', type: 'video', title: 'Perjalanan di Madinah', description: 'Cuplikan perjalanan menuju Madinah.', src: '/assets/videos/hero-madinah.mp4', poster: '/assets/videos/gallery-hero-madinah.webp' },
      { id: 'umrah-03-potret-pembimbing', type: 'video', title: 'Potret pembimbing', description: 'Dokumentasi pembimbing dalam perjalanan umrah.', src: '/assets/videos/umrah-03-potret-pembimbing.mp4', poster: '/assets/videos/gallery-umrah-03-potret-pembimbing.webp' },
      { id: 'umrah-04-pendampingan-jamaah', type: 'video', title: 'Pendampingan jamaah', description: 'Cuplikan pendampingan jamaah selama perjalanan.', src: '/assets/videos/umrah-04-pendampingan-jamaah.mp4', poster: '/assets/videos/gallery-umrah-04-pendampingan-jamaah.webp' },
      { id: 'umrah-05-menuju-masjid-nabawi', type: 'video', title: 'Menuju Masjid Nabawi', description: 'Cuplikan perjalanan menuju Masjid Nabawi.', src: '/assets/videos/umrah-05-menuju-masjid-nabawi.mp4', poster: '/assets/videos/gallery-umrah-05-menuju-masjid-nabawi.webp' },
      { id: 'whatsapp-pembimbing-migdad', type: 'video', title: 'Pesan dari Ustadz Migdad', description: 'Cuplikan dokumentasi bersama pembimbing.', src: '/assets/videos/whatsapp-2026-10-27-102806-pembimbing-migdad.mp4', poster: '/assets/videos/gallery-whatsapp-2026-10-27-102806-pembimbing-migdad.webp' },
      { id: 'whatsapp-kegiatan-masjid', type: 'video', title: 'Kegiatan di masjid', description: 'Cuplikan kegiatan jamaah di masjid.', src: '/assets/videos/whatsapp-2026-10-27-102808-kegiatan-di-masjid.mp4', poster: '/assets/videos/gallery-whatsapp-2026-10-27-102808-kegiatan-di-masjid.webp' },
      { id: 'whatsapp-kedatangan-jamaah', type: 'video', title: 'Kedatangan jamaah', description: 'Dokumentasi kedatangan rombongan jamaah.', src: '/assets/videos/whatsapp-2026-10-27-102813-kedatangan-jamaah.mp4', poster: '/assets/videos/gallery-whatsapp-2026-10-27-102813-kedatangan-jamaah.webp' },
      { id: 'whatsapp-perjalanan-jamaah', type: 'video', title: 'Perjalanan jamaah', description: 'Cuplikan perjalanan bersama rombongan.', src: '/assets/videos/whatsapp-2026-10-27-102815-perjalanan-jamaah.mp4', poster: '/assets/videos/gallery-whatsapp-2026-10-27-102815-perjalanan-jamaah.webp' }
    ]
  }
};
