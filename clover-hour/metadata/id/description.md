Jam Semanggi adalah tomaton untuk 1 sampai 5 aktor. Sebuah padang dengan sembilan bunga, satu lebah untuk setiap aktor, dan dua belas adegan untuk membawa pulang nektar sebanyak mungkin.

## Padang bunga

![Padang bunga: sembilan bunga dalam tiga baris berisi tiga, ada yang terbuka dan ada yang tertutup, dengan empat titik di bawah masing-masing, dan seekor lebah di dua bunga](images/meadow.png)

- Sembilan bunga berdiri dalam **tiga baris berisi tiga**. Setiap bunga berukuran **1, 2 atau 3**: makin besar, makin banyak nektarnya.
- Setiap bunga **membuka dan menutup menurut jadwal** yang bisa dibaca siapa saja: ia terbuka pada **2 dari setiap 4 adegan**. **Empat titik** di bawah bunga adalah adegan sekarang dan tiga adegan sesudahnya, terisi jika bunga terbuka.
- Setiap lebah mulai di bunganya sendiri, yang dibagikan secara acak.

![Satu bunga selama empat adegan: terbuka, terbuka, tertutup, tertutup](images/schedule.png)

## Satu adegan

Di setiap adegan, setiap aktor mengirim satu tindakan **sekaligus**, tanpa melihat kiriman yang lain: **bunga yang didatangi lebahnya**.

- Lebah boleh terbang ke bunga mana pun yang **paling jauh dua langkah** dari tempatnya, dihitung menurut baris dan kolom, atau **tetap** di tempatnya.
- Bunga yang **terlalu jauh** tetap dihitung sebagai tindakanmu, tetapi lebahmu tetap di tempatnya pada adegan itu.
- Lalu para lebah terbang, dan nektar dibagi.

## Nektar

![Dua lebah di satu bunga terbuka, tetes nektar menuju masing-masing](images/share.png)

- Bunga yang **terbuka** dan didatangi lebah memberi nektar menurut ukurannya: **3, 5 atau 7**. Bunga yang tertutup tidak memberi apa-apa.
- Nektar **dibagi sama rata** di antara lebah yang ada di bunga itu. Lebah yang sendirian mendapat semuanya.
- Sisa yang tidak bisa dibagi rata diberikan **satu tetes untuk tiap lebah yang diundi secara acak**, undian baru di setiap adegan.

## Serbuk sari

![Bunga kecil, seekor lebah di atasnya, anak panah ke bunga besar](images/growth.png)

- Setiap bunga yang dikunjungi lebah **diserbuki**, baik saat terbuka maupun tertutup.
- Setelah adegan berikutnya selesai, bunga yang diserbuki **mekar satu ukuran lebih besar**, sampai ukuran 3.

## Akhir

- Setelah **12 adegan**, sesi selesai.
- Hasil setiap aktor adalah **nektar yang dibawa pulang lebahnya**. Nektar terbanyak adalah yang terbaik.
