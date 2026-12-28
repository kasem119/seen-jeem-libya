# دليل نشر سين جيم ليبيا على Cloudflare (الإنتاج)

هذا الدليل يشرح خطوة بخطوة كيفية نشر تطبيق **سين جيم ليبيا** على بنية **Cloudflare Workers + D1 + R2** باستخدام `@opennextjs/cloudflare` و `wrangler`.

---

## 1. المتطلبات المسبقة

- Node.js `>= 22` و `pnpm` (`corepack enable`).
- حساب Cloudflare مفعّل مع Workers و D1 و R2.
- تسجيل الدخول في Wrangler:

```bash
pnpm --filter @sjl/web exec wrangler login
```

---

## 2. إنشاء قاعدة بيانات D1 وحاوية R2 للإنتاج

1. أنشئ قاعدة بيانات D1:
   ```bash
   pnpm --filter @sjl/web exec wrangler d1 create seen-jeem-libya
   ```
   انسخ قيمة **`database_id`** التي يطبعها الأمر وضعها في `apps/web/wrangler.jsonc` مكان المعرّف المؤقت (`00000000-0000-0000-0000-000000000000`).

2. أنشئ حاوية R2 لتخزين الصور والوسائط:
   ```bash
   pnpm --filter @sjl/web exec wrangler r2 bucket create seen-jeem-libya-media
   ```

---

## 3. ضبط الأسرار الإنتاجية (Secrets)

لا تضع أي أسرار في المستودع أبداً. عيّن مفتاح توقيع جلسات الإدارة (`ADMIN_JWT_SECRET` — بطول لا يقل عن 32 حرفاً عشوائياً) عبر Wrangler:

```bash
pnpm --filter @sjl/web exec wrangler secret put ADMIN_JWT_SECRET
```

*(لتوليد مفتاح عشوائي قوي من 48 بايت:)*
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 4. تطبيق ترحيلات قاعدة البيانات (Remote D1 Migrations)

```bash
pnpm --filter @sjl/web exec wrangler d1 migrations apply DB --remote
```

---

## 5. بذر الفئات الـ 10 والأغلفة وحساب المالك في الإنتاج

1. تأكد من سلامة جميع ملفات الأسئلة قبل البذر:
   ```bash
   pnpm content:validate
   ```

2. ارفع أغلفة الفئات الـ 10 إلى حاوية R2 الإنتاجية (`seen-jeem-libya-media`):
   ```bash
   for file in content/media/categories/*.{jpg,svg}; do
     name=$(basename "$file")
     pnpm --filter @sjl/web exec wrangler r2 object put "seen-jeem-libya-media/categories/$name" --file="$file" --remote
   done
   ```
   *(في Windows PowerShell:)*
   ```powershell
   Get-ChildItem content/media/categories/* -Include *.jpg,*.svg | ForEach-Object {
     pnpm --filter @sjl/web exec wrangler r2 object put "seen-jeem-libya-media/categories/$($_.Name)" --file="$($_.FullName)" --remote
   }
   ```

3. لبذر الفئات وحساب المالك والأسئلة في D1 الإنتاجي، استخدم أمر `wrangler d1 execute DB --remote --file=<seed.sql>` (يُفضّل إبقاء `SEED_APPROVE_SAMPLE=false` في الإنتاج حتى يراجع المالك الأسئلة ويعتمدها رسمياً من `/admin/questions`).

---

## 6. التحقق النهائي ثم النشر (Deploy)

1. شغّل فحوصات الجودة الكاملة قبل النشر:
   ```bash
   pnpm typecheck
   pnpm lint
   pnpm test
   pnpm content:validate
   ```

2. انشر التطبيق عبر OpenNext على Cloudflare Workers:
   ```bash
   pnpm deploy
   ```
   *(ملاحظة لمستخدمي Windows: يُنصح بتشغيل `pnpm deploy` أو `pnpm preview` داخل **WSL / Linux** أو عبر GitHub Actions لضمان توافق بناء OpenNext الكامل).*

---

## 7. فحوصات ما بعد النشر (Post-Deploy Smoke Check)

1. افتح `https://<your-domain>/api/health` وتأكد أن الاستجابة:
   ```json
   { "ok": true, "data": { "status": "ok", "db": true, "r2": true } }
   ```
2. افتح `https://<your-domain>/admin/login` وسجّل دخولك بحساب `owner` واعتمد على الأقل 6 فئات (بواقع ≥6 أسئلة معتمدة لكل فئة: 2 لكل مستوى `200/400/600`).
3. افتح `https://<your-domain>/setup` وجرّب جولة كاملة من الهاتف والكمبيوتر والتلفاز.
4. *(اختياري وموصى به للأمان الإضافي):* فعّل **Cloudflare Access** لحماية مسار `/admin/*` بطبقة تحقق إضافية، وفعّل **Cloudflare Web Analytics** (بدون كوكيز).
