import { useState } from 'react';
import { Sprout } from 'lucide-react';

interface CropImageProps {
  src?: string;
  alt: string;
  className?: string;
  title?: string;
}

export default function CropImage({ src, alt, className = '', title }: CropImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E8F0E8] via-[#FAF9F4] to-[#E3EAE3] text-[#123B2A] p-4 text-center ${className}`}
      >
        <Sprout className="w-8 h-8 text-[#075B42] mb-2" />
        <span className="text-xs font-medium text-[#66756B] line-clamp-1">
          {title || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
