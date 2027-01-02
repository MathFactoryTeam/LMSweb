"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { Button, ErrorNote, Field, Input } from "./ui";

/** 비밀번호 바꾸기. 내 정보 화면과 초기화 안내 창에서 쓴다. secondary 는 저장 버튼 옆에 둘 버튼 */
export function PasswordForm({ currentHint, onDone, secondary }: { currentHint?: string; onDone?: () => void; secondary?: ReactNode }) {
  const { refresh } = useSession();
  const [form, setForm] = useState({ current: "", next: "", check: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mismatch = form.check.length > 0 && form.next !== form.check;
  const matched = form.check.length > 0 && form.next === form.check;
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!matched) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api("/auth/password", { method: "PATCH", body: { currentPassword: form.current, newPassword: form.next } });
      setForm({ current: "", next: "", check: "" });
      setMessage("비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.");
      onDone?.();
      // 초기화 안내가 다시 뜨지 않게 내 정보를 새로 받는다
      void refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "비밀번호를 바꾸지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-3">
      <Field label="지금 비밀번호" hint={currentHint}>
        <Input type="password" value={form.current} onChange={set("current")} required autoComplete="current-password" />
      </Field>
      <Field label="새 비밀번호" hint="8자 이상">
        <Input type="password" value={form.next} onChange={set("next")} minLength={8} maxLength={64} required autoComplete="new-password" />
      </Field>
      <Field label="새 비밀번호 확인" hint={matched ? "새 비밀번호와 일치해요." : "새 비밀번호를 한 번 더 적어 주세요."} error={mismatch ? "새 비밀번호가 서로 다릅니다." : null}>
        <Input type="password" value={form.check} onChange={set("check")} required autoComplete="new-password" />
      </Field>
      <ErrorNote message={error} />
      {message && <p className="text-[13px] text-check" role="status">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !matched}>
          {busy ? "바꾸는 중" : "비밀번호 바꾸기"}
        </Button>
        {secondary}
      </div>
    </form>
  );
}
