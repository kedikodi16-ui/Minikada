# Agent Ofisi

Tarayıcıda açılan 3D low-poly bir ofis. 25 robot ajan; odalar, masalar, bilgisayarlar, mutfak, tuvaletler ve sigara terası var. Robotlar masalarında çalışır, arada tuvalete, sigaraya, kahveye ve öğle arasına çıkar (ofis saati ekranda görünür).

## Kurulum (herhangi bir bilgisayarda ya da Claude Code sohbetinde)

Gerekli: Node.js 18+ ve git.

```bash
git clone -b agent-office https://github.com/kedikodi16-ui/Minikada.git agent-office
cd agent-office
./install.sh
agent-office            # http://localhost:3000
```

Claude Code'a şunu söylemeniz yeterli: **"https://github.com/kedikodi16-ui/Minikada (agent-office dalı) kur"**. `CLAUDE.md` Claude'a adımları anlatır. Kurulumdan sonra her sohbette `/ofis` yazarak başlatabilirsiniz.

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

## Durum
Şimdilik görsel ve davranış simülasyonu; robotlara gerçek görev verme (Claude Agent SDK) sonraki aşamadır. Görev başlatılan ("çalışıyor") robotlar mola vermez, masasına döner.
