import React from 'react';
import { cn } from '@/lib/utils';

export function createIcons8Icon(slug: string, altText?: string): React.ComponentType<{ className?: string }> {
  const IconComponent: React.FC<{ className?: string }> = ({ className }) => {
    const url = `https://img.icons8.com/material-rounded/48/ffffff/${slug}.png`;
    return (
      <span
        role="img"
        aria-label={altText || slug}
        className={cn('inline-block shrink-0 bg-current', className)}
        style={{
          maskImage: `url(${url})`,
          WebkitMaskImage: `url(${url})`,
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
        }}
      />
    );
  };
  IconComponent.displayName = `Icons8(${slug})`;
  return IconComponent;
}
