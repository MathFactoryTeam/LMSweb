"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { LectureForm } from "@/components/LectureForm";
import { Button, ErrorNote, Loading, PageTitle, Sheet, TextLink, cx } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, youtubeEmbedUrl } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Lecture } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/**
 * 강의 보기. 유튜브로 나가지 않고 사이트 안에서 재생한다.
 * 같은 반의 다른 강의를 옆(휴대폰은 아래)에 두어 바로 넘어갈 수 있게 한다.
 */
export default function LecturePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useSession();
  const isTeacher = me.role !== "STUDENT";
  const lecture = useApi<Lecture>(`/lectures/${id}`);
  const others = useApi<Lecture[]>(lecture.data ? `/classrooms/${lecture.data.classroomId}/lectures` : null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (lecture.error) return <ErrorNote message={lecture.error.status === 404 ? "볼 수 없는 강의예요. 반에서 나갔거나 지워진 강의일 수 있어요." : lecture.error.message} />;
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

  return (
    <>
      <p className="mb-2">
        <TextLink href={`/classrooms/${l.classroomId}`}>{l.classroomName || "반"}으로</TextLink>
      </p>
      <PageTitle
        title={l.title}
        sub={<span className="num">{formatDateTime(l.createdAt)} 올림</span>}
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
          <span className="flex-1">이 강의를 지울까요? 유튜브 영상은 그대로 남고, 이 사이트에서만 사라져요.</span>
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
        <div className="space-y-5">
          {editing ? (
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
          ) : null}

          <div className="overflow-hidden rounded-md border border-line bg-ink">
            <iframe
              key={l.videoId}
              src={youtubeEmbedUrl(l.videoId)}
              title={l.title}
              className="aspect-video w-full"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>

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
            <ol>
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
