// 백엔드 날짜는 시간대가 없는 한국 시간 문자열이다. 브라우저도 한국 시간이라고 보고 그대로 해석한다.

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function parseLocal(value: string): Date {
  return new Date(value);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "";
  const d = parseLocal(value);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]}) ${hh}:${mm}`;
}

export function formatRelative(value: string): string {
  const diff = Date.now() - parseLocal(value).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}일 전`;
  return formatDateTime(value);
}

export type Urgency = "overdue" | "urgent" | "soon" | "later";

/** 마감까지 남은 시간과 급한 정도. 3시간 안이면 형광펜으로 칠한다 */
export function dueInfo(dueAt: string, now = Date.now()): { label: string; urgency: Urgency } {
  const diff = parseLocal(dueAt).getTime() - now;
  if (diff <= 0) return { label: "마감 지남", urgency: "overdue" };
  const minutes = Math.ceil(diff / 60000);
  if (minutes < 60) return { label: `${minutes}분 남음`, urgency: "urgent" };
  const hours = Math.floor(minutes / 60);
  if (hours < 3) return { label: `${hours}시간 ${minutes % 60}분 남음`, urgency: "urgent" };
  if (hours < 24) return { label: `${hours}시간 남음`, urgency: "soon" };
  return { label: `${Math.floor(hours / 24)}일 남음`, urgency: "later" };
}

/** <input type="datetime-local"> 값 (YYYY-MM-DDTHH:mm) */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatBytes(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

/** 숫자만 남긴 전화번호. 서버와 같은 규칙으로 미리 검사한다 */
export function phoneDigits(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export const isMobile = (value: string) => /^01[016789]\d{7,8}$/.test(phoneDigits(value));
export const isPhone = (value: string) => /^0\d{8,10}$/.test(phoneDigits(value));

/** 01012345678 → 010-1234-5678, 021234567 → 02-123-4567 */
export function formatPhone(value: string | null | undefined): string {
  if (!value) return "";
  const d = phoneDigits(value);
  if (d.startsWith("02")) {
    return d.length === 9 ? `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}` : `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6)}`;
  }
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  return d;
}

/**
 * 유튜브 주소에서 영상 ID(11자)를 꺼낸다. 서버(YouTubeUrls)와 같은 규칙이며, 화면에서는 미리보기에만 쓴다.
 * 최종 판단은 서버가 한다.
 */
export function youtubeId(input: string): string | null {
  const text = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const isYouTube = (h: string) => h === "youtube.com" || h.endsWith(".youtube.com") || h === "youtube-nocookie.com" || h.endsWith(".youtube-nocookie.com");
  let candidate: string | null = null;
  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (isYouTube(host)) {
    if (url.pathname === "/watch") candidate = url.searchParams.get("v");
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/);
      candidate = m ? m[1] : null;
    }
  }
  return candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
}

/** 쿠키를 덜 남기는 유튜브 재생 주소. rel=0: 끝난 뒤 같은 채널 영상만 추천 */
export const youtubeEmbedUrl = (videoId: string) => `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
export const youtubeThumbnail = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

/** 200 → "3:20", 3725 → "1:02:05" */
export function formatClock(totalSeconds: number): string {
  const t = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export const questionCategoryLabel = { HOMEWORK: "숙제", GENERAL: "일반", CONCERN: "고민" } as const;

/** 머문 시간: 40 → "1분 미만", 750 → "12분", 3900 → "1시간 5분" */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 1) return "1분 미만";
  if (minutes < 60) return `${minutes}분`;
  return minutes % 60 === 0 ? `${minutes / 60}시간` : `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`;
}

/** "3:20" → 200, "1:02:05" → 3725. 형식이 틀리면 null */
export function parseClock(text: string): number | null {
  const m = /^(\d{1,2}):([0-5]?\d)(?::([0-5]?\d))?$/.exec(text.trim());
  if (!m) return null;
  const [a, b, c] = [Number(m[1]), Number(m[2]), m[3] === undefined ? null : Number(m[3])];
  return c === null ? a * 60 + b : a * 3600 + b * 60 + c;
}

/**
 * 타임라인 글을 구간 목록으로 바꾼다. 한 줄에 "시간 내용" (유튜브 설명란의 타임라인을 그대로 붙여 넣어도 된다).
 * 예: "0:00 도입", "3:20 - 예제 1", "1:02:05 정리". 빈 줄은 건너뛰고, 틀린 줄은 errors 에 줄 번호로 알려 준다.
 */
export function parseTimeline(text: string): { chapters: { seconds: number; title: string }[]; errors: number[] } {
  const chapters: { seconds: number; title: string }[] = [];
  const errors: number[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = /^(\d{1,2}:\d{1,2}(?::\d{1,2})?)\s*[-–—:.)]?\s*(.+)$/.exec(line);
    const seconds = m ? parseClock(m[1]) : null;
    const title = m ? m[2].trim().slice(0, 100) : "";
    if (seconds === null || !title) errors.push(i + 1);
    else chapters.push({ seconds, title });
  });
  chapters.sort((a, b) => a.seconds - b.seconds);
  return { chapters, errors };
}

/** 구간 목록 → 타임라인 글 (고치기 화면에 채워 넣기) */
export const timelineText = (chapters: { seconds: number; title: string }[]) =>
  chapters.map((c) => `${formatClock(c.seconds)} ${c.title}`).join("\n");
