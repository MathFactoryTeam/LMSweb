"use client";

import { useState, type FormEvent } from "react";
import { Button, ErrorNote, Field, Input, Textarea } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { youtubeId, youtubeThumbnail } from "@/lib/format";
import type { Lecture } from "@/lib/types";

/** 강의 올리기. 붙여 넣은 주소에서 영상 ID를 찾으면 미리보기 그림을 보여 준다 */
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
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const videoId = youtubeId(form.url);
  const badUrl = form.url.trim().length > 0 && !videoId;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!videoId) return;
    setBusy(true);
    setError(null);
    try {
      const saved = lecture
        ? await api<Lecture>(`/lectures/${lecture.id}`, { method: "PUT", body: form })
        : await api<Lecture>(`/classrooms/${classroomId}/lectures`, { method: "POST", body: form });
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
      <Field label="설명" hint="선택. 교재 쪽수, 같이 풀 숙제 등">
        <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={2000} className="min-h-20" />
      </Field>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !videoId || !form.title.trim()}>
          {busy ? "저장하는 중" : lecture ? "강의 저장" : "강의 올리기"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => onDone(null)}>
          취소
        </Button>
      </div>
    </form>
  );
}
