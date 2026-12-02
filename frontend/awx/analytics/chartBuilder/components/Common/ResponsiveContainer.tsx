import type { FunctionComponent, ReactNode } from 'react';
import { useCallback, useEffect, useRef } from 'react';

interface Props {
  setWidth: (width: number) => void;
  height: number;
  children?: ReactNode;
}

export const ResponsiveContainer: FunctionComponent<Readonly<Props>> = ({
  setWidth,
  height,
  children = [],
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleResize = useCallback(() => {
    if (containerRef.current && containerRef.current.clientWidth) {
      setWidth(containerRef.current.clientWidth);
    } else {
      setWidth(500); // Container width to default to 500 (calculate for the padding)
    }
  }, [setWidth]);

  useEffect(() => {
    handleResize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [handleResize]);

  return (
    <div ref={containerRef}>
      <div style={{ height }}>{children}</div>
    </div>
  );
};
