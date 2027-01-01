import { useId } from 'react';

/** A labelled text box. The hint and error are read out with it, and errors use words, not only colour. */
export default function Field({ label, hint, error, className = '', ...input }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1 block font-bold">{label}</label>
      <input
        id={id} aria-describedby={describedBy} aria-invalid={error ? true : undefined}
        className={`min-h-12 w-full rounded-xl border-2 bg-paper px-3 text-lg ${error ? 'border-bad' : 'border-line'}`}
        {...input}
      />
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-ink-soft">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-bold text-bad">! {error}</p>}
    </div>
  );
}
