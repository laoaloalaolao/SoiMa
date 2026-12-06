import React from 'react';

export type CornerFiligreeTone = 'gold' | 'jade' | 'vermilion' | 'neutral' | 'dzo';

const TONE_FILL: Record<CornerFiligreeTone, string> = {
  gold: '#E5B33A',
  jade: '#1F8260',
  vermilion: '#C93B2B',
  neutral: '#D4A548',
  dzo: '#F7DA7E',
};

const CornerTriangle: React.FC<{ fill: string; className: string }> = ({
  fill,
  className,
}) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <polygon
      points="1,1 13,1 1,13"
      fill={fill}
      stroke="var(--ui-border-solid)"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const OrnateCornerFiligree = React.memo<{
  tone?: CornerFiligreeTone;
  color?: string;
}>(function OrnateCornerFiligree({ tone = 'gold', color }) {
  const fill = color ?? TONE_FILL[tone];
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-[inherit] z-20"
      >
        <CornerTriangle fill={fill} className="absolute top-0 left-0" />
        <CornerTriangle fill={fill} className="absolute top-0 right-0 rotate-90" />
        <CornerTriangle fill={fill} className="absolute bottom-0 right-0 rotate-180" />
        <CornerTriangle fill={fill} className="absolute bottom-0 left-0 -rotate-90" />
      </div>
    );
  }
);
