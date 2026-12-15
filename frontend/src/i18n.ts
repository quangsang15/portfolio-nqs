import i18n from "i18next";
import { initReactI18next } from "react-i18next";

export const SUPPORTED_LOCALES = ["en", "vi"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export function isLocale(value: string | undefined): value is Locale {
  return value === "en" || value === "vi";
}

/**
 * Neutral sample copy for the Phase B prototype. Shared facts (ids, order)
 * live in code; only human-readable text is localised here. EN and VI must
 * stay in complete parity — enforced by i18n.test.ts.
 */
export const resources = {
  en: {
    translation: {
      meta: {
        title: "Portfolio — Phase B prototype",
      },
      a11y: {
        skipToContent: "Skip to content",
        mainNavigation: "Main navigation",
        languageLabel: "Language",
        scrollProgress: "Scroll progress of the reveal",
      },
      nav: {
        brand: "SPECTRAL",
        brandSuffix: "Portfolio sample",
        experience: "Experience",
        work: "Work",
        principles: "Principles",
        contact: "Contact",
      },
      motion: {
        label: "Motion options",
        explanation:
          "Your device requests reduced motion. You can try the full 3D motion for this visit; it may include substantial movement.",
        unavailable:
          "The full 3D experience is unavailable. The reduced-motion view remains active.",
        enable: "Try full motion",
        reset: "Return to reduced motion",
      },
      hero: {
        eyebrow: "Software engineering · Systems in motion",
        titleLine1: "A form that",
        titleLine2: "unfolds.",
        lead: "A continuous form unfolds to reveal connections between ideas, systems and experience. This is a neutral prototype sample, not a biography.",
        scrollHint: "Scroll to unfold",
        reverseHint: "Scroll back to return",
        skipIntro: "Skip to the work",
      },
      intro: {
        eyebrow: "The next experience",
        title: "What the opening reveals",
        lead: "The form opens to reveal three connection points. Select a point or use the links below to explore a sample study.",
        continueHint: "Keep scrolling to read it directly",
      },
      work: {
        eyebrow: "Selected work — sample entries",
        title: "Three sample studies",
        note: "Prototype sample content. Titles and outcomes are neutral placeholders until approved public material exists.",
        one: {
          tag: "Sample 01 · Interface",
          title: "Ledger, made legible",
          body: "A dense record system redrawn as a readable timeline, so long histories stay scannable without losing detail.",
        },
        two: {
          tag: "Sample 02 · System",
          title: "Realtime field board",
          body: "A live-updating board where remote stations report in, and every change is attributed, timed, and reversible.",
        },
        three: {
          tag: "Sample 03 · Motion",
          title: "Spatial story prototype",
          body: "A scroll-driven scene where layers separate to expose decisions — problem, structure, and result — in one motion.",
        },
      },
      principles: {
        eyebrow: "Working principles",
        title: "Reveal, do not decorate",
        one: {
          title: "Structure before spectacle",
          body: "Every motion must carry information: a layer opens because something was hidden inside it.",
        },
        two: {
          title: "Both languages, first-class",
          body: "Vietnamese and English are complete peers — same facts, same order, edited as natural prose in each.",
        },
        three: {
          title: "Direct access, always",
          body: "Content is reachable without finishing the animation: skip links, visible navigation, and a calm fallback.",
        },
      },
      contact: {
        eyebrow: "Contact",
        title: "Say hello",
        body: "Approved contact details will appear here. For this prototype, use the navigation above to reach any section directly.",
        top: "Back to the top",
      },
      footer: {
        note: "Phase B experimental prototype · Neutral sample content · Not the public site",
        fallback:
          "Fallback is active (reduced motion, no WebGL2, or a rendering failure): content is stacked in reading order.",
      },
    },
  },
  vi: {
    translation: {
      meta: {
        title: "Danh mục — Mẫu thử giai đoạn B",
      },
      a11y: {
        skipToContent: "Chuyển thẳng tới nội dung chính",
        mainNavigation: "Điều hướng chính",
        languageLabel: "Ngôn ngữ",
        scrollProgress: "Tiến độ cuộn của hiệu ứng mở hình thể",
      },
      nav: {
        brand: "SPECTRAL",
        brandSuffix: "Mẫu portfolio",
        experience: "Trải nghiệm",
        work: "Công việc",
        principles: "Nguyên tắc",
        contact: "Liên hệ",
      },
      motion: {
        label: "Tùy chọn chuyển động",
        explanation:
          "Thiết bị của bạn yêu cầu giảm chuyển động. Bạn có thể thử chuyển động 3D đầy đủ trong lần truy cập này; trải nghiệm có thể chuyển động nhiều.",
        unavailable:
          "Trải nghiệm 3D đầy đủ hiện không khả dụng. Chế độ giảm chuyển động vẫn được bật.",
        enable: "Thử chuyển động đầy đủ",
        reset: "Quay lại chế độ giảm chuyển động",
      },
      hero: {
        eyebrow: "Kỹ thuật phần mềm · Hệ thống chuyển động",
        titleLine1: "Một hình thể",
        titleLine2: "mở ra.",
        lead: "Một hình thể liên tục mở ra, hé lộ những kết nối giữa ý tưởng, hệ thống và trải nghiệm. Đây là mẫu thử với nội dung trung tính, không phải tiểu sử.",
        scrollHint: "Cuộn để mở hình thể",
        reverseHint: "Cuộn lên để quay lại",
        skipIntro: "Bỏ qua tới phần công việc",
      },
      intro: {
        eyebrow: "Trải nghiệm tiếp theo",
        title: "Những kết nối được hé lộ",
        lead: "Hình thể mở ra ba điểm kết nối. Chọn một điểm hoặc dùng các liên kết bên dưới để xem nghiên cứu mẫu.",
        continueHint: "Tiếp tục cuộn để đọc trực tiếp",
      },
      work: {
        eyebrow: "Công việc tiêu biểu — mục mẫu",
        title: "Ba nghiên cứu mẫu",
        note: "Nội dung mẫu của nguyên mẫu. Tên gọi và kết quả ở đây chỉ là nội dung mẫu trung tính, dùng tạm cho đến khi có tư liệu công khai đã được phê duyệt.",
        one: {
          tag: "Mẫu 01 · Giao diện",
          title: "Sổ ghi, trở nên dễ đọc",
          body: "Một hệ thống ghi chép dày đặc được vẽ lại thành dòng thời gian dễ đọc, để người đọc vẫn xem được cả một chặng lịch sử dài mà không bỏ sót chi tiết.",
        },
        two: {
          tag: "Mẫu 02 · Hệ thống",
          title: "Bảng theo dõi hiện trường theo thời gian thực",
          body: "Một bảng cập nhật trực tiếp, nơi các trạm ở xa báo cáo về, và mọi thay đổi đều được ghi lại nguồn gốc, thời điểm và có thể hoàn tác.",
        },
        three: {
          tag: "Mẫu 03 · Chuyển động",
          title: "Nguyên mẫu kể chuyện không gian",
          body: "Một cảnh được dẫn dắt bởi cuộn trang, nơi các lớp tách ra để lộ các quyết định — vấn đề, cấu trúc và kết quả — trong một chuyển động.",
        },
      },
      principles: {
        eyebrow: "Nguyên tắc làm việc",
        title: "Hé lộ, chứ không trang trí",
        one: {
          title: "Cấu trúc trước hiệu ứng",
          body: "Mọi chuyển động đều phải mang thông tin: một lớp mở ra vì có điều gì đó ẩn giấu bên trong.",
        },
        two: {
          title: "Cả hai ngôn ngữ đều ngang hàng",
          body: "Tiếng Việt và tiếng Anh hoàn toàn tương đương — cùng dữ kiện, cùng thứ tự, được biên tập thành văn tự nhiên ở mỗi ngôn ngữ.",
        },
        three: {
          title: "Luôn vào được trực tiếp",
          body: "Người đọc vào được nội dung mà không cần xem hết hiệu ứng: liên kết bỏ qua, mục điều hướng luôn hiển thị và một phương án dự phòng nhẹ nhàng.",
        },
      },
      contact: {
        eyebrow: "Liên hệ",
        title: "Xin chào",
        body: "Thông tin liên hệ đã được phê duyệt sẽ xuất hiện tại đây. Với nguyên mẫu này, hãy dùng mục điều hướng phía trên để đi thẳng đến bất kỳ phần nào.",
        top: "Về đầu trang",
      },
      footer: {
        note: "Nguyên mẫu thử nghiệm giai đoạn B · Nội dung mẫu trung tính · Không phải trang công khai",
        fallback:
          "Đang bật chế độ dự phòng (giảm chuyển động, không WebGL2 hoặc lỗi hiển thị): nội dung được xếp theo thứ tự đọc.",
      },
    },
  },
} as const;

void i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
