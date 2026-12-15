import i18n from "../i18n";

export const words = {
  en: {
    title: "See beyond",
    line: "the code.",
    language: "Language",
    enter: "Meet Sáng",
    back: "Back to the opening",
    field: "Software engineering",
    bio: "I’m interested in full-stack development and system architecture. I like to trace a single click from the interface to the server and back.",
    motion: "View in 3D",
    reduce: "Reduce motion",
    fallback: "Still view",
    home: "Opening",
    about: "About Sáng",
  },
  vi: {
    title: "Nhìn xa hơn",
    line: "dòng code.",
    language: "Ngôn ngữ",
    enter: "Gặp Sáng",
    back: "Về phần mở đầu",
    field: "Kỹ thuật phần mềm",
    bio: "Mình quan tâm đến lập trình full-stack và kiến trúc hệ thống. Mình muốn hiểu trọn hành trình của một cú nhấp chuột, từ giao diện đến máy chủ và ngược lại.",
    motion: "Bật 3D",
    reduce: "Giảm chuyển động",
    fallback: "Chế độ ảnh tĩnh",
    home: "Mở đầu",
    about: "Về Sáng",
  },
} as const;

for (const lang of ["en", "vi"] as const) {
  i18n.addResourceBundle(lang, "iris", words[lang]);
}
