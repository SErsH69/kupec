'use client';

import { CHANGELOG, CHANGE_META, UNRELEASED } from '@kupec/core';
import { Modal } from './ui';

/** «Что нового» — история версий продукта. */
export function ChangelogDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <Modal title="🎉 Что нового" subtitle="История обновлений kupec" onClose={onClose} size="lg">
      <div className="flex max-h-[60vh] flex-col gap-6 overflow-y-auto pr-1">
        {UNRELEASED.length > 0 && (
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-amber/15 px-2 py-0.5 text-sm font-bold text-amber">🚧 В разработке</span>
              <span className="text-xs text-muted">будет в следующей версии</span>
            </div>
            <ul className="mt-2 flex flex-col gap-1.5">
              {UNRELEASED.map((c, j) => (
                <li key={j} className="flex gap-2 text-sm">
                  <span className="shrink-0" title={CHANGE_META[c.type].label}>
                    {CHANGE_META[c.type].icon}
                  </span>
                  <span className="text-muted">{c.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {CHANGELOG.map((rel, i) => (
          <div key={rel.version} className="relative">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-accent/15 px-2 py-0.5 text-sm font-bold text-accent">
                v{rel.version}
              </span>
              {i === 0 && (
                <span className="rounded-md bg-green/15 px-1.5 py-0.5 text-[11px] font-semibold text-green">
                  свежее
                </span>
              )}
              <span className="text-sm font-semibold">{rel.title}</span>
              <span className="ml-auto text-xs text-muted">{rel.date}</span>
            </div>
            <ul className="mt-2 flex flex-col gap-1.5">
              {rel.changes.map((c, j) => (
                <li key={j} className="flex gap-2 text-sm">
                  <span className="shrink-0" title={CHANGE_META[c.type].label}>
                    {CHANGE_META[c.type].icon}
                  </span>
                  <span className="text-muted">{c.text}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
