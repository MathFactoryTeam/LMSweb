"use client";

import { useEffect } from "react";
import { api } from "./api";

const SEND_EVERY_MS = 60_000;
/** 컴퓨터가 잠들었다 깨면 한 번에 긴 시간이 잡히므로, 한 번에 이만큼까지만 인정한다 */
const MAX_GAP_MS = 90_000;
const MAX_SECONDS = 600;

/**
 * 강의 화면이 보이는 동안의 시간을 재서 1분마다, 그리고 화면을 벗어날 때 서버에 보낸다.
 * 다른 탭에 가 있는 시간은 세지 않는다. 보내지 못한 시간은 다음에 함께 보낸다.
 */
export function useStayTimer(lectureId: number | null) {
  useEffect(() => {
    if (lectureId === null) return;
    let pending = 0;
    let since = document.visibilityState === "visible" ? performance.now() : null;

    const send = () => {
      if (since !== null) {
        const now = performance.now();
        pending += Math.min(now - since, MAX_GAP_MS);
        since = now;
      }
      const seconds = Math.min(Math.floor(pending / 1000), MAX_SECONDS);
      if (seconds < 1) return;
      pending -= seconds * 1000;
      api(`/lectures/${lectureId}/watch`, { method: "POST", body: { event: "STAY", seconds }, keepalive: true }).catch(() => {
        pending += seconds * 1000;
      });
    };
    const stop = () => {
      send();
      since = null;
    };
    const resume = () => {
      if (since === null && document.visibilityState === "visible") since = performance.now();
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? stop() : resume());

    const timer = window.setInterval(send, SEND_EVERY_MS);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", resume);
    return () => {
      stop();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", resume);
    };
  }, [lectureId]);
}
