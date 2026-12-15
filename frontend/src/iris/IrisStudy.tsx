import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Locale } from "../i18n";
import css from "./Study.module.css";

type Props = {
  locale: Locale;
  page: number;
  toPage: (page: number) => string;
  back: string;
  timeline: string;
  techniques: string;
  share: string;
  active: boolean;
};

const study = {
  vi: {
    title: "Chi tiết dự án.",
    back: "Trở lại dự án",
    tabs: ["Tổng quan", "Cấu trúc", "So sánh"],
    timeline: "Quá trình dựng",
    techniques: "Kỹ thuật",
    share: "Chia sẻ",
    inspect: "Soi mặt kính",
    facts: ["24 lá kính", "2 dải", "140 × 10 ô mỗi lá"],
    articles: [
      [
        [
          "Từ Blender lên web",
          "Ở khung hình 62, hai dải kính của Iris gặp nhau tại một điểm sáng. Trên web, người xem có thể kéo hai dải ra và đổi góc nhìn.",
        ],
        [
          "Giữ ánh sáng khi kính mở",
          "Mỗi lá mang theo một dải sáng riêng. Khi bạn xoay cảnh, trình duyệt dùng góc nhìn mới để tính lại độ sáng ở các cạnh.",
        ],
      ],
      [
        [
          "Hình và ánh sáng",
          "Tệp GLB lưu hình dạng của từng lá. Ảnh PNG chứa 24 dải ánh sáng. Trình duyệt ghép mỗi dải lên đúng mặt kính.",
        ],
        [
          "Phản chiếu trên sàn",
          "Một máy quay thứ hai nhìn cảnh từ dưới sàn. Ảnh từ góc này được làm mờ để bóng phản chiếu chuyển động cùng các lá kính.",
        ],
      ],
    ],
    strip: "Dải ánh sáng",
    atlas:
      "Kéo để xem ánh sáng trên từng lá trước khi dải sáng uốn theo mặt kính.",
    diagram: "Chọn một thành phần để xem cách Iris hiển thị.",
    nodes: [
      "Khung hình 62 trong Blender xác định dáng kính và góc máy cho cảnh mở đầu.",
      "Hai nhóm Wave và Return có lần lượt 15 và 9 lá. Trình duyệt có thể di chuyển từng lá riêng.",
      "Mỗi dải trong quartz.png có 1.024 × 128 điểm ảnh. Khoảng đệm ngăn màu của hai lá liền kề lẫn vào nhau.",
      "Shader kết hợp màu từ ảnh PNG với hướng nhìn để tái hiện ánh sáng trên từng ô lưới.",
    ],
    live: "Kéo trên kính để thấy lưới bên trái và bề mặt bắt sáng bên phải.",
    still:
      "Lưới xác định độ cong của lá. Màu từ từng dải ánh sáng cùng các vệt sáng ở mép tạo cảm giác kính.",
    mesh: "Lưới trải phẳng · minh họa",
    surface: "Mặt kính · ảnh từ bản web",
  },
  en: {
    title: "Project details.",
    back: "Back to projects",
    tabs: ["Overview", "Structure", "Compare"],
    timeline: "Making Iris",
    techniques: "Techniques",
    share: "Share",
    inspect: "Inspect glass",
    facts: ["24 leaves", "2 banks", "140 × 10 cells per leaf"],
    articles: [
      [
        [
          "From Blender to the web",
          "At frame 62, the two banks of glass meet at a point of light. In the browser, you can pull them apart and change your viewpoint.",
        ],
        [
          "Light that follows the glass",
          "Each leaf carries its own strip of light. As you rotate the scene, the browser uses your new viewing angle to adjust the light along the edges.",
        ],
      ],
      [
        [
          "Shape and light",
          "A GLB file holds the shape of each leaf. A PNG stores 24 strips of light. The browser maps each strip onto the corresponding surface.",
        ],
        [
          "A reflection on the floor",
          "A second camera looks at the scene from below the floor. Its image is softened to create a reflection that moves with the leaves.",
        ],
      ],
    ],
    strip: "Light strip",
    atlas:
      "Drag to see the light on each leaf before the strip wraps around the glass.",
    diagram: "Select a component to see how Iris renders.",
    nodes: [
      "Frame 62 in Blender sets the shape of the glass and the camera angle for the opening view.",
      "Wave and Return contain 15 and 9 leaves respectively. The browser can move each leaf independently.",
      "Each strip in quartz.png measures 1,024 × 128 pixels. Padding keeps light from bleeding between adjacent strips.",
      "The shader combines colour from the PNG with the viewing direction to recreate the light on each mesh cell.",
    ],
    live: "Drag across the glass to see the mesh on the left and the shaded surface on the right.",
    still:
      "The grid defines the curve of each leaf. The colours in the light strips and highlights along the edges give the surface its glass finish.",
    mesh: "Unwrapped grid · illustration",
    surface: "Shaded glass · web capture",
  },
};

type Copy = (typeof study)[Locale];

function Atlas({ copy }: { copy: Copy }) {
  const [row, setRow] = useState(0);
  const leaf =
    (row < 15 ? "A" : "B") +
    String(row < 15 ? row + 1 : row - 14).padStart(2, "0");
  return (
    <div className={css.tool}>
      <label className={css.slider}>
        <span>
          {copy.strip} <b>{leaf}</b>
        </span>
        {/* Each row is 128px high with four pixels of padding on each side. */}
        <span className={css.strip}>
          <img
            alt=""
            src="/iris/quartz.png"
            draggable={false}
            style={{ transform: `translateY(${(-row * 100) / 24}%)` }}
          />
        </span>
        <input
          aria-label={copy.strip}
          type="range"
          min={0}
          max={23}
          value={row}
          aria-valuetext={leaf}
          onChange={(e) => setRow(e.currentTarget.valueAsNumber)}
        />
      </label>
      <p>{copy.atlas}</p>
    </div>
  );
}

const labels = ["Blender", "GLB", "PNG", "WebGL 2"];
function Diagram({ copy }: { copy: Copy }) {
  const [step, setStep] = useState(1);
  return (
    <div className={css.tool}>
      <div role="group" aria-label={copy.diagram} className={css.pipeline}>
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <path d="M24 50 C33 50 29 20 38 20 M62 20 C71 20 67 50 76 50" />
          <path d="M24 50 C33 50 29 80 38 80 M62 80 C71 80 67 50 76 50" />
        </svg>
        {labels.map((label, i) => (
          <button
            key={label}
            aria-pressed={i === step}
            onClick={() => setStep(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <p>{copy.diagram}</p>
      <div className={css.note} aria-live="polite" aria-atomic="true">
        <b>{labels[step]}</b>
        <p>{copy.nodes[step]}</p>
      </div>
    </div>
  );
}

function Still({ copy }: { copy: Copy }) {
  return (
    <div className={css.tool}>
      <div className={css.mesh} aria-hidden="true" />
      <p>{copy.mesh}</p>
      <img className={css.capture} alt="" src="/iris/opening-v02.jpg" />
      <p>{copy.surface}</p>
    </div>
  );
}

export function IrisStudy({
  locale,
  page,
  toPage,
  back,
  timeline,
  techniques,
  share,
  active,
}: Props) {
  const copy = study[locale];
  const live = page === 2 && active;
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sheet = frame.current;
    if (!sheet) return;
    // The columns scroll separately on short screens and together in portrait.
    sheet.scrollTop = 0;
    for (const pane of sheet.children) pane.scrollTop = 0;
  }, [page, live]);

  return (
    <div className={css.frame} data-live={live} ref={frame}>
      <div className={css.left}>
        <div className={css.intro}>
          <Link to={back} className={css.back}>
            <span aria-hidden="true">←</span>
            {copy.back}
          </Link>
          <h1 tabIndex={-1}>
            <span>04 / </span>
            {copy.title}
          </h1>
          <h2>
            Iris <small>Three.js</small>
            <small>WebGL 2</small>
          </h2>
          {page !== 2 && (
            <div className={css.facts}>
              {copy.facts.map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </div>
          )}
        </div>
        <div className={css.essay}>
          {page === 2 ? (
            <p>{live ? copy.live : copy.still}</p>
          ) : (
            copy.articles[page].map(([title, body]) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))
          )}
        </div>
        {page !== 2 && (
          <div className={css.actions}>
            <Link to={timeline}>{copy.timeline}</Link>
            <Link to={techniques}>{copy.techniques}</Link>
            <Link to={share}>{copy.share}</Link>
            <Link to={toPage(2)} replace>
              {copy.inspect} <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}
      </div>
      <div className={css.right}>
        <nav aria-label="Iris" className={css.pages}>
          {copy.tabs.map((tab, i) => (
            <Link
              key={i}
              to={toPage(i)}
              aria-current={i === page ? "page" : undefined}
              replace
            >
              <span aria-hidden="true">0{i + 1} / </span>
              {tab}
            </Link>
          ))}
        </nav>
        {page === 0 ? (
          <Atlas copy={copy} />
        ) : page === 1 ? (
          <Diagram copy={copy} />
        ) : (
          !active && <Still copy={copy} />
        )}
      </div>
    </div>
  );
}
