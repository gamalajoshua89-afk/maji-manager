# Mfumo wa Usimamizi wa Malipo ya Maji — Server Edition

Data zinahifadhiwa kwenye **server** (`data.json`). Chat ya wakazi, ujumbe na tag pia huhifadhiwa humo.

## Password za mwanzo
- **Admin:** `1234`
- **Mtazamaji:** `view`

## Chat ya wakazi
- Ingia kwa password ya Mtazamaji iliyowekwa na Admin.
- Chagua jina lako kwenye orodha ya wakazi.
- Andika ujumbe; tumia `@` kisha chagua jina la kum-tag.
- Arifa ya tag huonekana ndani ya mfumo wakati mkazi yupo mtandaoni.
- Ujumbe huhifadhiwa kwenye `data.json` na huonekana kwa watumiaji wote.

**Muhimu:** kwa kuwa wakazi wanatumia password moja na kuchagua jina, mfumo hauwezi kuthibitisha kuwa aliyechagua jina ndiye mwenyewe. Mtu mwenye password hiyo anaweza kujifanya mkazi mwingine.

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

## Kuingia kwa Email na Password

Mfumo sasa unatumia akaunti binafsi kwa kila mtumiaji:

- **Admin wa mwanzo:** `admin@majimanager.local`
- **Password ya mwanzo:** `1234` (badilisha mara tu baada ya kuingia kupitia Mipangilio).
- **Wakazi:** Admin anapaswa kufungua sehemu ya Wakazi, kuongeza au kuhariri mkazi, kuweka email yake na password ya angalau herufi 6. Mkazi ataingia kwa email na password hiyo.
- Kila mkazi anaingia moja kwa moja kwenye akaunti yake; jina lake la chat linatokana na akaunti hiyo, kwa hiyo hahitaji kuchagua jina baada ya kuingia.
- Admin anaweza kubadilisha email ya mkazi au kuweka password mpya kwa kuhariri taarifa za mkazi. Acha sehemu ya password tupu ili kuendelea kutumia password ya zamani.
- Password zinahifadhiwa zikiwa zimefanyiwa hashing kwenye server; hazirudishwi kwenye orodha ya wakazi.

**Muhimu kwa mfumo uliokuwa tayari unatumika:** taarifa za zamani za wakazi zinaendelea kuwepo, lakini kila mkazi lazima apewe email na password na Admin kabla hajaweza kuingia. Akaunti ya zamani ya Admin huhamishiwa moja kwa moja kwenye email ya mwanzo hapo juu, kwa kutumia password ya Admin iliyokuwepo kabla ya sasisho (kwa usakinishaji mpya ni `1234`).
