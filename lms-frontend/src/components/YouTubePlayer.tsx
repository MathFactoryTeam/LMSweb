"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/** 유튜브 IFrame API 중 이 사이트가 쓰는 부분만 */
interface YTPlayer {
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  destroy(): void;
}
interface YTNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: { onReady?: () => void; onStateChange?: (event: { data: number }) => void };
    },
  ) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

/** 유튜브 플레이어 상태 값: 재생 중, 버퍼링 */
const PLAYING = 1;
const BUFFERING = 3;

let apiLoading: Promise<YTNamespace> | null = null;

/** 유튜브 공식 플레이어 스크립트를 한 번만 불러온다 */
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiLoading) {
    apiLoading = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(window.YT!);
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    });
  }
  return apiLoading;
}

export interface YouTubePlayerHandle {
  /** 그 시점으로 옮기고 재생한다 */
  seekTo(seconds: number): void;
  /** 지금 재생 위치(초). 아직 준비 전이면 0 */
  currentTime(): number;
}

/**
 * 사이트 안에서 재생하는 유튜브 플레이어. 타임라인을 누르면 그 시점으로 옮기고,
 * 질문할 때 지금 보던 시점을 읽을 수 있게 IFrame API 로 띄운다.
 */
export const YouTubePlayer = forwardRef<
  YouTubePlayerHandle,
  {
    videoId: string;
    title: string;
    start?: number;
    /** 재생이 시작될 때마다 */
    onPlay?: () => void;
    /** 넘기면, 재생 중 화면을 벗어날 때 영상을 멈추고 부른다 */
    onLeave?: () => void;
  }
>(
  function YouTubePlayer({ videoId, title, start, onPlay, onLeave }, ref) {
    const callbacks = useRef({ onPlay, onLeave });
    useEffect(() => {
      callbacks.current = { onPlay, onLeave };
    });
    const holder = useRef<HTMLDivElement>(null);
    const player = useRef<YTPlayer | null>(null);
    const ready = useRef(false);

    useImperativeHandle(ref, () => ({
      seekTo(seconds) {
        if (!player.current || !ready.current) return;
        player.current.seekTo(seconds, true);
        player.current.playVideo();
      },
      currentTime() {
        if (!player.current || !ready.current) return 0;
        return player.current.getCurrentTime() || 0;
      },
    }));

    useEffect(() => {
      let cancelled = false;
      // 유튜브 스크립트가 이 div 를 iframe 으로 바꾸므로, React 가 관리하지 않는 자식 div 를 따로 만든다
      const target = document.createElement("div");
      holder.current?.appendChild(target);
      loadYouTubeApi().then((YT) => {
        if (cancelled) return;
        player.current = new YT.Player(target, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars: { rel: 0, playsinline: 1, ...(start ? { start: Math.floor(start) } : {}) },
          events: {
            onReady: () => {
              ready.current = true;
            },
            onStateChange: ({ data }) => {
              if (data === PLAYING) callbacks.current.onPlay?.();
            },
          },
        });
      });
      const box = holder.current;
      return () => {
        cancelled = true;
        ready.current = false;
        player.current?.destroy();
        player.current = null;
        box?.replaceChildren();
      };
    }, [videoId, start]);

    // 다른 탭, 창 내리기, 휴대폰 화면 끄기: 재생 중일 때만 멈추고 알린다
    useEffect(() => {
      // 새로고침이나 창 닫기는 이탈로 세지 않는다 (pagehide 가 먼저 온다)
      let closing = false;
      const onPageHide = () => {
        closing = true;
      };
      const onPageShow = () => {
        closing = false;
      };
      const onVisibility = () => {
        const p = player.current;
        if (document.visibilityState !== "hidden" || closing || !callbacks.current.onLeave || !p || !ready.current) return;
        const state = p.getPlayerState();
        if (state !== PLAYING && state !== BUFFERING) return;
        p.pauseVideo();
        callbacks.current.onLeave();
      };
      window.addEventListener("pagehide", onPageHide);
      window.addEventListener("pageshow", onPageShow);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        window.removeEventListener("pagehide", onPageHide);
        window.removeEventListener("pageshow", onPageShow);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }, []);

    return <div ref={holder} title={title} className="aspect-video w-full [&>*]:h-full [&>*]:w-full" />;
  },
);
