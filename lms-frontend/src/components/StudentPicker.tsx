"use client";

import { useEffect, useState } from "react";
import { Button, ErrorNote, Input, Loading, Select, cx } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { CandidatePage, CandidateRow, Classroom, EnrollResult } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/**
 * 반에 넣을 학생 고르기. 가입된 학생 중 이 반에 아직 없는 학생을 보여 주고, 여러 명을 골라 한 번에 넣는다.
 * 검색어를 바꿔도 고른 학생은 유지된다.
 */
export function StudentPicker({
  classroomId,
  onAdded,
  onClose,
}: {
  classroomId: string;
  onAdded: (result: EnrollResult) => void;
  onClose: () => void;
}) {
  const myClassrooms = useApi<Classroom[]>("/classrooms");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [from, setFrom] = useState("");
  const [selected, setSelected] = useState<Map<number, CandidateRow>>(new Map());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const params = new URLSearchParams();
  if (debounced) params.set("query", debounced);
  if (from) params.set("from", from);
  const qs = params.toString();
  const candidates = useApi<CandidatePage>(`/classrooms/${classroomId}/candidates${qs ? `?${qs}` : ""}`);
  const otherClassrooms = (myClassrooms.data ?? []).filter((c) => String(c.id) !== classroomId);

  function toggle(row: CandidateRow) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(row.id)) next.delete(row.id);
      else next.set(row.id, row);
      return next;
    });
  }

  function selectAllShown() {
    setSelected((prev) => {
      const next = new Map(prev);
      for (const row of candidates.data?.items ?? []) next.set(row.id, row);
      return next;
    });
  }

  async function add() {
    if (selected.size === 0) return;
    setBusy(true);
    setError(null);
    try {
      const loginIds = [...selected.values()].map((s) => s.loginId);
      const result = await api<EnrollResult>(`/classrooms/${classroomId}/students`, { method: "POST", body: { loginIds } });
      setSelected(new Map());
      onAdded(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "학생을 넣지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  const items = candidates.data?.items ?? [];
  const allShownSelected = items.length > 0 && items.every((r) => selected.has(r.id));

  return (
    <div className="border-b border-line bg-paper/60">
      <div className="grid gap-2 px-5 pt-4 pb-3">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="이름이나 아이디로 찾기"
          aria-label="학생 찾기"
          autoFocus
        />
        {otherClassrooms.length > 0 && (
          <Select value={from} onChange={(e) => setFrom(e.target.value)} aria-label="어느 반 학생을 볼지">
            <option value="">가입한 학생 전체</option>
            {otherClassrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} 학생만
              </option>
            ))}
          </Select>
        )}
      </div>

      <div className="flex items-center justify-between border-y border-line bg-surface px-5 py-2 text-[12px] text-ink-soft">
        <span>{candidates.data ? `이 반에 없는 학생 ${items.length}${candidates.data.hasMore ? "명 이상" : "명"}` : "찾는 중"}</span>
        {items.length > 0 && !allShownSelected && (
          <button onClick={selectAllShown} className="text-pen hover:underline">
            보이는 학생 모두 고르기
          </button>
        )}
      </div>

      <div className="max-h-80 overflow-y-auto bg-surface">
        {candidates.error ? (
          <div className="px-5 py-4">
            <ErrorNote message={candidates.error.message} />
          </div>
        ) : !candidates.data ? (
          <Loading />
        ) : items.length === 0 ? (
          <p className="px-5 py-6 text-center text-[13px] text-ink-soft">
            {debounced || from ? "조건에 맞는 학생이 없어요." : "더 넣을 학생이 없어요. 가입한 학생이 모두 이 반에 있어요."}
          </p>
        ) : (
          <ul>
            {items.map((row) => {
              const checked = selected.has(row.id);
              return (
                <li key={row.id} className="border-b border-line last:border-b-0">
                  <label className={cx("flex cursor-pointer items-center gap-3 px-5 py-2.5", checked ? "bg-pen-tint" : "hover:bg-paper")}>
                    <input type="checkbox" checked={checked} onChange={() => toggle(row)} className="size-4 accent-pen" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{row.name}</span>
                      <span className="num block truncate text-[12px] text-ink-faint">{row.loginId}</span>
                    </span>
                    {row.myClassroomNames.length > 0 && (
                      <span className="flex max-w-[45%] flex-wrap justify-end gap-1">
                        {row.myClassroomNames.map((name) => (
                          <span key={name} className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft">
                            {name}
                          </span>
                        ))}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {candidates.data?.hasMore && (
          <p className="border-t border-line px-5 py-2 text-[12px] text-ink-faint">50명까지만 보여요. 이름으로 더 좁혀서 찾아 주세요.</p>
        )}
      </div>

      <div className="space-y-2 border-t border-line px-5 py-3">
        {selected.size > 0 && (
          <p className="text-[13px] text-ink-soft">
            고른 학생: {[...selected.values()].map((s) => s.name).join(", ")}
          </p>
        )}
        <ErrorNote message={error} />
        <div className="flex gap-2">
          <Button onClick={add} disabled={busy || selected.size === 0}>
            {busy ? "넣는 중" : selected.size > 0 ? `${selected.size}명 이 반에 넣기` : "학생을 골라 주세요"}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            닫기
          </Button>
        </div>
      </div>
    </div>
  );
}
