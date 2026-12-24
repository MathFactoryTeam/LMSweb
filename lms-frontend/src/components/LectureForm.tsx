"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Button, ErrorNote, Field, Input, Textarea, cx } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { parseTimeline, timelineText, youtubeId, youtubeThumbnail } from "@/lib/format";
import type { Lecture, StudentRow } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/**
 * 강의 올리기/고치기. 붙여 넣은 주소에서 영상 ID를 찾으면 미리보기 그림을 보여 준다.
 * 볼 학생(반 전체 또는 골라서)과 타임라인도 여기서 정한다.
 */
export function LectureForm({
  classroomId,
  lecture,
  onDone,
}: {
  classroomId: string;
  lecture?: Lecture;
  onDone: (saved: Lecture | null) => void;
}) {
  const [form, setForm] = useState({
    title: lecture?.title ?? "",
    url: lecture ? `https://youtu.be/${lecture.videoId}` : "",
    description: lecture?.description ?? "",
    timeline: lecture ? timelineText(lecture.chapters) : "",
  });
  const [targetAll, setTargetAll] = useState(lecture?.targetAll ?? true);
  const [picked, setPicked] = useState<Set<number>>(() => new Set(lecture?.studentIds ?? []));
  const students = useApi<StudentRow[]>(targetAll ? null : `/classrooms/${classroomId}/students`);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const videoId = youtubeId(form.url);
  const badUrl = form.url.trim().length > 0 && !videoId;
  const timeline = useMemo(() => parseTimeline(form.timeline), [form.timeline]);
  const noOnePicked = !targetAll && picked.size === 0;

  function toggle(id: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!videoId || timeline.errors.length > 0 || noOnePicked) return;
    setBusy(true);
    setError(null);
    const body = {
      title: form.title,
      url: form.url,
      description: form.description,
      targetAll,
      studentIds: targetAll ? [] : [...picked],
      chapters: timeline.chapters,
    };
    try {
      const saved = lecture
        ? await api<Lecture>(`/lectures/${lecture.id}`, { method: "PUT", body })
        : await api<Lecture>(`/classrooms/${classroomId}/lectures`, { method: "POST", body });
      onDone(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "강의를 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 border-b border-line bg-paper/60 px-5 py-4">
      <Field label="유튜브 주소" hint="유튜브에서 공유 버튼을 눌러 복사한 주소를 붙여 넣으세요." error={badUrl ? "유튜브 영상 주소가 아니에요. 예: https://youtu.be/영상ID" : null}>
        <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://youtu.be/..." required inputMode="url" />
      </Field>
      {videoId && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={youtubeThumbnail(videoId)} alt="영상 미리보기" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className="aspect-video w-48 rounded-sm border border-line object-cover" />
      )}
      <Field label="제목">
        <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} required placeholder="예: 3강 근의 공식" />
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-[14px] font-medium text-ink">볼 학생</legend>
        <div className="flex gap-2">
          {[
            { all: true, label: "반 전체" },
            { all: false, label: "골라서" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={targetAll === o.all}
              onClick={() => setTargetAll(o.all)}
              className={cx(
                "rounded-md border px-3 py-1.5 text-[14px]",
                targetAll === o.all ? "border-pen bg-pen-tint font-semibold text-pen-dark" : "border-line bg-surface text-ink-soft hover:border-ink-faint",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        {targetAll ? (
          <p className="mt-1.5 text-[13px] text-ink-faint">나중에 반에 들어오는 학생도 볼 수 있어요.</p>
        ) : (
          <div className="mt-2 rounded-md border border-line bg-surface">
            {!students.data ? (
              <p className="px-3 py-3 text-[13px] text-ink-faint">{students.error ? students.error.message : "학생 목록을 불러오는 중"}</p>
            ) : students.data.length === 0 ? (
              <p className="px-3 py-3 text-[13px] text-ink-faint">이 반에 아직 학생이 없어요.</p>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-line px-3 py-2 text-[13px]">
                  <span className="num text-ink-soft">{picked.size}명 고름</span>
                  <span className="flex gap-3">
                    <button type="button" className="text-pen hover:underline" onClick={() => setPicked(new Set(students.data!.map((s) => s.id)))}>
                      모두 고르기
                    </button>
                    <button type="button" className="text-ink-soft hover:underline" onClick={() => setPicked(new Set())}>
                      모두 빼기
                    </button>
                  </span>
                </div>
                <ul className="max-h-56 overflow-y-auto">
                  {students.data.map((s) => (
                    <li key={s.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[14px] hover:bg-paper">
                        <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} className="size-4 accent-[var(--color-pen)]" />
                        <span className="font-medium">{s.name}</span>
                        <span className="text-[12px] text-ink-faint">{s.loginId}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
        {noOnePicked && students.data && students.data.length > 0 && (
          <p className="mt-1.5 text-[13px] text-redpen">강의를 볼 학생을 한 명 이상 골라 주세요.</p>
        )}
      </fieldset>

      <Field
        label="타임라인"
        hint="선택. 한 줄에 '시간 내용'으로 적어요. 유튜브 설명란의 타임라인을 그대로 붙여 넣어도 돼요."
        error={timeline.errors.length > 0 ? `${timeline.errors.join(", ")}번째 줄의 시간 형식을 확인해 주세요. 예: 3:20 예제 1` : null}
      >
        <Textarea
          value={form.timeline}
          onChange={(e) => setForm({ ...form, timeline: e.target.value })}
          placeholder={"0:00 도입\n3:20 예제 1\n12:05 정리"}
          className="num min-h-24"
        />
      </Field>
      {timeline.chapters.length > 0 && timeline.errors.length === 0 && (
        <p className="-mt-2 text-[13px] text-ink-soft">구간 {timeline.chapters.length}개</p>
      )}

      <Field label="설명" hint="선택. 교재 쪽수, 같이 풀 숙제 등">
        <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={2000} className="min-h-20" />
      </Field>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !videoId || !form.title.trim() || timeline.errors.length > 0 || noOnePicked}>
          {busy ? "저장하는 중" : lecture ? "강의 저장" : "강의 올리기"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => onDone(null)}>
          취소
        </Button>
      </div>
    </form>
  );
}
