import Link from "next/link";
import { BRAND } from "@/config/brand";
import { LaunchArt } from "@/components/game/launch-art";
import { Rules } from "@/components/game/rules";
import { LaunchCover } from "@/components/game/launch-cover";
import { ar } from "@/components/game/copy-ar";
import "@/styles/launch.css";

export const metadata = {
  description:
    "تحدّى أصحابك في اللمة مع سين جيم ليبيا. فريقين و36 سؤال على شاشة وحدة، بدون تحميل.",
  icons: {
    icon:
      "data:image/svg+xml," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="10" fill="#ffcb60"/><path d="M16 20c0-5-6-4-6-9s12-6 12 0" stroke="#102340" stroke-width="4" fill="none"/><circle cx="16" cy="25" r="2.3" fill="#102340"/></svg>',
      ),
  },
};

const categories = [
  ["lib-history.jpg", "تاريخ ليبيا"],
  ["lib-geography.jpg", "جغرافيا ومدن ليبيا"],
  ["football.jpg", "الكورة الليبية والعالمية"],
  ["lib-proverbs.svg", "أمثال وكلمات ليبية"],
  ["lib-cuisine.jpg", "أكلاتنا الليبية"],
  ["art-nostalgia.jpg", "فن ودراما وزمن الطيبين"],
  ["general.svg", "ثقافة عامة"],
  ["islamic.jpg", "دين وإسلاميات"],
  ["science-tech.jpg", "علوم وتقنية"],
  ["landmarks-pictures.jpg", "معالم وصور"],
] as const;
const aids = [
  ["×2", ar.double, "قبل ما يطلع السؤال، ضاعف نقاط فريقك لو جاوبت صح."],
  ["☎", ar.callFriend, "رنّ على صاحبك وخذ 30 ثانية زيادة للتشاور."],
  ["✓✓", ar.twoAnswers, "محتار بين إجابتين؟ جرّب الزوز في نفس الدور."],
] as const;
export default function HomePage() {
  return (
    <main className="launch-home">
      <nav aria-label="التنقل الرئيسي">
        <strong>
          <span aria-hidden="true">؟</span>
          {BRAND.nameAr}
        </strong>
        <div>
          <a href="#categories">الفئات</a>
          <a href="#aids">وسائل المساعدة</a>
        </div>
        <Link href="/setup">
          العب الآن <span aria-hidden="true">←</span>
        </Link>
      </nav>
      <section className="opening">
        <div>
          <p className="kicker">
            فريقين <i /> 6 فئات <i /> 36 سؤال
          </p>
          <h1>
            تحدّى أصحابك في اللمة..{" "}
            <em>
              من أكثر واحد
              <br />
              يفهم في ليبيا؟
            </em>
          </h1>
          <div className="launch-actions">
            <Link href="/setup">
              <svg
                width="22"
                height="24"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  d="M20 10Q23 12 20 14L6 22Q3 23 3 20V4Q3 1 6 2Z"
                  fill="currentColor"
                />
              </svg>
              ابدأ اللعب مجاناً الآن
            </Link>
            <Rules />
          </div>
          <p className="devices">
            <svg
              viewBox="0 0 32 26"
              width="29"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="1" y="2" width="24" height="17" rx="3" />
              <path d="M13 19v4m-7 0h13" />
              <rect x="21" y="9" width="10" height="16" fill="#0a192e" rx="2" />
            </svg>
            تشتغل مباشرة على التلفزيون والآيباد والموبايل بدون تحميل
          </p>
        </div>
        <LaunchArt />
      </section>
      <section id="categories">
        <h2>
          اختاروا من <b>10 فئات</b>
        </h2>
        <ul>
          {categories.map(([file, title]) => (
            <li key={file}>
              <LaunchCover file={file} />
              <h3>{title}</h3>
            </li>
          ))}
        </ul>
      </section>
      <section id="aids">
        <h2>
          لكل فريق <b>3 وسائل مساعدة</b>
        </h2>
        <ul>
          {aids.map(([icon, title, text]) => (
            <li key={title}>
              <span dir="ltr" aria-hidden="true">
                {icon}
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <footer>
        <strong>{BRAND.nameAr}</strong>
        <Link href="/admin/login" prefetch={false}>
          دخول الإدارة
        </Link>
      </footer>
    </main>
  );
}
