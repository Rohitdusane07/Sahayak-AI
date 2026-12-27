import { lazy, Suspense } from 'react';
import type { RobotState } from '@/components/Robot3D';
import RobotMascot from '@/components/RobotMascot';

const Robot3DImpl = lazy(() => import('@/components/Robot3D'));

export type { RobotState };

interface LazyRobot3DProps {
  state?: RobotState;
  className?: string;
  height?: number | string;
  interactive?: boolean;
  showHalo?: boolean;
  scale?: number;
}

/** Code-splits Three.js / React Three Fiber so initial load stays crisp and fast. */
export default function LazyRobot3D(props: LazyRobot3DProps) {
  const size = typeof props.height === 'number' ? Math.min(props.height * 0.78, 280) : 240;
  return (
    <Suspense
      fallback={
        <div className={`flex items-center justify-center ${props.className ?? ''}`} style={{ height: props.height ?? 420 }}>
          <RobotMascot size={size} expression={props.state === 'thinking' ? 'thinking' : 'idle'} />
        </div>
      }
    >
      <Robot3DImpl {...props} />
    </Suspense>
  );
}
