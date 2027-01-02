"use client";

import { useState, type FormEvent } from "react";
import { RenameForm } from "@/components/RenameForm";
import { ResetPasswordConfirm } from "@/components/ResetPasswordConfirm";
import { Button, Empty, ErrorNote, Input, Loading, PageTitle, Sheet } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { AdminStudentPage, AdminStudentRow, ErasureResult } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/**
 * 관리자: 학생 이름 바꾸기, 비밀번호 초기화, 기록 말소. 말소하면
 * 계정, 숙제 제출과 사진, 질문, 알림, 선생님 메모, 가입 요청을 모두 지운다. 되돌릴 수 없다.
 * 실수를 막기 위해 학생 아이디를 직접 입력해야 지울 수 있다 (서버도 같은 확인을 한다).
 */
export default function AdminStudentsPage() {
  const { me, refresh } = useSession();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const list = useApi<AdminStudentPage>(me.role === "ADMIN" ? `/admin/students?query=${encodeURIComponent(search)}` : null);
  const [target, setTarget] = useState<AdminStudentRow | null>(null);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [resetting, setResetting] = useState<number | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (me.role !== "ADMIN") {
    return (
      <>
        <PageTitle title="학생 기록" />
        <Sheet>
          <Empty>관리자만 볼 수 있는 화면이에요.</Empty>
        </Sheet>
      </>
    );
  }

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    setSearch(query.trim());
  }

  function open(row: AdminStudentRow) {
    setRenaming(null);
    setResetting(null);
    setTarget(row);
    setConfirmText("");
    setError(null);
    setDone(null);
  }

  async function erase() {
    if (!target || confirmText.trim() !== target.loginId) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<ErasureResult>(
        `/admin/students/${target.id}?confirm=${encodeURIComponent(confirmText.trim())}`,
        { method: "DELETE" },
      );
      setDone(
        `${target.name}(${target.loginId}) 학생의 기록을 말소했어요. 제출 ${result.submissions}건, 사진 ${result.photos}장, 질문 ${result.questions}건, 알림 ${result.notifications}건을 지웠어요.`,
      );
      setTarget(null);
      await list.reload();
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "기록을 말소하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle
        title="학생 기록"
        sub="학생 이름을 바꾸고, 비밀번호를 초기화하고, 계정과 모든 기록을 완전히 지울 수 있어요. 지운 기록은 되돌릴 수 없어요."
      />

      <Sheet className="mb-5">
        <form onSubmit={submitSearch} className="flex flex-col gap-3 px-5 py-4 sm:flex-row">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="학생 이름이나 아이디" aria-label="학생 검색" />
          <Button type="submit" variant="secondary" className="shrink-0">
            찾기
          </Button>
        </form>
      </Sheet>

      {done && <p className="mb-4 rounded-md bg-pen-tint px-3 py-2 text-[13px] text-pen-dark">{done}</p>}
      <ErrorNote message={error ?? list.error?.message} />

      <Sheet className="mt-1">
        {list.loading && !list.data ? (
          <Loading />
        ) : !list.data || list.data.items.length === 0 ? (
          <Empty>{search ? "찾는 학생이 없어요." : "등록된 학생이 없어요."}</Empty>
        ) : (
          <ul>
            {list.data.items.map((s) => (
              <li key={s.id} className="border-b border-line last:border-b-0">
                <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold">
                      {s.name} <span className="text-[13px] font-normal text-ink-soft">({s.loginId})</span>
                    </p>
                    <p className="text-[13px] text-ink-soft">
                      {s.classroomNames.length > 0 ? s.classroomNames.join(", ") : "다니는 반 없음"} · 가입 {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  {target?.id !== s.id && renaming !== s.id && resetting !== s.id && (
                    <div className="-ml-4 flex shrink-0 sm:ml-0">
                      <Button variant="ghost" onClick={() => { setRenaming(s.id); setResetting(null); setTarget(null); setDone(null); }} aria-label={`${s.name} 이름 바꾸기`}>
                        이름 바꾸기
                      </Button>
                      <Button variant="ghost" onClick={() => { setResetting(s.id); setRenaming(null); setTarget(null); setDone(null); }} aria-label={`${s.name} 비밀번호 초기화`}>
                        비밀번호 초기화
                      </Button>
                      <Button variant="ghost" onClick={() => open(s)} className="text-redpen hover:bg-redpen-tint">
                        기록 말소
                      </Button>
                    </div>
                  )}
                </div>
                {resetting === s.id && (
                  <div className="border-t border-dashed border-line bg-paper">
                    <ResetPasswordConfirm
                      studentId={s.id}
                      studentName={s.name}
                      onClose={() => setResetting(null)}
                      onDone={(password) =>
                        setDone(`${s.name}(${s.loginId}) 학생의 비밀번호를 ${password} 로 초기화했어요. 학생에게 알려 주고, 로그인한 뒤 내 정보에서 바꾸게 해 주세요.`)
                      }
                    />
                  </div>
                )}
                {renaming === s.id && (
                  <div className="border-t border-dashed border-line bg-paper">
                    <RenameForm
                      path={`/members/students/${s.id}`}
                      label="학생 이름"
                      current={s.name}
                      maxLength={50}
                      onClose={() => setRenaming(null)}
                      onSaved={async (name) => {
                        await list.reload();
                        setDone(`${s.name}(${s.loginId}) 학생의 이름을 ${name}(으)로 바꿨어요.`);
                      }}
                    />
                  </div>
                )}
                {target?.id === s.id && (
                  <div className="flex flex-col gap-3 border-t border-dashed border-line bg-redpen-tint/50 px-5 py-4">
                    <p className="text-[13px] text-ink">
                      <b>{s.name}</b> 학생의 계정, 숙제 제출과 사진, 질문과 답변, 알림, 선생님 메모, 가입 요청을 모두 지워요.
                      <b className="text-redpen"> 지운 뒤에는 되돌릴 수 없어요.</b>
                    </p>
                    <label className="text-[13px] text-ink-soft">
                      확인을 위해 학생 아이디 <b className="text-ink">{s.loginId}</b> 를 그대로 입력하세요.
                      <Input
                        value={confirmText}
                        onChange={(e) => setConfirmText(e.target.value)}
                        placeholder={s.loginId}
                        autoComplete="off"
                        className="mt-1.5"
                      />
                    </label>
                    <div className="flex gap-2">
                      <Button variant="danger" onClick={erase} disabled={busy || confirmText.trim() !== s.loginId}>
                        기록 말소
                      </Button>
                      <Button variant="secondary" onClick={() => setTarget(null)} disabled={busy}>
                        취소
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {list.data?.hasMore && (
          <p className="border-t border-line px-5 py-3 text-[13px] text-ink-faint">처음 50명만 보여요. 이름이나 아이디로 찾아 주세요.</p>
        )}
      </Sheet>
    </>
  );
}
