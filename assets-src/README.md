# assets-src — realistik modellarning asl fayllari

Bu papkadagi fayllar git’ga **kiritilmaydi** (katta va qayta yuklab olish mumkin). Ulardan `npm run models:realistic`
siqilgan, qismlarga belgilangan GLB fayllarni `apps/web/public/models/real/` ga yaratadi — saytga faqat o‘sha fayllar chiqadi.

## 1. Sketchfab modellari (siz yuklab olasiz)

Sketchfab yuklash uchun akkaunt talab qiladi. Har bir havolani oching → tizimga kiring → **Download 3D Model** →
**glTF → GLB** (yoki “Autoconverted format (glb)”) ni tanlang. Faylni quyidagi nom bilan `assets-src/sketchfab/` ga saqlang:

| Saqlanadigan nom | Model | Muallif | Litsenziya |
|---|---|---|---|
| `heart-external.glb` | [Realistic Human Heart](https://sketchfab.com/3d-models/3f8072336ce94d18b3d0d055a1ece089) | neshallads | CC BY |
| `heart-section.glb` | [Cardiac Anatomy: Other Half Apical 4 Chamber](https://sketchfab.com/3d-models/b5cb86ff51504e95a7ed6b4f6cb78700) | eLearningUMCG | CC BY |
| `dna.glb` | [DNA](https://sketchfab.com/3d-models/60e95170b37549e3b45ee490b74bb112) | holoxica | CC BY |
| `earth-core.glb` | [Earth Core V2](https://sketchfab.com/3d-models/6ba6e494d58c4465a45d7df85bffe97b) | ipay | CC BY |

Yuklab olayotganda sahifadagi litsenziya hali ham **CC Attribution** ekanini tekshiring (muallif o‘zgartirgan bo‘lishi mumkin).
Agar Sketchfab faqat ZIP (glTF + teksturalar) bersa, ZIP’ni `assets-src/sketchfab/<nom>/` ga oching — xabar bering, skriptni
moslayman.

### Hujayra modellari

Tayyor GLB fayllar repozitoriyda. Qayta tayyorlash uchun [manba arxivi](https://github.com/1inandy/plantcellweb/tree/5bcf2963b0672d182389a90e9ad15c44ab5d6769) dagi `animal_cell/` va `plantcell/` papkalarini, glTF, binar fayl, teksturalar va litsenziyasi bilan birga, mos ravishda `assets-src/sketchfab/animal-cell/` va `assets-src/sketchfab/plant-cell/` ga nusxalang. So‘ng `npm run models:realistic` ni bajaring.

- [Animal cell - Downloadable](https://sketchfab.com/3d-models/animal-cell-downloadable-ddc40bb0900544959f02d3ff83c32615) — Lauri Purhonen, CC BY 4.0.
- [Plant Cell Organelles](https://sketchfab.com/3d-models/plant-cell-organelles-e61e7bdf8c8449a583b364f05e70289b) — CVallance, CC BY 4.0.

## 2. NASA teksturalari (allaqachon yuklangan)

`nasa/earth.jpg`, `nasa/mars.jpg`, `nasa/jupiter.jpg` —
[NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures) dan
(“Earth (A)”, “Mars”, “Jupiter”). NASA media qoidalari bo‘yicha erkin foydalaniladi.

## 3. BodyParts3D — anatomik yurak (avtomatik)

`sh apps/web/scripts/realistic/fetch-bodyparts3d.sh` rasmiy arxivlardan faqat yurak qismlarini oladi (HTTP range,
~12 MB): `bodyparts3d/` (4.0) va `bodyparts3d-v3/` (3.0, yuqoriroq aniqlik). Litsenziya: CC BY 4.0 —
“BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International”
([lic.html](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)). 3.0 fayllari sarlavhasida eski CC BY-SA 2.1 JP
yozuvi bor; ma’lumotlar bazasining hozirgi rasmiy litsenziyasi CC BY 4.0.

## 4. Ilmiy ma’lumotlar (avtomatik, akkauntsiz)

- `science/{h2o,ch4,co2,benzene}.sdf` — PubChem 3D konformerlari (CID 962, 297, 280, 241):
  `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/<CID>/record/SDF?record_type=3d`
- `science/1bna.pdb` — RCSB PDB 1BNA (B-DNK, rentgen): `https://files.rcsb.org/download/1BNA.pdb`
- `nasa/earth-bluemarble.jpg` — NASA Blue Marble (Wikimedia Commons: Land_ocean_ice_2048.jpg)
- NaCl va Yer qatlamlari jadval qiymatlaridan quriladi (Shannon 1976; PREM 1981) — fayl kerak emas.

## 5. Qurish

```powershell
npm run models:realistic
npm run models:realistic -- --inspect assets-src/sketchfab/heart-section.glb
```

`--inspect` modeldagi tugun, mesh va material nomlarini chiqaradi. Ular asosida
`apps/web/scripts/realistic/imports.ts` dagi `rules` (qaysi qism — qaysi dars komponenti) yoziladi, so‘ng model
`packages/shared/src/content/realistic.ts` ga mualliflik ma’lumoti bilan qo‘shiladi.
