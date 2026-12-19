# Orbito

Orbito is a local-first personal workspace for tasks, projects, calendar events, habits, and notes. Data stays in the browser in IndexedDB, with no account or backend.

**Features**
- Tasks with priorities, tags, subtasks, recurrence, and due dates/times
- Project pages and Kanban boards with custom columns
- Month, week, day, and agenda calendar views
- Habit tracking, notes, dashboard, and insights
- English (Gregorian, 12-hour) and Persian (Jalali, 24-hour, RTL) interfaces
- Light/dark themes, backup/restore, and keyboard navigation

**Stack**
Next.js 16, React 19, TypeScript, Tailwind CSS 4, Radix UI, Dexie, Zustand, Recharts.

**Run**
```bash
npm install
npm run dev
```
Open http://localhost:3000.

**Checks**
```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

**Deploy to GitHub Pages**
- Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which builds a static export and publishes it to https://alih2k.github.io/Orbito/.
- One-time setup: in the repository, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
- To build the static export locally, run `npm run build:pages`. It writes to `out/` using `/Orbito` as the base path; set `NEXT_PUBLIC_BASE_PATH` to override the base path (for example, an empty value for a custom domain).

---

# اوربیتو

اوربیتو یک فضای کاری شخصی و محلی برای مدیریت کارها، پروژه‌ها، رویدادهای تقویم، عادت‌ها و یادداشت‌هاست. داده‌ها در مرورگر و در IndexedDB ذخیره می‌شوند و به حساب کاربری یا سرور نیاز ندارد.

**امکانات**
- کارها با اولویت، برچسب، زیرکار، تکرار و تاریخ/ساعت سررسید
- صفحه پروژه و برد کانبان با ستون‌های سفارشی
- نمایش‌های ماهانه، هفتگی، روزانه و برنامه پیش‌رو در تقویم
- پیگیری عادت‌ها، یادداشت‌ها، داشبورد و بینش‌ها
- رابط انگلیسی (میلادی، ۱۲ ساعته) و فارسی (جلالی، ۲۴ ساعته، راست‌به‌چپ)
- پوسته روشن/تاریک، پشتیبان‌گیری و بازیابی، و پیمایش با صفحه‌کلید

**فناوری‌ها**
Next.js 16، React 19، TypeScript، Tailwind CSS 4، Radix UI، Dexie، Zustand، Recharts.

**اجرا**
```bash
npm install
npm run dev
```
سپس http://localhost:3000 را باز کنید.

**بررسی‌ها**
```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

**استقرار در GitHub Pages**
- با هر push به شاخه `main`، گردش‌کار `.github/workflows/deploy-pages.yml` خروجی ایستا را می‌سازد و در https://alih2k.github.io/Orbito/ منتشر می‌کند.
- تنظیم یک‌باره: در مخزن به **Settings → Pages → Build and deployment** بروید و **Source** را روی **GitHub Actions** قرار دهید.
- برای ساخت محلی خروجی ایستا، `npm run build:pages` را اجرا کنید. خروجی در پوشه `out/` با مسیر پایه `/Orbito` ساخته می‌شود؛ برای تغییر مسیر پایه (مثلاً مقدار خالی برای دامنه اختصاصی) `NEXT_PUBLIC_BASE_PATH` را تنظیم کنید.
