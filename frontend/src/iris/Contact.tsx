import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Locale } from "../i18n";
import css from "./Contact.module.css";
import { noteInput, stopWriting } from "./writing";
import type { useMessage } from "./useMessage";
import { messageLimit, emailLimit } from "../lib/message";

const copy = {
  vi: {
    profiles: "Hồ sơ của Sáng",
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
    ready: "Lời nhắn sẽ được chuyển đến email của Sáng.",
    email: "Email để Sáng trả lời (không bắt buộc)",
    send: "Gửi",
    confirm: "Gửi lời nhắn này đến Sáng?",
    confirmSend: "Xác nhận gửi",
    cancel: "Huỷ",
    sending: "Đang gửi…",
    accepted: "Dịch vụ email đã nhận lời nhắn để chuyển đến Sáng.",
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
    profiles: "Sáng’s profiles",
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
    ready: "Your message will be forwarded to Sáng by email.",
    email: "Email for a reply (optional)",
    send: "Send",
    confirm: "Send this message to Sáng?",
    confirmSend: "Confirm send",
    cancel: "Cancel",
    sending: "Sending…",
    accepted:
      "The email service has accepted your message for delivery to Sáng.",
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
  active: boolean;
  url: (depth: number, page?: number) => string;
  form: ReturnType<typeof useMessage>;
};

export function Contact({ locale, message, active, url, form }: ContactProps) {
  const t = copy[locale];
  const { draft, email, status, enabled, sending, complete, mode } = form;
  const input = useRef<HTMLTextAreaElement>(null);
  const [feedback, setFeedback] = useState<"copied" | "select" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const confirmWebsite = useRef("");
  const pane = useRef<HTMLDivElement>(null);
  const snapshot = useRef<{
    message: boolean;
    top: string;
    height: string;
  } | null>(null);
  // The router commits before the next WebGL frame. Start with the actual
  // previous box (including an interrupted return) before the first paint.
  useLayoutEffect(() => {
    const panel = pane.current;
    if (!panel || !active) {
      snapshot.current = null;
      return;
    }
    const measure = () => ({
      message,
      top: panel.offsetTop + "px",
      height: panel.offsetHeight + "px",
    });
    const previous = snapshot.current;
    const next = measure();
    let motion: Animation | undefined;
    if (previous && previous.message !== message) {
      motion = panel.animate(
        [
          {
            top: previous.top,
            height: previous.height,
            maxHeight: previous.height,
          },
          { top: next.top, height: next.height, maxHeight: next.height },
        ],
        { duration: 680, easing: "cubic-bezier(.4,0,.16,1)" },
      );
    }
    const observer = new ResizeObserver(() => {
      snapshot.current = measure();
    });
    observer.observe(panel);
    return () => {
      observer.disconnect();
      motion?.cancel();
    };
  }, [message, active]);

  useLayoutEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
  }, [message]);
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
      <div
        className={css.pane}
        ref={pane}
        data-desk={message ? "message" : "connect"}
      >
        {message ? (
          <form
            method="post"
            action="/api/contact"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setFeedback(null);
              if (!enabled || sending || complete || !draft.trim()) return;
              confirmWebsite.current = String(
                new FormData(event.currentTarget).get("website") ?? "",
              );
              setConfirming(true);
            }}
          >
            <label htmlFor="message-draft">{t.label}</label>
            <p id="draft-note">{t[mode]}</p>
            <textarea
              id="message-draft"
              data-cue="draft"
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
              onInput={(e) => {
                if (active && e.isTrusted) noteInput(e.currentTarget);
              }}
              onBlur={(e) => stopWriting(e.currentTarget)}
              onChange={(e) => {
                form.editDraft(e.target.value);
                setFeedback(null);
                setConfirming(false);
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
                  data-cue="reply"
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
                    setConfirming(false);
                  }}
                />
              </>
            )}
            <input hidden name="website" tabIndex={-1} autoComplete="off" />
            <div className={css.buttons}>
              <button
                className={css.action}
                type="submit"
                disabled={
                  !enabled || sending || complete || !draft.trim() || confirming
                }
              >
                {sending ? t.sending : t.send}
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
            {confirming && (
              <div className={css.confirm} role="group" aria-label={t.confirm}>
                <p>{t.confirm}</p>
                <div className={css.buttons}>
                  <button
                    className={css.action}
                    type="button"
                    autoFocus
                    disabled={sending}
                    onClick={() => {
                      setConfirming(false);
                      input.current?.focus();
                    }}
                  >
                    {t.cancel}
                  </button>
                  <button
                    className={`${css.action} ${css.confirmSend}`}
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      setConfirming(false);
                      void form.send(confirmWebsite.current);
                    }}
                  >
                    {t.confirmSend}
                  </button>
                </div>
              </div>
            )}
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
            <nav aria-label={t.profiles} className={css.profiles}>
              <a
                data-cue="github"
                href="https://github.com/quangsang15"
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M8 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm0 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM21 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM5.5 8.5v7M18.5 8.5C18.5 16 10 10 7 16" />
                </svg>
                <b>GitHub</b> <span aria-hidden="true">↗</span>
              </a>
              <a
                data-cue="linkedin"
                href="https://www.linkedin.com/in/nguyenquang-sang/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M4 9v11m6-11v11m0-6a5 5 0 0 1 10 0v6" />
                  <circle cx="4" cy="4" r="1" />
                </svg>
                <b>LinkedIn</b> <span aria-hidden="true">↗</span>
              </a>
            </nav>
            <h2>{t.invitation}</h2>
            <p>{t[mode]}</p>
            <Link className={css.action} data-cue="compose" to={url(7)}>
              {draft.trim() && !complete ? t.resume : t.write}
              <span aria-hidden="true">→</span>
            </Link>
          </>
        )}
      </div>
      <i className={css.grip} aria-hidden="true" data-grip="" />
    </>
  );
}
