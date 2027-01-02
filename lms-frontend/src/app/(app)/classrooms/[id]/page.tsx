"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { Button, DueLabel, Empty, ErrorNote, Field, Input, Loading, PageTitle, Select, Sheet, TextLink, Textarea, cx } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatClock, formatDateTime, formatPhone, formatRelative, toLocalInput, youtubeThumbnail, questionCategoryLabel } from "@/lib/format";
import { LectureForm } from "@/components/LectureForm";
import { StudentPicker } from "@/components/StudentPicker";
import { useSession } from "@/lib/session";
import type { Classroom, EnrollResult, HomeworkSummary, Lecture, Page, QuestionCategory, QuestionSummary, StudentRow } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function ClassroomPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ClassroomContent />
    </Suspense>
  );
}

function ClassroomContent() {
  const { id } = useParams<{ id: string }>();
  const { me } = useSession();
  const isTeacher = me.role !== "STUDENT";
  // 반 하나만 조회하는 API가 없으므로 내 반 목록에서 찾는다
  const classrooms = useApi<Classroom[]>("/classrooms");
  const homeworks = useApi<HomeworkSummary[]>(`/classrooms/${id}/homeworks`);
  const classroom = classrooms.data?.find((c) => String(c.id) === id);

  if (homeworks.error) return <ErrorNote message={homeworks.error.message} />;

  return (
    <>
      <p className="mb-2">
        <TextLink href="/classrooms">{isTeacher ? "반 관리로" : "내 반으로"}</TextLink>
      </p>
      <PageTitle title={classroom?.name ?? "반"} sub={classroom && `${classroom.teacherName} 선생님`} />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {isTeacher && <NewHomework classroomId={id} onCreated={homeworks.reload} />}
          <HomeworkList homeworks={homeworks.data} loading={homeworks.loading} />
          <Lectures classroomId={id} isTeacher={isTeacher} />
        </div>
        <div className="space-y-5">
          <Questions classroomId={id} homeworks={homeworks.data ?? []} />
          {isTeacher && <Students classroomId={id} />}
        </div>
      </div>
    </>
  );
}

function HomeworkList({ homeworks, loading }: { homeworks: HomeworkSummary[] | undefined; loading: boolean }) {
  const now = Date.now();
  return (
    <Sheet title="숙제">
      {loading && !homeworks ? (
        <Loading />
      ) : !homeworks || homeworks.length === 0 ? (
        <Empty>아직 낸 숙제가 없어요.</Empty>
      ) : (
        <ul>
          {homeworks.map((h) => {
            const notYet = new Date(h.publishAt).getTime() > now;
            return (
              <li key={h.id} className="border-b border-line last:border-b-0">
                <Link href={`/homeworks/${h.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-paper">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{h.title}</p>
                    <p className="num text-[13px] text-ink-soft">
                      {notYet ? `${formatDateTime(h.publishAt)} 공개 예정` : `${formatDateTime(h.dueAt)} 마감`}
                    </p>
                  </div>
                  {notYet ? (
                    <span className="rounded-full border border-dashed border-line px-2 py-0.5 text-[12px] text-ink-soft">공개 전</span>
                  ) : (
                    <DueLabel dueAt={h.dueAt} />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

/** 반 강의 목록. 선생님은 유튜브 주소로 올리고 지운다. 학생은 눌러서 사이트 안에서 본다 */
function Lectures({ classroomId, isTeacher }: { classroomId: string; isTeacher: boolean }) {
  const list = useApi<Lecture[]>(`/classrooms/${classroomId}/lectures`);
  const [open, setOpen] = useState(false);

  return (
    <Sheet
      title="강의"
      action={
        isTeacher && !open ? (
          <Button variant="ghost" onClick={() => setOpen(true)} small>
            강의 올리기
          </Button>
        ) : list.data && list.data.length > 0 ? (
          <span className="num text-[13px] text-ink-soft">{list.data.length}개</span>
        ) : null
      }
    >
      {open && (
        <LectureForm
          classroomId={classroomId}
          onDone={(saved) => {
            setOpen(false);
            if (saved) list.reload();
          }}
        />
      )}
      {list.error ? (
        <div className="px-5 py-4">
          <ErrorNote message={list.error.message} />
        </div>
      ) : !list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <Empty>{isTeacher ? "유튜브 주소를 붙여 넣어 첫 강의를 올려 보세요." : "아직 올라온 강의가 없어요."}</Empty>
      ) : (
        <ul>
          {list.data.map((l) => (
            <li key={l.id} className="border-b border-line last:border-b-0">
              <Link href={`/lectures/${l.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={youtubeThumbnail(l.videoId)} alt="" className="aspect-video w-28 shrink-0 rounded-sm border border-line bg-paper object-cover" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{l.title}</p>
                  <p className="num text-[13px] text-ink-soft">
                    {formatRelative(l.createdAt)} 올림
                    {l.chapters.length > 0 && <span className="ml-2">구간 {l.chapters.length}개</span>}
                    {isTeacher && !l.targetAll && <span className="ml-2 rounded-sm bg-pen-tint px-1.5 py-0.5 text-[12px] font-medium text-pen-dark">학생 {l.studentIds.length}명만</span>}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function NewHomework({ classroomId, onCreated }: { classroomId: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const [form, setForm] = useState(() => ({
    title: "",
    description: "",
    maxPhotos: "3",
    publishAt: toLocalInput(now),
    dueAt: toLocalInput(new Date(now.getTime() + 2 * 24 * 3600 * 1000)),
    allowLate: false,
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/classrooms/${classroomId}/homeworks`, {
        method: "POST",
        body: { ...form, maxPhotos: Number(form.maxPhotos) },
      });
      setOpen(false);
      setForm({ ...form, title: "", description: "" });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "숙제를 등록하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} className="w-full sm:w-auto">
        숙제 내기
      </Button>
    );
  }

  return (
    <Sheet title="숙제 내기">
      <form onSubmit={submit} className="space-y-4 px-5 py-4">
        <Field label="제목">
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} required />
        </Field>
        <Field label="설명" hint="풀 범위와 사진 찍는 방법을 적어 주세요.">
          <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={20000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="학생에게 보이는 시각" hint="이 시각부터 학생 화면에 나타나요.">
            <Input type="datetime-local" value={form.publishAt} onChange={(e) => setForm({ ...form, publishAt: e.target.value })} required />
          </Field>
          <Field label="마감">
            <Input type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} required />
          </Field>
          <Field label="사진 최대 장수">
            <Select value={form.maxPhotos} onChange={(e) => setForm({ ...form, maxPhotos: e.target.value })}>
              {Array.from({ length: 20 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}장
                </option>
              ))}
            </Select>
          </Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-[14px]">
            <input type="checkbox" checked={form.allowLate} onChange={(e) => setForm({ ...form, allowLate: e.target.checked })} className="size-4 accent-pen" />
            마감 뒤에도 받기 (지각으로 표시)
          </label>
        </div>
        <ErrorNote message={error} />
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? "등록하는 중" : "숙제 등록"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            취소
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

function Questions({ classroomId, homeworks }: { classroomId: string; homeworks: HomeworkSummary[] }) {
  const { me, refresh } = useSession();
  const search = useSearchParams();
  const askFor = search.get("ask");
  const list = useApi<Page<QuestionSummary>>(`/classrooms/${classroomId}/questions`);
  const [open, setOpen] = useState(askFor !== null);
  const [form, setForm] = useState({ title: "", content: "", homeworkId: askFor ?? "" });
  const [category, setCategory] = useState<QuestionCategory>("HOMEWORK");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/classrooms/${classroomId}/questions`, {
        method: "POST",
        body: { title: form.title, content: form.content, category, homeworkId: category === "HOMEWORK" && form.homeworkId ? Number(form.homeworkId) : null },
      });
      setForm({ title: "", content: "", homeworkId: "" });
      setOpen(false);
      await list.reload();
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "질문을 올리지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  const isStudent = me.role === "STUDENT";
  return (
    <Sheet
      title={isStudent ? "내 질문" : "학생 질문"}
      action={isStudent && !open && <Button variant="ghost" onClick={() => setOpen(true)}>질문하기</Button>}
    >
      {open && (
        <form onSubmit={submit} className="space-y-3 border-b border-line px-5 py-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="질문 종류">
            {(
              [
                ["HOMEWORK", "숙제 질문"],
                ["GENERAL", "일반 질문"],
                ["CONCERN", "고민사항"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={category === value}
                onClick={() => setCategory(value)}
                className={cx(
                  "rounded-md border px-3 py-1.5 text-[14px]",
                  category === value ? "border-pen bg-pen-tint font-semibold text-pen-dark" : "border-line bg-surface text-ink-soft hover:border-ink-faint",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {category === "HOMEWORK" && homeworks.length > 0 && (
            <Select value={form.homeworkId} onChange={(e) => setForm({ ...form, homeworkId: e.target.value })} aria-label="관련 숙제">
              <option value="">어떤 숙제인지 고르기 (선택)</option>
              {homeworks.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title}
                </option>
              ))}
            </Select>
          )}
          {category === "CONCERN" && <p className="text-[13px] text-ink-soft">공부나 학원 생활 고민을 편하게 적어 주세요. 같은 반 친구들에게는 보이지 않아요.</p>}
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={category === "CONCERN" ? "제목 (예: 공부 방법이 고민이에요)" : "제목 (예: 7번 판별식 질문)"} maxLength={200} required aria-label="질문 제목" />
          <Textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder={category === "HOMEWORK" ? "어디까지 풀었고 어디서 막혔는지 적어 주세요." : "선생님께 하고 싶은 말을 적어 주세요."} maxLength={5000} required aria-label="질문 내용" />
          <ErrorNote message={error} />
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{category === "CONCERN" ? "고민 보내기" : "질문 올리기"}</Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>취소</Button>
          </div>
        </form>
      )}
      {list.loading && !list.data ? (
        <Loading />
      ) : !list.data || list.data.content.length === 0 ? (
        <Empty>{isStudent ? "아직 올린 질문이 없어요." : "아직 들어온 질문이 없어요."}</Empty>
      ) : (
        // 질문이 많아져도 반 화면이 길어지지 않게 상자 안에서 스크롤한다
        <ul className="max-h-[28rem] overflow-y-auto">
          {list.data.content.map((q) => (
            <li key={q.id} className="border-b border-line last:border-b-0">
              <Link href={`/questions/${q.id}`} className="block px-5 py-3 hover:bg-paper">
                <p className="text-[14px] font-medium leading-snug">
                  <span
                    className={cx(
                      "num mr-1.5 rounded-sm px-1.5 py-0.5 text-[12px] font-semibold",
                      q.lectureId !== null ? "bg-pen-tint text-pen-dark" : q.category === "CONCERN" ? "bg-redpen-tint text-redpen" : "bg-paper text-ink-soft",
                    )}
                  >
                    {q.lectureId !== null ? `강의${q.videoSeconds !== null ? ` ${formatClock(q.videoSeconds)}` : ""}` : questionCategoryLabel[q.category]}
                  </span>
                  {q.title}
                </p>
                <p className="mt-0.5 text-[12px] text-ink-faint">
                  {!isStudent && `${q.studentName}, `}
                  {formatRelative(q.createdAt)}
                  {q.status === "OPEN" ? (
                    <span className="ml-2 font-medium text-pen">답변 대기</span>
                  ) : (
                    <span className="ml-2 font-medium text-check">답변 완료</span>
                  )}
                  {!isStudent && q.unseenAnswerCount > 0 && <span className="ml-2 font-medium text-pen">학생 확인 전</span>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function Students({ classroomId }: { classroomId: string }) {
  const list = useApi<StudentRow[]>(`/classrooms/${classroomId}/students`);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);
  // 새 반을 만들고 넘어오면 (?addStudents=1) 학생 고르기를 바로 연다
  const search = useSearchParams();
  const [picking, setPicking] = useState(search.get("addStudents") === "1");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function added(r: EnrollResult) {
    const parts = [`${r.enrolledCount}명을 이 반에 넣었어요`];
    if (r.alreadyEnrolled.length) parts.push(`이미 있던 학생: ${r.alreadyEnrolled.join(", ")}`);
    if (r.notFound.length) parts.push(`찾지 못한 아이디: ${r.notFound.join(", ")}`);
    setResult(parts.join(". "));
    setPicking(false);
    list.reload();
  }

  async function remove(student: StudentRow) {
    setRemoving(true);
    setError(null);
    try {
      await api(`/classrooms/${classroomId}/students/${student.id}`, { method: "DELETE" });
      setResult(`${student.name} 학생을 이 반에서 내보냈어요.`);
      setConfirming(null);
      list.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "학생을 내보내지 못했어요.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Sheet
      title="학생"
      action={
        <span className="flex items-center gap-3">
          {list.data && <span className="num text-[13px] text-ink-soft">{list.data.length}명</span>}
          {!picking && (
            <Button variant="ghost" small onClick={() => { setPicking(true); setResult(null); }}>
              학생 불러오기
            </Button>
          )}
        </span>
      }
    >
      {picking && <StudentPicker classroomId={classroomId} onAdded={added} onClose={() => setPicking(false)} />}
      {list.data && list.data.length > 0 && (
        <ul className="max-h-[420px] overflow-y-auto border-b border-line">
          {list.data.map((s) => (
            <li key={s.id} className="border-b border-line last:border-b-0">
              {confirming === s.id ? (
                <div className="space-y-2 bg-redpen-tint/50 px-5 py-3">
                  <p className="text-[13px]">
                    <span className="font-semibold">{s.name}</span> 학생을 이 반에서 내보낼까요? 제출 기록은 남고, 이 반 숙제와 강의는 더 볼 수 없어요.
                  </p>
                  <div className="flex gap-2">
                    <Button variant="danger" onClick={() => remove(s)} disabled={removing} small>
                      {removing ? "내보내는 중" : "내보내기"}
                    </Button>
                    <Button variant="secondary" onClick={() => setConfirming(null)} small>
                      취소
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1 pr-3">
                  <Link
                    href={`/students/${s.id}?classroom=${classroomId}`}
                    className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-5 hover:bg-paper focus-visible:bg-paper"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{s.name}</span>
                      <span className="num block truncate text-[12px] text-ink-faint">
                        {s.phone ? formatPhone(s.phone) : "번호 없음"}
                      </span>
                    </span>
                    <span className="text-[12px] text-pen">메모</span>
                  </Link>
                  <button
                    onClick={() => setConfirming(s.id)}
                    className="rounded-md px-2 py-1 text-[12px] text-ink-faint hover:bg-redpen-tint hover:text-redpen"
                    aria-label={`${s.name} 학생 내보내기`}
                  >
                    내보내기
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2 px-5 py-3">
        <ErrorNote message={error} />
        {result && <p className="text-[13px] text-check">{result}</p>}
        <p className="text-[12px] text-ink-faint">이 반을 골라 가입한 학생은 승인하면 자동으로 들어와요. 이미 가입한 학생은 "학생 불러오기"로 넣어요.</p>
      </div>
    </Sheet>
  );
}
