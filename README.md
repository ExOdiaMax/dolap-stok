# Dolap Stok

Telefon ve bilgisayardan kullanılabilen, her koliye numara atayarak kıyafet stoklarını takip eden hafif bir web uygulaması.

## Özellikler

- Koli oluşturma, düzenleme ve silme
- Her kolide birden fazla ürün; cins, cinsiyet, marka, renk, beden ve adet kaydı
- Girilen renk ve marka isimlerini hatırlayıp yazarken önerme
- Ürünleri satıldı olarak işaretleyip koli stokundan düşürme
- Satılanlar bölümünde satış geçmişini arama ve görüntüleme
- İsteğe bağlı ürün fotoğrafı çekme veya galeriden ekleme
- İsteğe bağlı koli fotoğrafı çekme, görüntüleme ve yedekleme
- Fotoğraf tuşunda Kamera veya Galeri seçimi
- Koli, konum, renk, beden ve ürün adına göre arama
- Genel bakış istatistikleri
- Tarayıcı veritabanı (localStorage)
- JSON yedek indirme ve yedekten geri yükleme
- Mobil ve masaüstü uyumlu arayüz

## Çalıştırma

Uygulama klasöründe basit bir web sunucusu başlatın:

```powershell
python -m http.server 8080
```

Tarayıcıdan `http://localhost:8080` adresini açın.

## GitHub Pages

1. Bu klasörü bir GitHub deposuna yükleyin.
2. GitHub'da **Settings > Pages** bölümüne gidin.
3. **Deploy from a branch** seçeneğini seçin.
4. Branch olarak `main` ve klasör olarak `/ (root)` seçin.

## Telefona Uygulama Olarak Yükleme

Siteniz GitHub Pages üzerinde açık olduktan sonra Android Chrome'da menüyü açıp **Ana ekrana ekle** veya **Uygulamayı yükle** seçeneğini kullanın. Uygulama dikey ekrana göre açılır ve çevrimdışı temel dosyalar önbelleğe alınır.

Veriler tarayıcının yerel depolamasında saklanır. Cihazlar arasında veri senkronizasyonu yapmaz; cihazlar arası geçişte **Yedekle** menüsünden yedek dosyasını indirip karşı tarayıcıya yükleyin.
