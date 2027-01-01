"use client";

import { useState, type FormEvent } from "react";
import { Button, Empty, ErrorNote, Field, Input, Loading, PageTitle, Sheet } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Member, TeacherRow } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const EMPTY_FORM = { name: "", loginId: "", email: "", initialPassword: "" };

/** 관리자: 선생님 계정 추가와 목록 */
export default function AdminTeachersPage() {
  const { me } = useSession();
  const isAdmin = me.role === "ADMIN";
  const list = useApi<TeacherRow[]>(isAdmin ? "/members/teachers" : null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  if (!isAdmin) {
    return (
      <>
        <PageTitle title="선생님" />
        <Sheet>
          <Empty>관리자만 볼 수 있는 화면이에요.</Empty>
        </Sheet>
      </>
    );
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const saved = await api<Member>("/members/teachers", {
        method: "POST",
        body: { ...form, name: form.name.trim(), email: form.email.trim() },
      });
      setForm(EMPTY_FORM);
      setDone(`${saved.name}(${saved.loginId}) 선생님을 추가했어요. 아이디와 처음 비밀번호를 선생님께 알려 주세요.`);
      await list.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "선생님을 추가하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle title="선생님" sub="선생님 계정을 추가하면 바로 로그인해서 반을 만들 수 있어요." />

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Sheet title="선생님 추가" className="self-start">
          <form onSubmit={add} className="space-y-4 px-5 py-4">
            <Field label="이름">
              <Input value={form.name} onChange={set("name")} maxLength={50} required autoComplete="off" />
            </Field>
            <Field label="아이디" hint="영문, 숫자, 점, 밑줄, 하이픈으로 4자 이상">
              <Input value={form.loginId} onChange={set("loginId")} pattern="[a-zA-Z0-9_.\-]{4,50}" title="영문, 숫자, 점, 밑줄, 하이픈으로 4~50자" maxLength={50} required autoComplete="off" autoCapitalize="none" spellCheck={false} />
            </Field>
            <Field label="이메일" hint="제출, 질문 알림 메일을 받을 주소예요.">
              <Input type="email" value={form.email} onChange={set("email")} maxLength={255} required autoComplete="off" />
            </Field>
            <Field label="처음 비밀번호" hint="8자 이상. 선생님이 로그인한 뒤 내 정보에서 바꿀 수 있어요.">
              <Input value={form.initialPassword} onChange={set("initialPassword")} minLength={8} maxLength={64} required autoComplete="off" autoCapitalize="none" spellCheck={false} />
            </Field>
            <ErrorNote message={error} />
            {done && <p role="status" className="text-[13px] text-check">{done}</p>}
            <Button type="submit" disabled={busy}>
              {busy ? "추가하는 중" : "선생님 추가"}
            </Button>
          </form>
        </Sheet>

        <Sheet
          title="선생님 목록"
          className="self-start"
          action={list.data && <span className="num text-[13px] text-ink-soft">{list.data.length}명</span>}
        >
          {list.error ? (
            <div className="px-5 py-4">
              <ErrorNote message={list.error.message} />
            </div>
          ) : !list.data ? (
            <Loading />
          ) : list.data.length === 0 ? (
            <Empty>아직 추가한 선생님이 없어요.</Empty>
          ) : (
            <ul>
              {list.data.map((t) => (
                <li key={t.id} className="border-b border-line px-5 py-3.5 last:border-b-0">
                  <p className="truncate font-semibold">
                    {t.name} <span className="text-[13px] font-normal text-ink-soft">({t.loginId})</span>
                  </p>
                  <p className="truncate text-[13px] text-ink-soft">
                    {t.email ?? "이메일 없음"} · 추가 {formatDateTime(t.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      </div>
    </>
  );
}
