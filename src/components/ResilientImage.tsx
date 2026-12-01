import { useState } from 'react';
import { Sprout } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  fallbackLabel?: string;
}

export default function ResilientImage({
  src,
  alt,
  className = '',
  priority = false,
  fallbackLabel = 'KRISHI SENSE AI',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0B2118] via-[#102B20] to-[#071A13] text-[#8CE6B4]/75 ${className}`}
      >
        <Sprout className="w-8 h-8 mb-2 text-[#42D392]/70" />
        <span className="text-xs font-mono tracking-wider uppercase">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`transition-opacity duration-500 ${loaded || priority ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
