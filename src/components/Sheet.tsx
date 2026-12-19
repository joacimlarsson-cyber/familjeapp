"use client";

/** Enkel bottenpanel (som i iOS) för formulär och detaljer. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl bg-white p-5 safe-bottom" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="text-stone-500 text-2xl leading-none" aria-label="Stäng">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
