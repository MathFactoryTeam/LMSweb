"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { LectureForm } from "@/components/LectureForm";
import { Button, Empty, ErrorNote, Input, Loading, PageTitle, Sheet, TextLink, Textarea, cx } from "@/components/ui";
import { YouTubePlayer, type YouTubePlayerHandle } from "@/components/YouTubePlayer";
import { api, ApiError } from "@/lib/api";
import { formatClock, formatDateTime, formatDuration, formatRelative } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Chapter, Lecture, LectureWatchRow, QuestionSummary } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useStayTimer } from "@/lib/useStayTimer";

/**
 * 강의 보기. 유튜브로 나가지 않고 사이트 안에서 재생한다.
 * 타임라인을 누르면 그 시점으로 옮기고, 학생은 보던 시점을 붙여 질문할 수 있다.
 * 같은 반의 다른 강의를 옆(휴대폰은 아래)에 두어 바로 넘어갈 수 있게 한다.
 */
export default function LecturePage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const startAt = Number(search.get("t")) || 0;
  const router = useRouter();
  const { me } = useSession();
  const isTeacher = me.role !== "STUDENT";
  const lecture = useApi<Lecture>(`/lectures/${id}`);
  const others = useApi<Lecture[]>(lecture.data ? `/classrooms/${lecture.data.classroomId}/lectures` : null);
  const player = useRef<YouTubePlayerHandle>(null);
  const now = usePlayerClock(player);
  useStayTimer(!isTeacher && lecture.data ? lecture.data.id : null);
  const played = useRef<string | null>(null);
  const [leftWhilePlaying, setLeftWhilePlaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (lecture.error) return <ErrorNote message={lecture.error.status === 404 ? "볼 수 없는 강의예요. 반에서 나갔거나, 지워졌거나, 다른 학생에게만 열린 강의일 수 있어요." : lecture.error.message} />;
  if (!lecture.data) return <Loading />;
  const l = lecture.data;

  async function remove() {
    setError(null);
    try {
      await api(`/lectures/${l.id}`, { method: "DELETE" });
      router.replace(`/classrooms/${l.classroomId}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "강의를 지우지 못했어요.");
    }
  }

  // 기록에 실패해도 강의 보기는 막지 않는다
  const record = (event: "PLAY" | "LEAVE") =>
    api(`/lectures/${l.id}/watch`, { method: "POST", body: { event }, keepalive: true }).catch(() => {});

  function onPlay() {
    setLeftWhilePlaying(false);
    if (played.current === id) return; // 강의를 연 뒤 첫 재생만 알린다
    played.current = id;
    record("PLAY");
  }

  function onLeave() {
    setLeftWhilePlaying(true);
    record("LEAVE");
  }

  const seek = (seconds: number) => {
    player.current?.seekTo(seconds);
  };

  return (
    <>
      <p className="mb-2">
        <TextLink href={`/classrooms/${l.classroomId}`}>{l.classroomName || "반"}으로</TextLink>
      </p>
      <PageTitle
        title={l.title}
        sub={
          <span className="num">
            {formatDateTime(l.createdAt)} 올림
            {isTeacher && (
              <span className={cx("ml-2 rounded-sm px-1.5 py-0.5 text-[12px] font-medium", l.targetAll ? "bg-paper text-ink-soft" : "bg-pen-tint text-pen-dark")}>
                {l.targetAll ? "반 전체" : `학생 ${l.studentIds.length}명만`}
              </span>
            )}
          </span>
        }
        action={
          isTeacher && !editing && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(true)} small>
                고치기
              </Button>
              <Button variant="danger" onClick={() => setConfirmDelete(true)} small>
                지우기
              </Button>
            </div>
          )
        }
      />

      {confirmDelete && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-redpen/40 bg-redpen-tint/50 px-4 py-3 text-[14px]">
          <span className="flex-1">이 강의를 지울까요? 유튜브 영상은 그대로 남고, 이 사이트에서만 사라져요. 학생 질문은 남아요.</span>
          <Button variant="danger" onClick={remove} small>
            지우기
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDelete(false)} small>
            취소
          </Button>
        </div>
      )}
      <ErrorNote message={error} />

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-5">
          {editing && (
            <Sheet title="강의 고치기">
              <LectureForm
                classroomId={String(l.classroomId)}
                lecture={l}
                onDone={(saved) => {
                  setEditing(false);
                  if (saved) {
                    lecture.setData(saved);
                    others.reload();
                  }
                }}
              />
            </Sheet>
          )}

          <div className="overflow-hidden rounded-md border border-line bg-ink">
            <YouTubePlayer ref={player} videoId={l.videoId} title={l.title} start={startAt} onPlay={isTeacher ? undefined : onPlay} onLeave={isTeacher ? undefined : onLeave} />
          </div>
          {!isTeacher &&
            (leftWhilePlaying ? (
              <p role="status" className="rounded-md bg-redpen-tint px-3 py-2 text-[13px] text-redpen">화면을 벗어나서 영상을 멈췄어요. 재생을 누르면 이어서 볼 수 있어요.</p>
            ) : (
              <p className="text-[13px] text-ink-faint">재생 중에 다른 화면으로 가면 영상이 멈춰요.</p>
            ))}

          {l.chapters.length > 0 && <Timeline chapters={l.chapters} now={now} onSeek={seek} />}

          <LectureQuestions lecture={l} isTeacher={isTeacher} player={player} onSeek={seek} />

          {me.role === "TEACHER" && <LectureWatches key={l.id} lecture={l} />}

          {l.description && (
            <Sheet title="설명">
              <p className="px-5 py-4 text-[15px] whitespace-pre-wrap">{l.description}</p>
            </Sheet>
          )}
        </div>

        <Sheet title="이 반 강의" className="self-start">
          {!others.data ? (
            <Loading />
          ) : (
            <ol className="max-h-[28rem] overflow-y-auto">
              {others.data.map((o) => (
                <li key={o.id} className="border-b border-line last:border-b-0">
                  <Link
                    href={`/lectures/${o.id}`}
                    aria-current={o.id === l.id ? "page" : undefined}
                    className={cx("block px-5 py-3 hover:bg-paper", o.id === l.id && "bg-pen-tint")}
                  >
                    <span className={cx("block truncate text-[14px]", o.id === l.id ? "font-semibold text-pen-dark" : "font-medium")}>{o.title}</span>
                    <span className="num text-[12px] text-ink-faint">{formatDateTime(o.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Sheet>
      </div>
    </>
  );
}

/** 선생님만: 학생별 머문 시간과 화면 이탈 횟수. 많이 벗어난 학생부터 */
function LectureWatches({ lecture }: { lecture: Lecture }) {
  const list = useApi<LectureWatchRow[]>(`/lectures/${lecture.id}/watches`);
  const rows = [...(list.data ?? [])].sort((a, b) => b.leaveCount - a.leaveCount);
  return (
    <Sheet title="시청 기록" action={<Button variant="ghost" onClick={() => list.reload()} disabled={list.loading} small>새로고침</Button>}>
      <p className="border-b border-line px-5 py-3 text-[13px] text-ink-soft">
        머문 시간은 이 강의 화면을 띄워 둔 시간이에요 (영상을 멈춘 시간도 포함). 이탈은 재생 중에 다른 탭으로 가거나 창을 내린 횟수예요.
        휴대폰 화면이 꺼지거나 전화가 와도 이탈로 세어지니 참고로만 봐 주세요.
      </p>
      {list.error ? (
        <div className="px-5 py-4">
          <ErrorNote message={list.error.message} />
        </div>
      ) : !list.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>이 강의를 볼 학생이 아직 없어요.</Empty>
      ) : (
        <ul className="max-h-80 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.studentId} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{r.studentName}</p>
                <p className="text-[12px] text-ink-faint">
                  {r.lastPlayedAt ? `${formatRelative(r.lastPlayedAt)} 재생` : r.staySeconds > 0 ? "열었지만 재생하지 않음" : "아직 열지 않음"}
                  {r.lastLeftAt && `, 마지막 이탈 ${formatRelative(r.lastLeftAt)}`}
                </p>
              </div>
              {(r.lastPlayedAt || r.staySeconds > 0) && (
                <div className="num shrink-0 text-right">
                  <p className="text-[14px] font-semibold">{formatDuration(r.staySeconds)}</p>
                  <p className={cx("text-[12px]", r.leaveCount > 0 ? "font-semibold text-redpen" : "text-ink-faint")}>이탈 {r.leaveCount}회</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** 1초마다 재생 위치를 읽는다 (지금 보는 구간 표시용) */
function usePlayerClock(player: React.RefObject<YouTubePlayerHandle | null>) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(player.current?.currentTime() ?? 0), 1000);
    return () => window.clearInterval(timer);
  }, [player]);
  return now;
}

/** 타임라인. 구간을 누르면 그 시점부터 재생한다. 길어지면 상자 안에서 스크롤 */
function Timeline({ chapters, now, onSeek }: { chapters: Chapter[]; now: number; onSeek: (s: number) => void }) {
  let current = -1;
  chapters.forEach((c, i) => {
    if (c.seconds <= now) current = i;
  });
  return (
    <Sheet title="타임라인" action={<span className="num text-[13px] text-ink-soft">{chapters.length}개</span>}>
      <ol className="max-h-64 overflow-y-auto py-1">
        {chapters.map((c, i) => (
          <li key={`${c.seconds}-${i}`}>
            <button
              type="button"
              onClick={() => onSeek(c.seconds)}
              aria-current={i === current ? "true" : undefined}
              className={cx("flex w-full items-baseline gap-3 px-5 py-2 text-left text-[14px] hover:bg-paper", i === current && "bg-pen-tint")}
            >
              <span className="num w-16 shrink-0 font-semibold text-pen">{formatClock(c.seconds)}</span>
              <span className={cx("min-w-0 flex-1", i === current && "font-semibold text-pen-dark")}>{c.title}</span>
            </button>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}

/**
 * 이 강의 질문. 학생은 보던 시점을 붙이거나(기본) 빼고 강의 전체에 대해 질문할 수 있다.
 * 목록은 영상 시점 순서이고, 많아지면 상자 안에서만 스크롤해서 페이지가 길어지지 않는다.
 */
function LectureQuestions({
  lecture,
  isTeacher,
  player,
  onSeek,
}: {
  lecture: Lecture;
  isTeacher: boolean;
  player: React.RefObject<YouTubePlayerHandle | null>;
  onSeek: (s: number) => void;
}) {
  const { refresh } = useSession();
  const list = useApi<QuestionSummary[]>(`/lectures/${lecture.id}/questions`);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [form, setForm] = useState({ title: "", content: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openForm() {
    // 질문하기를 누른 순간 보던 시점을 붙인다. 영상을 아직 안 틀었으면(0초) 시점 없이
    const t = Math.floor(player.current?.currentTime() ?? 0);
    setAt(t > 0 ? t : null);
    setError(null);
    setOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/classrooms/${lecture.classroomId}/questions`, {
        method: "POST",
        body: { title: form.title, content: form.content, lectureId: lecture.id, videoSeconds: at },
      });
      setForm({ title: "", content: "" });
      setOpen(false);
      await list.reload();
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "질문을 올리지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  const count = list.data?.length ?? 0;
  return (
    <Sheet
      title={
        <span>
          {isTeacher ? "이 강의 학생 질문" : "이 강의 내 질문"}
          {count > 0 && <span className="num ml-2 text-[13px] font-normal text-ink-soft">{count}개</span>}
        </span>
      }
      action={!isTeacher && !open && <Button variant="ghost" onClick={openForm} small>질문하기</Button>}
    >
      {open && (
        <form onSubmit={submit} className="space-y-3 border-b border-line bg-paper/60 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2 text-[14px]">
            {at !== null ? (
              <>
                <span className="num rounded-sm bg-pen-tint px-2 py-0.5 font-semibold text-pen-dark">{formatClock(at)}</span>
                <span className="text-ink-soft">부분에 대한 질문</span>
                <button type="button" className="text-pen hover:underline" onClick={() => setAt(Math.floor(player.current?.currentTime() ?? 0) || null)}>
                  지금 시점으로 바꾸기
                </button>
                <button type="button" className="text-ink-soft hover:underline" onClick={() => setAt(null)}>
                  시점 빼기
                </button>
              </>
            ) : (
              <>
                <span className="text-ink-soft">강의 전체에 대한 질문</span>
                <button type="button" className="text-pen hover:underline" onClick={() => setAt(Math.floor(player.current?.currentTime() ?? 0) || null)}>
                  지금 보던 시점 붙이기
                </button>
              </>
            )}
          </div>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="제목 (예: 이 식이 왜 이렇게 바뀌나요?)" maxLength={200} required aria-label="질문 제목" />
          <Textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="어느 부분이 이해가 안 되는지 적어 주세요." maxLength={5000} required aria-label="질문 내용" />
          <ErrorNote message={error} />
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>질문 올리기</Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>취소</Button>
          </div>
        </form>
      )}
      {list.error ? (
        <div className="px-5 py-4">
          <ErrorNote message={list.error.message} />
        </div>
      ) : !list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <Empty>{isTeacher ? "아직 이 강의에 들어온 질문이 없어요." : "보다가 모르는 부분이 있으면 영상을 멈추고 질문하기를 눌러요."}</Empty>
      ) : (
        <ul className="max-h-80 overflow-y-auto">
          {list.data.map((q) => (
            <li key={q.id} className="flex items-start gap-3 border-b border-line px-5 py-3 last:border-b-0">
              {q.videoSeconds !== null ? (
                <button
                  type="button"
                  onClick={() => onSeek(q.videoSeconds!)}
                  title="이 시점부터 보기"
                  className="num mt-0.5 w-16 shrink-0 rounded-sm bg-pen-tint px-1.5 py-0.5 text-center text-[13px] font-semibold text-pen-dark hover:bg-pen hover:text-white"
                >
                  {formatClock(q.videoSeconds)}
                </button>
              ) : (
                <span className="mt-0.5 w-16 shrink-0 rounded-sm bg-paper px-1.5 py-0.5 text-center text-[12px] text-ink-soft">전체</span>
              )}
              <Link href={`/questions/${q.id}`} className="min-w-0 flex-1 hover:text-pen">
                <p className="text-[14px] font-medium leading-snug">{q.title}</p>
                <p className="mt-0.5 text-[12px] text-ink-faint">
                  {isTeacher && `${q.studentName}, `}
                  {formatRelative(q.createdAt)}
                  {q.status === "OPEN" ? (
                    <span className="ml-2 font-medium text-pen">답변 대기</span>
                  ) : (
                    <span className="ml-2 font-medium text-check">답변 완료</span>
                  )}
                  {isTeacher && q.unseenAnswerCount > 0 && <span className="ml-2 font-medium text-pen">학생 확인 전</span>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
