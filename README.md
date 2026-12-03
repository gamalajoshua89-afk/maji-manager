# Mfumo wa Usimamizi wa Malipo ya Maji — Server Edition

Data zinahifadhiwa kwenye **server** (`data.json`).

## Password za mwanzo
- **Admin:** `1234`
- **Mtazamaji:** `view`

## Kuendesha local
```bash
node server.js
```
Fungua: http://localhost:3000

## Kuweka ONLINE (Railway) — hatua kwa hatua

### 1. Weka mradi kwenye GitHub
1. Fungua https://github.com (unda account kama huna)
2. Bofya **New repository**
3. Jina: `maji-manager` (public au private)
4. Upload faili hizi:
   - `server.js`
   - `package.json`
   - `public/index.html`
   - `README.md`
   - `.gitignore`

### 2. Deploy kwenye Railway
1. Fungua https://railway.app
2. Login na **GitHub**
3. **New Project** → **Deploy from GitHub repo**
4. Chagua repo `maji-manager`
5. Subiri deploy ikamilike (dakika 1–2)
6. **Settings** → **Networking** → **Generate Domain**
7. Utapata link kama:
   `https://maji-manager-production-xxxx.up.railway.app`

### 3. Ingia
Fungua link hiyo → login:
- Admin: `1234`
- Mtazamaji: `view`

**Badilisha password** mara moja (Mipangilio).

## Onyo muhimu kuhusu data
Kwenye **Railway free plan**, data.json inaweza kufutwa server inapo-restart.
Kwa data salama:
- Railway: ongeza **Volume** (Settings → Volumes), mount path `/app`
- Au tumia VPS (Contabo ~$4/mwezi) — data inabaki permanent

## Render.com (njia nyingine)
1. https://render.com → New → Web Service
2. Connect GitHub
3. Start Command: `node server.js`
4. Create → utapata link ya bure

## Muundo wa faili
```
maji-server-v2/
  server.js
  package.json
  public/index.html
  data.json          (inatengenezwa automatic)
  README.md
```
