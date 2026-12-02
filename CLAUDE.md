# Agent Ofisi

3D low-poly ofis: 24 robot ajan (1 ana agent + 23 alt agent) masalarında çalışır, arada tuvalete, sigara terasına, kahveye ve öğle yemeğine çıkar. Tarayıcıda `http://localhost:3000` açılır.

## Kullanıcı bu depoyu verip "kur" derse
1. Depoyu klonla `git clone https://github.com/kedikodi16-ui/Minikada.git agent-office`.
2. `cd agent-office && ./install.sh` (Node 18+ gerekir; bağımlılıkları kurar, `agent-office` ve `/ofis` komutlarını ekler).
3. `agent-office` ile başlat, kullanıcıya `http://localhost:3000` adresini ver.
4. Bulut oturumunda çalışıyorsan localhost kullanıcının bilgisayarı değildir; bunu söyle ve kullanıcıya aynı iki komutu kendi bilgisayarında çalıştırmasını anlat.

## Ajan adlarını değiştirme
- Arayüzde: bir robota tıkla → sağ paneldeki ✎ düğmesi → ad/rol → Kaydet.
- Komutla: `agent-office list` (kimlikler), `agent-office rename dev-3 "Yeni Ad" "Yeni Rol"`, `agent-office reset dev-3`.
- Değişiklikler `~/.agent-office/agents.json` dosyasına yazılır (kod değişmez). Varsayılanlar `public/agents-data.js` içindedir.

## Ajanlara görev / yetki
- Başlat → `lib/runner.js` (Claude Agent SDK `query`, `tools`/`allowedTools`/`canUseTool`, `permissionMode: 'default'` (manuel) ya da `'auto'` (perms.mode), `settingSources: []`). Simülasyon: `AGENT_OFFICE_SIM=1` ya da `agent-office start --sim`.
- Yetkiler ajan başına `~/.agent-office/agents.json` içinde `perms` (araç: off|ask|allow, cwd, model). Varsayılanlar `public/agents-data.js` (`DEFAULT_PERMS`).
- Sunucu Origin/Host kontrolü yapar; `PUT /api/agents/:id` ve WebSocket yalnızca localhost kaynaklıdır. Bunu gevşetme.

- Paketli SDK ikilisi yoksa/çalışmıyorsa (android-arm64 vb.) `lib/runner.js` sırayla yerel kurulumu (`~/.agent-office/claude-local`, `lib/claude-local.js`; `agent-office setup-claude`: önce en son sürüm, çalışmazsa düz JS 2.1.112) ve PATH'teki `claude`'u `pathToClaudeCodeExecutable` ile dener; `AGENT_OFFICE_CLAUDE` hep önceliklidir. Termux'ta en son sürüm için `scripts/termux-proot.sh` (Ubuntu/proot). Kullanıcıya: `agent-office doctor`, `agent-office claude` (giriş). Termux/proot'ta arka plan süreçleri ölebilir: `agent-office run` ön planda çalıştırır.

## Ana agent / alt agentlar
- `public/agents-data.js`: `exec-1` (Şef, `main: true`, `MAIN_ID`) ana agent; diğer 23 robot alt agent. `MODELS`: '', inherit, sonnet, opus, haiku.
- Ana agente gelen görev `lib/runner.js` `buildOrchestra()` ile alt agent tanımlarını (`options.agents`: kendi rolü, araçları, modeli) SDK'ya verir; `Agent`/`Task` çağrıları `beginDelegation/endDelegation` ile alt robotun durumuna yansır; yetki **PreToolUse hook'u** ile (CLI kuralları ve 'auto' sınıflandırıcıdan önce; `off` → deny, `ask` → canUseTool'a düşer; Agent/Task çağrılarında `model` silinir, `run_in_background=false` verilir, ofis dışı `subagent_type` reddedilir) ve `canUseTool(..., { agentID })` ile çağıran ajanın `perms`'ine göre verilir (`allowedTools` orkestratör modunda boş: alt agentların 'sor' ayarı delinmesin). Simülasyon: `runSimMain`.

## Ajan ekleme / silme (sınır yok)
- HUD'da ➕ Ajan: ad + rol seç → `POST /api/roster`; ajan rolünün bölümünde boş masaya oturur (sınır yalnızca boş koltuk sayısı; plan 69 koltuk). Kartta ✎ → Ajanı sil (`DELETE /api/roster/:id`; Şef silinemez, çalışan ajan silinemez).
- Kayıt `~/.agent-office/roster.json` ({added, removed}); ortak mantık `public/roster.js` (sunucu ve tarayıcı aynı kodu çalıştırır; `SEATS.spare` koltukları bölüme taşır).

## Roller
- `agents-data.js` `DEFAULT_ROLES`; kullanıcı rolleri/değişiklikleri `~/.agent-office/roles.json` (`lib/store.js` `readRoles/roleOfAgent`); API `/api/roles`. Rolün `instructions` metni `lib/runner.js`'te ajanın sistem istemine (tek ajan, alt agent tanımı, Şef) eklenir. Ajanın rolü agents.json `roleId`. UI: `public/roles.js` (modal), kartta rol seçici.

## Yapı
- `server.js`: Express (yalnızca 127.0.0.1) + `/api/agents`.
- `bin/agent-office.js`: start/stop/status/list/rename/reset.
- `public/`: Three.js uygulaması. Kat planı görselden Blender (bpy) ile 8 karo hâlinde modellendi: `scripts/plan-src/` (`planlib.py`, `tN/build.py`, `tN.json`), `public/plan/tN.glb`; `python3 scripts/build-plan.py` bunları birleştirip 180° döndürerek `public/plan-data.js` üretir (OTOMATİK, elle düzenleme). `layout.js` bu veriyi okur (FLOOR, ENTRANCE, ZONES, ROOMS, SEATS), `building.js` .glb'leri yükler (kamera tarafındaki duvarlar kesit için alçaltılır) ve koltuk sandalyelerini/halıları/etiketleri ekler, `collision.js` plan dikdörtgenlerinden çarpışma verir, `models.js` modeller, `humans.js` insan karakterler, `env.js` dış ortam/gün-gece/kalite/statik birleştirme, `nav.js` yürüme (ızgara A*, düğüm elle yazılmaz), `life.js` mola davranışı, `office.js` sahne.
- Ajan oturma noktaları plan verisindedir: `SEATS[oda][desk] = {x,z,ry,...}` (ry = oturanın baktığı yön); `SEATS.spare` boş masalardır (yeni ajan için). Mola noktaları `plan-data.js` `spots` (yemek/kahve/sigara/sohbet) ve tuvalet klozet/lavabolarından türetilir.
- Plan değişince: Blender betiklerini düzenle/çalıştır (`bpy` gerekir: `pip install bpy`), JSON/GLB'yi `scripts/plan-src` ve `public/plan` altına kopyala, `python3 scripts/build-plan.py`, ardından **`node scripts/check-nav.mjs`** (tüm koltuklardan tüm noktalara rota, rota↔engel çakışması).
- Gezme modu: `public/walk.js` (birinci şahıs, HUD'daki 🚶 Gez düğmesi; WASD/ok, Shift koş, E/tık ajanla konuş, Esc çık; dokunmatikte joystick). Çarpışma `public/collision.js` (layout.js'ten; check-nav ile ortak).
- Görünüm: `?q=low|med|high` (kalite), `?t=19.5` (ofis saati), `?style=robot` (eski robotlar); HUD'da Oto/Gündüz/Gece.
