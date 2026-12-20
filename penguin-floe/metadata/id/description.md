Lempeng Es Penguin adalah tomaton untuk dua aktor. Dua koloni penguin meluncur ke atas lempeng es untuk mencari ikan. Luncurkan penguin Anda ke lubang pancing, dan dorong penguin aktor lain keluar dari lubang itu.

## Lempeng es

![Lempeng es dilihat dari atas: 6 kali 6 petak; di 16 petak yang jauh dari tepinya, 4 balok es dan 12 lubang pancing berisi 1, 2 atau 3 ikan; es kosong di sekelilingnya; dan sebuah panah di setiap ujung setiap baris dan kolom, tempat penguin dapat meluncur masuk](images/floe.png)

- Lempeng es berukuran **6 kali 6 petak**.
- Di 16 petak yang jauh dari tepi terdapat **4 balok es**, dan 12 petak lainnya memiliki **lubang pancing**: empat berisi 1 ikan, empat berisi 2, dan empat berisi 3, paling banyak 3. Letaknya ditentukan secara acak.
- Setiap aktor memiliki **8 penguin** dengan warna koloninya.

## Satu adegan

Para aktor meluncur bergantian, satu penguin per adegan, dimulai dari aktor pertama. Pada adegan Anda, pilih satu **sisi** lempeng es (utara, timur, selatan, atau barat) dan satu **lajur** yang melintasinya (sebuah kolom atau baris), lalu **luncurkan satu penguin** dari sisi itu di sepanjang lajur itu.

![Satu luncuran: seekor penguin masuk dari barat di sepanjang baris, meluncur di atas es kosong, dan berhenti di petak tepat sebelum balok es, di atas lubang berisi 2 ikan](images/slide.png)

- Penguin meluncur **sampai menabrak sesuatu**: penguin, balok es, atau tepi seberang lempeng es, tempat ia berhenti di petak terakhir.
- Ia berhenti **di petak tepat sebelum** benda yang ditabraknya.

## Mendorong

![Satu dorongan: seekor penguin masuk dan menabrak penguin dari koloni lain; ia berhenti di tempat ia menabrak, dan penguin yang lain terus meluncur sampai tepi seberang, ke atas lubang berisi 3 ikan](images/bump.png)

- Saat penguin menabrak **penguin lain**, dari koloni mana pun, ia berhenti, dan **penguin yang ditabraknya terus meluncur** ke arah yang sama, sampai ia sendiri menabrak sesuatu, dan seterusnya di sepanjang lajur.
- Penguin yang **menempel** pada benda berikutnya tidak punya ruang untuk meluncur, jadi **rantainya berhenti di situ**: penguin itu dan semua yang ada di belakangnya tetap di tempatnya.
- **Balok es tidak pernah bergerak.**

![Akhir sebuah rantai: seekor penguin datang ke arah dua penguin yang menempel pada balok es; ia berhenti di depan penguin pertama, dan keduanya tidak bergerak](images/stuck.png)

## Pelanggaran

![Pelanggaran: petak pertama lajur sudah terisi, jadi penguin tidak bisa masuk; ia jatuh ke laut, dan itu mengurangi satu poin](images/fault.png)

- Anda hanya boleh meluncurkan penguin di sepanjang lajur yang **petak pertamanya, di sisi Anda, kosong**.
- Jika petak itu terisi, penguin Anda **jatuh ke laut**: penguin itu hilang, dan Anda kehilangan **1 poin**. Setelah itu, aktor lain tetap meluncur berikutnya.

## Akhir

- Setelah **16 adegan**, 8 untuk setiap aktor, sesi berakhir.
- Skor setiap aktor adalah **jumlah ikan di lubang di bawah penguinnya sendiri**, dikurangi 1 poin untuk setiap pelanggaran.
- Aktor kedua mulai dengan **1 ikan**, karena aktor pertama meluncur lebih dulu.
- Skor yang lebih tinggi lebih baik. Jika skornya sama, keduanya setara.
