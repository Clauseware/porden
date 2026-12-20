'use client';

import Image from 'next/image';
import { useState } from 'react';

export default function ClaimPhoto({ src }: { src: string }) {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <figure className="claim-photo">
      <Image
        src={src}
        alt="Photo of the damage"
        width={800}
        height={600}
        unoptimized
        style={{ width: 'auto', maxWidth: '100%', height: 'auto' }}
        onError={() => setVisible(false)}
      />
    </figure>
  );
}
