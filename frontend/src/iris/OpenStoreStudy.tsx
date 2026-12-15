import { Link } from "react-router-dom";
import type { Locale } from "../i18n";
import css from "./OpenStoreStudy.module.css";

type Props = {
  locale: Locale;
  back: string;
  journey: string;
};

const copy = {
  vi: {
    back: "Về danh sách dự án",
    journey: "Hành trình",
    date: "Bắt đầu tháng 11/2026",
    status: "Đã ra mắt, vẫn đang phát triển",
    intro:
      "Ở quê mình, nhiều người gặp khó khi dùng công nghệ. Mình muốn người mở OpenStore lần đầu cũng biết ngay phải bấm vào đâu để xem cửa hàng hay tìm một món đồ.",
    visit: "Mở OpenStore",
    heading: "Ba lựa chọn khi thiết kế",
    decisions: [
      [
        "Để tính năng ngay trước mắt",
        "Mình đặt các tính năng ngay trên màn hình chính để người dùng đỡ mất công tìm kiếm.",
      ],
      [
        "Nói rõ mỗi nút làm gì",
        "Mình mô tả rõ từng tính năng để người dùng biết điều gì sẽ xảy ra trước khi bấm.",
      ],
      [
        "Tính đến cả máy đời cũ",
        "Nhiều người ở quê mình vẫn dùng thiết bị cũ. Mình ưu tiên giao diện ưa nhìn, dễ dùng và giảm dung lượng trang để web chạy mượt hơn trên những máy ấy.",
      ],
    ],
  },
  en: {
    back: "Back to projects",
    journey: "Journey",
    date: "Started in November 2026",
    status: "Live and still in development",
    intro:
      "Many people in my hometown find technology hard to use. I want someone opening OpenStore for the first time to know right away where to tap to browse stores or find a product.",
    visit: "Visit OpenStore",
    heading: "Three design choices",
    decisions: [
      [
        "Keep features in sight",
        "I put the features on the main screen so people can spot what they need and choose it easily.",
      ],
      [
        "Say what each button does",
        "I use plain descriptions of each action so people know what to expect before they tap.",
      ],
      [
        "Design for older devices",
        "Many people back home still use older devices. I kept the interface simple and easy on the eyes, and reduced the page weight to help it run smoothly on those devices.",
      ],
    ],
  },
} as const;

export function OpenStoreStudy({ locale, back, journey }: Props) {
  const t = copy[locale];
  return (
    <article className={css.caseStudy} aria-labelledby="openstore-title">
      <div className={css.intro}>
        <h1 id="openstore-title" tabIndex={-1}>
          OpenStore
        </h1>
        <Link to={back}>
          <span aria-hidden="true">←</span> {t.back}
        </Link>
        <div className={css.details}>
          <time dateTime="2026-11">{t.date}</time>
          <span>{t.status}</span>
        </div>
        <p>{t.intro}</p>
        <div className={css.actions}>
          <a
            className={css.visit}
            href="https://openstore.muasam.workers.dev/"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.visit} <span aria-hidden="true">↗</span>
          </a>
          <Link to={journey}>
            {t.journey} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
      <div className={css.notes}>
        <h2>{t.heading}</h2>
        <ol>
          {t.decisions.map(([title, body], i) => (
            <li key={i}>
              <span aria-hidden="true">0{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </article>
  );
}
