'use client';

import { useRef, useState } from 'react';

type Sample = 'idle' | 'loading' | 'failed';

/** The damage photo input, with a sample photo for visitors who have none. */
export function PhotoField({
  id,
  disabled,
  onChange,
}: {
  id: string;
  disabled: boolean;
  onChange: (file: File | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [sample, setSample] = useState<Sample>('idle');
  const locked = disabled || sample === 'loading';

  async function attachSample() {
    setSample('loading');
    try {
      const response = await fetch('/sample-damage.jpg');
      if (!response.ok) throw new Error('SAMPLE_PHOTO_UNAVAILABLE');
      const file = new File([await response.blob()], 'sample-damage.jpg', { type: 'image/jpeg' });
      // Put the file in the input too, so the page shows its name as for a chosen file.
      const transfer = new DataTransfer();
      transfer.items.add(file);
      if (inputRef.current) inputRef.current.files = transfer.files;
      onChange(file);
      setSample('idle');
    } catch {
      setSample('failed');
    }
  }

  return (
    <>
      <label htmlFor={id}>Photo of the damage</label>
      <input
        id={id}
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={locked}
        onChange={(event) => onChange(event.target.files?.[0])}
      />
      <div className="sample-row">
        <button
          type="button"
          className="secondary"
          disabled={locked}
          onClick={() => void attachSample()}
        >
          Use a sample photo
        </button>
      </div>
      {sample === 'failed' && (
        <p className="hint" role="alert">
          The sample photo did not load. Try again or choose your own photo.
        </p>
      )}
      <p className="hint">
        Sample photo:{' '}
        <a href="https://commons.wikimedia.org/wiki/File:Vase_(AM_1936.73-6).jpg">
          Auckland Museum
        </a>
        , <a href="https://creativecommons.org/licenses/by/4.0">CC BY 4.0</a>.
      </p>
    </>
  );
}
