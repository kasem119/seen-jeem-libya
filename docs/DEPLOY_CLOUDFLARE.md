# دليل نشر سين جيم ليبيا على Cloudflare (الإنتاج)

هذا الدليل يشرح خطوة بخطوة كيفية نشر تطبيق **سين جيم ليبيا** على بنية **Cloudflare Workers + D1 + R2** باستخدام `@opennextjs/cloudflare` و `wrangler` بشكل قابل للتكرار 100% ومن قاعدة بيانات فارغة، مع ضمان عدم اعتماد أي سؤال تلقائياً في الإنتاج قبل مراجعة المالك (`owner`).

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

لا تضع أي أسرار في المستودع أبداً. التطبيق يطبّق سياسة **الإيقاف الآمن (`Fail-Closed`)** في الإنتاج ولن يقبل أي جلسة إدارة إذا غاب `ADMIN_JWT_SECRET`.

عيّن مفتاح توقيع جلسات الإدارة (`ADMIN_JWT_SECRET` — بطول لا يقل عن 32 حرفاً عشوائياً) عبر Wrangler:

```bash
pnpm --filter @sjl/web exec wrangler secret put ADMIN_JWT_SECRET
```

_(لتوليد مفتاح عشوائي قوي من 48 بايت:)_

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 4. تطبيق ترحيلات قاعدة البيانات (Remote D1 Migrations)

```bash
pnpm --filter @sjl/web exec wrangler d1 migrations apply DB --remote
```

---

## 5. بذر الفئات الـ 10 والأغلفة وحساب المالك والأسئلة في الإنتاج (بدون اعتماد تلقائي)

1. **تحقق من سلامة وصحة جميع ملفات الأسئلة قبل البذر:**

   ```bash
   pnpm content:validate
   ```

2. **ارفع أغلفة الفئات الـ 10 إلى حاوية R2 الإنتاجية (`seen-jeem-libya-media`) مع تحديد `--content-type` صراحةً لكل صيغة:**

   _(في Linux / macOS / WSL Bash):_

   ```bash
   for file in content/media/categories/*.jpg; do
     name=$(basename "$file")
     pnpm --filter @sjl/web exec wrangler r2 object put "seen-jeem-libya-media/categories/$name" --file="$file" --content-type="image/jpeg" --remote
   done

   for file in content/media/categories/*.svg; do
     name=$(basename "$file")
     pnpm --filter @sjl/web exec wrangler r2 object put "seen-jeem-libya-media/categories/$name" --file="$file" --content-type="image/svg+xml" --remote
   done
   ```

   _(في Windows PowerShell):_

   ```powershell
   Get-ChildItem content/media/categories/* -Include *.jpg,*.svg | ForEach-Object {
     $ct = if ($_.Extension -eq ".svg") { "image/svg+xml" } else { "image/jpeg" }
     pnpm --filter @sjl/web exec wrangler r2 object put "seen-jeem-libya-media/categories/$($_.Name)" --file="$($_.FullName)" --content-type="$ct" --remote
   }
   ```

   > **ملاحظة أمنية:** مسار `/api/media/[...key]` يقدّم ملفات `.svg` بترويسة `Content-Security-Policy: sandbox; default-src 'none'; style-src 'unsafe-inline'` مع `X-Content-Type-Options: nosniff` لمنع أي تنفيذ لشفرات مضمّنة (Stored XSS).

3. **ولّد ملف SQL الإنتاجي المستقل (`--production` يفرض `status = 'pending_review'` لجميع الـ 180 سؤالاً ولا يعتمد أي عينة تلقائياً أبداً، ويتجاهل `.dev.vars` المحلي):**

   _(في Linux / macOS / WSL Bash):_

   ```bash
   SEED_ADMIN_EMAIL="owner@yourdomain.ly" \
   SEED_ADMIN_PASSWORD="<StrongOwnerPasswordAtLeast16Chars>" \
   node --experimental-strip-types scripts/seed-local.mjs --production --emit-sql apps/web/.wrangler/seed-production.sql
   ```

   _(في Windows PowerShell):_

   ```powershell
   $env:SEED_ADMIN_EMAIL = "owner@yourdomain.ly"
   $env:SEED_ADMIN_PASSWORD = "<StrongOwnerPasswordAtLeast16Chars>"
   node --experimental-strip-types scripts/seed-local.mjs --production --emit-sql apps/web/.wrangler/seed-production.sql
   Remove-Item Env:SEED_ADMIN_EMAIL, Env:SEED_ADMIN_PASSWORD
   ```

   تأكد من مخرجات الأمر أنها تطبع **`0 auto-approved`** (صفر أسئلة معتمدة تلقائياً).

4. **نفّذ ملف البذر في D1 الإنتاجي ثم احذف ملف SQL المؤقت فوراً:**
   ```bash
   pnpm --filter @sjl/web exec wrangler d1 execute DB --remote --file=.wrangler/seed-production.sql
   rm -f apps/web/.wrangler/seed-production.sql
   ```
   _(إعادة تشغيل هذا البذر لاحقاً آمنة وتستعمل `ON CONFLICT DO UPDATE` لتحديث نصوص الأسئلة والمصادر مع الحفاظ التام على حالات المراجعة `status` وقرارات المالك في D1)._

---

## 6. التحقق النهائي ثم النشر (Deploy)

1. شغّل فحوصات الجودة الكاملة قبل النشر:

   ```bash
   pnpm format:check
   pnpm typecheck
   pnpm lint
   pnpm test
   pnpm content:validate
   ```

2. انشر التطبيق عبر OpenNext على Cloudflare Workers:
   ```bash
   pnpm deploy
   ```
   _(ملاحظة لمستخدمي Windows: يُنصح بتشغيل `pnpm deploy` أو `pnpm preview` داخل **WSL / Linux** أو عبر GitHub Actions لضمان توافق بناء OpenNext الكامل)._

---

## 7. بوابة التحقق وما بعد النشر (Post-Deploy Verification Gate)

قبل فتح اللعبة للجمهور، نفّذ الخطوات الإلزامية التالية بالترتيب:

1. افتح `https://<your-domain>/api/health` وتأكد أن الاستجابة `200`:
   ```json
   { "ok": true, "data": { "status": "ok", "db": true, "r2": true } }
   ```
2. افتح `https://<your-domain>/admin/questions` بدون تسجيل دخول وتأكد أن الخادم (`middleware.ts`) يحوّلك فوراً (`307/302`) إلى `/admin/login`.
3. سجّل الدخول في `/admin/login` بحساب `owner`، راجع الأسئلة ومصادرها، واعتمد (`approved`) **ما لا يقل عن 6 فئات** بواقع **≥ 6 أسئلة معتمدة لكل فئة** (سؤالان معتمدان على الأقل لكل مستوى `200` و `400` و `600`).
4. تحقّق من جاهزية الفئات عبر `https://<your-domain>/api/catalog/categories` (`isPlayable: true` لـ 6 فئات على الأقل وتحميل أغلفة `/api/media/categories/...` برمز `200`).
5. افتح `https://<your-domain>/setup` ونفّذ مباراة تجريبية كاملة قبل الإعلان الرسمي.
6. _(موصى به للإنتاج):_ فعّل قاعدة **Cloudflare WAF Rate Limiting** على مسار `POST /api/admin/auth/login`، وفعّل **Cloudflare Access** كطبقة حماية إضافية أمام `/admin/*`.
