"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/session";
import { PasswordForm } from "./PasswordForm";
import { Button } from "./ui";

/**
 * 선생님이 비밀번호를 초기화한 학생에게, 로그인하자마자 바꾸라고 띄우는 창. 여기서 바로 바꿀 수 있다.
 * '나중에'로 닫으면 지금은 사라지지만, 비밀번호를 바꿀 때까지 다시 로그인할 때마다 뜬다.
 */
export function PasswordResetNotice() {
  const { me } = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false);
  const [closed, setClosed] = useState(false);
  const open = !closed && (done || me.passwordReset === true);

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialog}
      onClose={() => setClosed(true)}
      aria-labelledby="password-reset-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-line bg-surface p-5 text-ink backdrop:bg-ink/60"
    >
      {done ? (
        <div className="space-y-4">
          <h2 id="password-reset-title" className="text-[18px] font-bold">비밀번호를 바꿨어요</h2>
          <p className="text-[14px] text-ink-soft">다음 로그인부터 새 비밀번호를 쓰세요.</p>
          <Button onClick={() => dialog.current?.close()} autoFocus>확인</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <h2 id="password-reset-title" className="text-[18px] font-bold">비밀번호를 바꿔 주세요</h2>
            <p className="mt-1 text-[14px] text-ink-soft">
              선생님이 비밀번호를 초기화했어요. 지금 비밀번호는 다른 사람도 알 수 있으니 나만 아는 비밀번호로 바꿔 주세요.
            </p>
          </div>
          <PasswordForm
            currentHint="방금 로그인할 때 쓴 비밀번호예요."
            onDone={() => setDone(true)}
            secondary={<Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>나중에</Button>}
          />
        </div>
      )}
    </dialog>
  );
}
