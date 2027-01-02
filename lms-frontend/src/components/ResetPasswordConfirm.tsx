"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Button, ErrorNote } from "./ui";

/** 학생 비밀번호 초기화 확인. 초기 비밀번호는 서버가 정해서 돌려준다 */
export function ResetPasswordConfirm({ studentId, studentName, onDone, onClose }: {
  studentId: number;
  studentName: string;
  onDone: (password: string) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ password: string }>(`/members/students/${studentId}/password-reset`, { method: "POST" });
      onDone(result.password);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "비밀번호를 초기화하지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 px-5 py-4">
      <p className="text-[13px]">
        <b>{studentName}</b> 학생의 비밀번호를 초기화할까요? 지금 쓰는 비밀번호로는 더 로그인할 수 없어요.
      </p>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <Button onClick={reset} disabled={busy}>
          {busy ? "초기화하는 중" : "초기화"}
        </Button>
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
      </div>
    </div>
  );
}
