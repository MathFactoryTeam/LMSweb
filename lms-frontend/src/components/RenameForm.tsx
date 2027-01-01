"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { Button, ErrorNote, Input } from "./ui";

/** 반, 학생 이름 바꾸기. path 로 PATCH { name } 을 보낸다 */
export function RenameForm({ path, label, current, maxLength, onSaved, onClose }: {
  path: string;
  label: string;
  current: string;
  maxLength: number;
  onSaved: (name: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = name.trim();

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!next || next === current) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await api<{ name: string }>(path, { method: "PATCH", body: { name: next } });
      await onSaved(saved.name);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "이름을 바꾸지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 px-5 py-4">
      <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={maxLength} aria-label={label} autoComplete="off" autoFocus required />
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !next || next === current}>
          {busy ? "바꾸는 중" : "이름 바꾸기"}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
      </div>
    </form>
  );
}
