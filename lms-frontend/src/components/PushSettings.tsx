"use client";

import { useEffect, useState } from "react";
import { Button, ErrorNote, Loading, Sheet } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { disablePush, enablePush, getPushState, sendTestPush, type PushState } from "@/lib/push";
import type { PushSettings as Settings } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Toggle = "questionOn" | "submissionOn" | "signupOn" | "showDetail";

const toggles: { key: Toggle; label: string; hint?: string }[] = [
  { key: "questionOn", label: "질문과 고민" },
  { key: "submissionOn", label: "숙제 제출" },
  { key: "signupOn", label: "가입 요청" },
  { key: "showDetail", label: "학생 이름과 제목 보이기", hint: "끄면 '새 질문이 올라왔어요'처럼만 보여요. 켜면 잠금 화면에서 다른 사람도 볼 수 있어요." },
];

/** 선생님 전용: 학생이 질문이나 숙제를 올리면 이 기기로 알림을 받는다 */
export function PushSettings() {
  const settings = useApi<Settings>("/push/settings");
  const [state, setState] = useState<PushState | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushState()
      .then(setState)
      .catch(() => setError("이 기기의 알림 상태를 확인하지 못했어요. 화면을 새로고침해 주세요."));
  }, []);

  async function run(action: () => Promise<void>, failed: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : failed);
    } finally {
      setBusy(false);
    }
  }

  const turnOn = (publicKey: string) =>
    run(async () => {
      const next = await enablePush(publicKey);
      setState(next);
      if (next === "on") setMessage("이 기기로 알림을 보내 드릴게요. 시험 알림으로 확인해 보세요.");
    }, "알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.");

  const turnOff = () =>
    run(async () => {
      await disablePush();
      setState("off");
      setMessage("이 기기의 알림을 껐어요.");
    }, "알림을 끄지 못했어요. 잠시 후 다시 시도해 주세요.");

  const test = () =>
    run(async () => {
      await sendTestPush();
      setMessage("시험 알림을 보냈어요. 몇 초 안에 도착해요.");
    }, "시험 알림을 보내지 못했어요. 알림을 껐다가 다시 켜 주세요.");

  const change = (current: Settings, key: Toggle) =>
    run(async () => {
      const { publicKey: _publicKey, ...values } = current;
      settings.setData(await api<Settings>("/push/settings", { method: "PUT", body: { ...values, [key]: !current[key] } }));
    }, "설정을 저장하지 못했어요.");

  return (
    <Sheet title="휴대폰 알림">
      <div className="space-y-3 px-5 py-4 text-[14px]">
        <p className="text-ink-soft">학생이 질문이나 숙제를 올리면 이 기기로 바로 알려 드려요. 담당하는 반 소식만 와요.</p>
        {settings.data && state ? (
          <DeviceState state={state} busy={busy} onTurnOn={() => turnOn(settings.data!.publicKey)} onTurnOff={turnOff} onTest={test} />
        ) : (
          !settings.error && !error && <Loading />
        )}
        <ErrorNote message={error ?? settings.error?.message} />
        {message && <p className="text-[13px] text-check" role="status">{message}</p>}
      </div>
      {settings.data && (
        <fieldset className="border-t border-line px-5 py-4" disabled={busy}>
          <legend className="sr-only">받을 알림 고르기</legend>
          <p className="text-[12px] text-ink-faint">받을 알림 (알림을 켠 모든 기기에 적용돼요)</p>
          <ul className="mt-2 space-y-2.5">
            {toggles.map((t) => (
              <li key={t.key}>
                <label className="flex items-start gap-2.5 text-[14px]">
                  <input type="checkbox" checked={settings.data![t.key]} onChange={() => change(settings.data!, t.key)} className="mt-1 size-4 accent-pen" />
                  <span>
                    {t.label}
                    {t.hint && <span className="block text-[12px] text-ink-faint">{t.hint}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </Sheet>
  );
}

function DeviceState({ state, busy, onTurnOn, onTurnOff, onTest }: { state: PushState; busy: boolean; onTurnOn: () => void; onTurnOff: () => void; onTest: () => void }) {
  if (state === "install") {
    return (
      <div className="rounded-md bg-marker-soft px-4 py-3">
        <p className="font-medium">아이폰은 홈 화면에 추가해야 알림을 받을 수 있어요.</p>
        <ol className="mt-1.5 list-decimal space-y-0.5 pl-5">
          <li>Safari에서 공유 버튼을 누르고 &apos;홈 화면에 추가&apos;를 고르세요.</li>
          <li>홈 화면에 생긴 아이콘으로 열고 다시 로그인하세요.</li>
          <li>이 화면(위쪽 내 이름)에서 &apos;알림 켜기&apos;를 누르고 허용하세요.</li>
        </ol>
      </div>
    );
  }
  if (state === "unsupported") {
    return <p className="rounded-md bg-marker-soft px-4 py-3">이 브라우저는 알림을 지원하지 않아요. 아이폰은 iOS 16.4 이상이어야 해요.</p>;
  }
  if (state === "denied") {
    return <p className="rounded-md bg-marker-soft px-4 py-3">이 기기에서 알림이 막혀 있어요. 아이폰은 설정 &gt; 알림 &gt; 아카이브에서 &apos;알림 허용&apos;을 켠 뒤 다시 열어 주세요.</p>;
  }
  if (state === "off") {
    return (
      <Button onClick={onTurnOn} disabled={busy}>
        {busy ? "켜는 중" : "알림 켜기"}
      </Button>
    );
  }
  return (
    <>
      <p className="font-medium text-check">이 기기의 알림이 켜져 있어요.</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onTest} disabled={busy}>시험 알림 보내기</Button>
        <Button variant="secondary" onClick={onTurnOff} disabled={busy}>알림 끄기</Button>
      </div>
      <p className="text-[12px] text-ink-faint">로그아웃하면 이 기기의 알림도 꺼져요.</p>
    </>
  );
}
