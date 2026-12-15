import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Locale } from "../i18n";
import css from "./Contact.module.css";
import type { useMessage } from "./useMessage";
import { messageLimit, emailLimit } from "../lib/message";

const copy = {
  vi: {
    contact: "Liên hệ",
    message: "Gửi lời nhắn",
    projects: "Dự án",
    home: "Về đầu",
    invitation: "Bạn muốn nhắn gì cho Sáng?",
    write: "Soạn lời nhắn",
    resume: "Tiếp tục soạn",
    label: "Lời nhắn cho Sáng",
    hint: "Một câu hỏi, một ý tưởng hay lời chào…",
    checking: "Đang kiểm tra kênh nhận thư…",
    disabled:
      "Gửi email chưa được bật. Bạn có thể sao chép bản nháp trước khi tải lại trang.",
    mock: "Chế độ thử chỉ lưu lời nhắn tạm thời trong bộ nhớ. Không gửi email thật.",
    live: "Lời nhắn sẽ được chuyển đến email của Sáng.",
    email: "Email để Sáng trả lời (không bắt buộc)",
    send: "Gửi",
    test: "Gửi thử",
    sending: "Đang gửi…",
    accepted: "Dịch vụ email đã nhận lời nhắn để chuyển đến Sáng.",
    mocked: "Đã nhận bản thử trong bộ nhớ. Không có email nào được gửi.",
    failed:
      "Chưa xác nhận được việc gửi. Bản nháp vẫn còn, bạn có thể thử lại.",
    busy: "Lời nhắn đang được xử lý. Vui lòng đợi một chút.",
    limited: "Bạn gửi quá nhanh. Hãy thử lại sau một phút.",
    invalidEmail: "Vui lòng kiểm tra địa chỉ email hoặc để trống.",
    invalid: "Vui lòng nhập lời nhắn hợp lệ, tối đa 2.000 ký tự.",
    copy: "Sao chép",
    copied: "Đã sao chép lời nhắn.",
    select: "Hãy dùng lệnh Sao chép trên thiết bị.",
  },
  en: {
    contact: "Contact",
    message: "Send a message",
    projects: "Projects",
    home: "Back to start",
    invitation: "What would you like to tell Sáng?",
    write: "Write a message",
    resume: "Continue writing",
    label: "Message for Sáng",
    hint: "A question, an idea or a quick hello…",
    checking: "Checking email availability…",
    disabled:
      "Email is off. You can copy your draft before reloading the page.",
    mock: "Test mode keeps messages temporarily in memory. No email will be sent.",
    live: "Your message will be forwarded to Sáng by email.",
    email: "Email for a reply (optional)",
    send: "Send",
    test: "Test send",
    sending: "Sending…",
    accepted:
      "The email service has accepted your message for delivery to Sáng.",
    mocked: "Test received in memory. No email was sent.",
    failed:
      "We couldn’t confirm delivery. Your draft is here for you to try again.",
    busy: "This message is already being processed. Please wait a moment.",
    limited: "Too many attempts. Try again in a minute.",
    invalidEmail: "Check the email address or leave it blank.",
    invalid: "Enter a valid message of up to 2,000 characters.",
    copy: "Copy",
    copied: "Message copied.",
    select: "Use your device’s Copy command.",
  },
} as const;

type ContactProps = {
  locale: Locale;
  message: boolean;
  url: (depth: number, page?: number) => string;
  form: ReturnType<typeof useMessage>;
};

export function Contact({ locale, message, url, form }: ContactProps) {
  const t = copy[locale];
  const { draft, email, status, enabled, sending, complete, mode } = form;
  const input = useRef<HTMLTextAreaElement>(null);
  const [feedback, setFeedback] = useState<"copied" | "select" | null>(null);
  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = pane.current;
    if (message && panel && ((status && !sending) || feedback))
      panel.scrollTop = panel.scrollHeight;
  }, [message, status, sending, feedback]);

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      if (input.current?.value === draft) setFeedback("copied");
    } catch {
      if (input.current?.value !== draft) return;
      input.current.focus();
      input.current.select();
      setFeedback("select");
    }
  }

  return (
    <>
      <div className={css.heading}>
        <h1 tabIndex={-1}>{message ? t.message : t.contact}</h1>
        <p>Nguyễn Quang Sáng</p>
        <Link to={url(message ? 6 : 2)}>
          <span aria-hidden="true">←</span>
          {message ? t.contact : t.projects}
        </Link>
        {message && (
          <Link to={url(0)}>
            {t.home}
            <span aria-hidden="true">↗</span>
          </Link>
        )}
      </div>
      <div className={css.pane} ref={pane}>
        {message ? (
          <form
            method="post"
            action="/api/contact"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setFeedback(null);
              void form.send(
                String(new FormData(event.currentTarget).get("website") ?? ""),
              );
            }}
          >
            <label htmlFor="message-draft">{t.label}</label>
            <p id="draft-note">{t[mode]}</p>
            <textarea
              id="message-draft"
              ref={input}
              aria-describedby="draft-note message-status"
              aria-invalid={status === "invalid"}
              placeholder={t.hint}
              maxLength={messageLimit}
              required
              readOnly={sending}
              autoComplete="off"
              spellCheck={false}
              value={draft}
              onChange={(e) => {
                form.editDraft(e.target.value);
                setFeedback(null);
              }}
            />
            {enabled && (
              <>
                <label className={css.email} htmlFor="reply-email">
                  {t.email}
                </label>
                <input
                  type="email"
                  id="reply-email"
                  inputMode="email"
                  autoComplete="email"
                  maxLength={emailLimit}
                  readOnly={sending}
                  value={email}
                  aria-invalid={status === "invalidEmail"}
                  aria-describedby="message-status"
                  onChange={(e) => {
                    form.editEmail(e.target.value);
                    setFeedback(null);
                  }}
                />
              </>
            )}
            <input hidden name="website" tabIndex={-1} autoComplete="off" />
            <div className={css.buttons}>
              <button
                className={css.action}
                type="submit"
                disabled={!enabled || sending || complete || !draft.trim()}
              >
                {sending ? t.sending : mode === "mock" ? t.test : t.send}
              </button>
              <button
                className={css.action}
                type="button"
                disabled={!draft.trim() || sending}
                onClick={copyDraft}
              >
                {t.copy}
              </button>
            </div>
            <div id="message-status" role="status" aria-live="polite">
              {status && (
                <span className={sending ? css.sr : undefined}>
                  {t[status]}
                </span>
              )}{" "}
              {feedback && t[feedback]}
            </div>
          </form>
        ) : (
          <>
            <h2>{t.invitation}</h2>
            <p>{t[mode]}</p>
            <Link className={css.action} to={url(7)}>
              {draft.trim() && !complete ? t.resume : t.write}
              <span aria-hidden="true">→</span>
            </Link>
          </>
        )}
      </div>
    </>
  );
}
