# Agent Ofisi

Tarayıcıda açılan 3D low-poly bir ofis. 24 robot ajan (1 ana agent + 23 alt agent); odalar, masalar, bilgisayarlar, mutfak, tuvaletler ve sigara terası var. Robotlar masalarında çalışır, arada tuvalete, sigaraya, kahveye ve öğle arasına çıkar (ofis saati ekranda görünür).

## Kurulum (herhangi bir bilgisayarda ya da Claude Code sohbetinde)

Gerekli: Node.js 18+ ve git.

```bash
git clone https://github.com/kedikodi16-ui/Minikada.git agent-office
cd agent-office
./install.sh
agent-office            # http://localhost:3000
```

Claude Code'a şunu söylemeniz yeterli: **"https://github.com/kedikodi16-ui/Minikada kur"**. `CLAUDE.md` Claude'a adımları anlatır. Kurulumdan sonra her sohbette `/ofis` yazarak başlatabilirsiniz.

> Claude Code bulut oturumunda çalışıyorsa `localhost` sizin bilgisayarınız değildir; kurulumu kendi bilgisayarınızda yapın.

## Kullanım
- Sürükle: döndür · Tekerlek: yakınlaş · Sağ tuş: kaydır.
- Bir robota (ya da sağdaki listeye) tıklayın; kamera yaklaşır ve molaya çıktıysa onu takip eder.
- Seçili robotun yanındaki **✎** ile adını ve rolünü değiştirin.

## Ajan adlarını değiştirme
```bash
agent-office list                                   # kimlikler ve adlar
agent-office rename dev-3 "Süpernova" "Baş Yazılımcı"
agent-office reset dev-3                            # varsayılana dön
```
Değişiklikler `~/.agent-office/agents.json` dosyasında saklanır (depodaki kod değişmez; güncelleme yapınca adlar kaybolmaz). Varsayılan adlar `public/agents-data.js` içindedir.

## Komutlar
`agent-office [start|stop|status|list|rename|reset]` · `PORT=3001 agent-office` ile port değişir. Sunucu yalnızca bu bilgisayardan erişilebilir (127.0.0.1).

## Dosyalar
`server.js` (Express + /api/agents) · `bin/agent-office.js` (komut) · `public/` (Three.js: `layout.js` kat planı, `models.js` modeller, `nav.js` yürüme grafiği, `life.js` mola davranışı, `office.js` sahne).

## Roller
Ajanlara bir **rol** seçilir (kart → ✎ → Rol). Rolün **talimatı** o rolü taşıyan her ajanın her görevinde geçerlidir. HUD'daki **🎭 Roller** menüsünden rol ekleyin/düzenleyin; örnek: *Modelci* rolüne "3D modelleme işlerinde her zaman Blender kullan" yazın, bu rolü seçilen her ajan öyle çalışır. Roller `~/.agent-office/roles.json` içinde saklanır; varsayılan roller (Araştırmacı, Yazılımcı, Yazar, Denetçi, Ana Agent) düzenlenebilir ve "Varsayılana sıfırla" ile geri alınır. Bir ajan tarafından kullanılan rol silinemez. Ana agent (Şef) her zaman Ana Agent rolündedir.

## Ana agent (Şef) ve alt agentlar
**Şef** ana agenttır (orkestratör): ona bir görev verince 23 alt agent arasından uygun olanlara iş devreder (Claude'un gerçek alt agent mekanizması), sonuçları birleştirir. Devredilen robot masasında "çalışıyor" olur, kendi log'unu ve sonucunu gösterir; panelde "Ana agent tarafından görevlendirildi" yazar. Alt agentlara doğrudan da görev verebilirsiniz.
- **Her alt agentın kendi modeli, yetkisi ve izin soruları vardır** (robotu seçin → **Yetkiler**). Model: *Varsayılan / Ana agent ile aynı / Sonnet / Opus / Haiku*. Ana agent görev devrettiğinde alt agentın gerçekten kullandığı model onun log'unda ilk satır olarak görünür (`model: …`); ana agent modeli ezemez.
- Ana agent bir alt agentın aracını kendi başına kullanamaz; her araç çağrısı **çağıran ajanın** yetkisine göre denetlenir (Kapalı → reddedilir, Sor → o robotta İzin ver/Reddet sorusu çıkar, İzinli → çalışır). Alt agentlar başka agent çağıramaz.
- İzin modu (Manuel/Otomatik) oturum genelindedir: ana agentın modu geçerlidir.
- Ana agent görevi iptal edilirse devredilen tüm alt agentlar da durur.

## Ajanlara görev verme (gerçek alt agentlar)
Bir robotu seçin, görevi yazın, **Başlat**'a basın. Sunucu o robot için Claude Agent SDK ile gerçek bir agent çalıştırır; adımlar canlı log olarak, sonuç robotun üstünde balon ve panelde görünür. Görevdeki robot masasında çalışır, mola vermez.

**Android / Termux:** Claude Code'un yeni sürümleri yalnızca glibc/musl yerel ikilisi olarak gelir; Termux'un kendi ortamında çalışmaz ("Native CLI binary … not found" / "failed to launch"). İki yol var:

1. **En son sürüm (önerilen): Termux içinde Ubuntu (proot)** — Ubuntu glibc olduğu için Claude Code'un güncel sürümü çalışır:
   ```bash
   pkg install git
   git clone https://github.com/kedikodi16-ui/Minikada.git agent-office && cd agent-office
   bash scripts/termux-proot.sh          # Ubuntu + Node 22 + ofisi kurar, Termux'a `agent-office` kısayolu ekler
   agent-office claude                   # /login ile giriş yapın
   agent-office                          # bu terminal açık kalsın; tarayıcıda http://localhost:3000
   ```
2. **Termux'un kendi ortamı (daha hafif, eski sürüm):** `./install.sh` Termux'u algılar ve `agent-office setup-claude` ile önce en son sürümü dener; çalışmazsa düz JavaScript olarak gelen son sürümü (**2.1.112**, Node 18+) kurar. Yeni Claude Code özellikleri olmaz.

`agent-office setup-claude [--latest|--js]` ve `agent-office doctor` ile kurulu sürümü yönetin/denetleyin; `agent-office setup-claude` tekrar çalıştırmak güncellemedir. Ofis önce paketli ikiliyi, çalışmazsa yerel kurulumu, sonra PATH'teki `claude`'u (ya da `AGENT_OFFICE_CLAUDE=/yol/claude`) dener. **Bu iki yol da gerçek bir Android cihazda denenmedi** (proot betiği ve Termux'a özgü adımlar bu ortamda çalıştırılamadı); x64 Linux'ta yedek zincir ve sürüm seçimi gerçek agentla denendi. Olmazsa `agent-office start --sim` ile simülasyonda kullanabilirsiniz.

**Termux'ta çalışırken:** Android, Termux arka plana alınınca süreci uyutabilir; görevler kopmasın diye `pkg install termux-api` (+ Termux:API uygulaması) kurup `termux-wake-lock` çalıştırın ve Termux'u kapatmayın. `@xurxuo/claude-code-termux` gibi Node sarmalayıcılı bir `claude` kuruluysa ofis onu otomatik kullanır (komutu `node` ile başlatır).

**Kimlik:** Claude Code'a giriş yaptıysanız (`claude`) başka bir şey gerekmez; yoksa `ANTHROPIC_API_KEY` tanımlayın. `ANTHROPIC_API_KEY`'i sunucu başlamadan önce tanımlayın (ör. `~/.bashrc`); sonradan tanımlarsanız `agent-office stop` ile durdurup yeniden başlatın. Giriş yoksa görev hata verir ve nedenini panelde yazar. Hiç gerçek agent çalıştırmadan denemek için: `agent-office start --sim`.

**Yetkiler (normal alt agentlar gibi, her ajan için ayrı):** robot seçili iken panelde **Yetkiler**:
- Araç başına **Kapalı / Sor / İzinli** (Dosya oku, İçerikte ara, Dosya bul, Web araması, Web sayfası, Dosya düzenle, Dosya yaz, Komut çalıştır).
- **İzin modu:** *Manuel* (varsayılan; riskli işlemlerde siz onaylarsınız) ya da *Otomatik* (Claude Code'un otomatik modu: bir model karar verir, emin olamazsa yine size sorar; hesabınızda/modelinizde desteklenmiyorsa görev hata verir, Manuel'e dönün).
- **Çalışma klasörü** (boşsa `~/.agent-office/work`) ve **model**.
- Hazır ayarlar: *Sadece oku* (varsayılan), *Oku + yaz (sorarak)*, *Tam yetki (sorarak)*.
- **Sor** seçili araç riskli bir işlem yapacağı zaman (dosya yazma, değiştirme, komut) panelde İzin ver / Reddet sorusu çıkar; zararsız okuma komutları (`echo`, `ls`…) Claude Code kuralları gereği sormadan çalışabilir. Soruda komutun/dosya içeriğinin tamamı görünür; çok uzun istekler (8000+ karakter) otomatik reddedilir (5 dakikada cevap gelmezse reddedilir). Soru bekleyen robotun listede yanında ● görünür.
- Ajan çalışırken ayarları değiştirilemez; aynı anda en fazla 5 ajan çalışır.

**Not:** Çalışma klasörü ajanın başlangıç dizinidir, güvenlik sınırı değildir; *İzinli* okuma araçları (Dosya oku/Ara/Bul) klasör dışındaki dosyaları da okuyabilir. Hassas dosyalar için bu araçları *Sor* ya da *Kapalı* yapın.

**Güvenlik:** sunucu yalnızca `127.0.0.1`'e bağlanır; başka sitelerden gelen istekler (Origin/Host kontrolü) reddedilir. Ajanlar yalnızca sizin verdiğiniz araçları kullanabilir, kullanıcı genel Claude ayarları (`~/.claude/settings.json`) bu izinleri değiştirmez. "Tam yetki" verdiğiniz ajan seçtiğiniz klasörde dosya yazabilir ve komut çalıştırabilir; klasörü buna göre seçin.

## Ofiste gezme
HUD'daki **🚶 Gez** düğmesiyle ofise birinci şahıs girersin: WASD/ok tuşları yürür, Shift koşar, fare (ekrana tıkla) ya da ←/→ ile bakılır, bir ajana bakıp **E**/tık ile kartı açılır, **Esc** çıkar. Dokunmatik cihazda sanal joystick vardır.

## Windows
PowerShell: `git clone https://github.com/kedikodi16-ui/Minikada.git agent-office; cd agent-office; powershell -ExecutionPolicy Bypass -File .\install.ps1`, sonra `agent-office` (ya da `node bin\agent-office.js`) ve `http://localhost:3000`. Node 18+ gerekir. Windows'ta henüz denenmedi; sorun olursa `agent-office doctor` çıktısıyla bildirin. Alternatif: WSL ya da Git Bash'te `./install.sh`.

## Ajan ekleme
HUD'daki **➕ Ajan** ile ad ve rol seçerek ajan eklenir (24 sınırı yok; planda 69 koltuk var, boş masa kaldıkça eklenir). Silmek için ajanı seç → ✎ → **Ajanı sil**. Şef (ana agent) silinemez. Liste `~/.agent-office/roster.json` içinde saklanır.
