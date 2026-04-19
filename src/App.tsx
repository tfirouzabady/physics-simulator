import { useEffect, useRef, useState } from "react";
import "./App.css";

type Ball = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  mass: number;
};

const WIDTH = 900;
const HEIGHT = 550;
const FLOOR_HEIGHT = 40;
const GRAVITY = 900;
const RESTITUTION = 0.82;
const AIR_DRAG = 0.999;

function random(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createBall(id: number, x?: number, y?: number): Ball {
  const radius = random(15, 28);
  const mass = radius * radius;

  return {
    id,
    x: x ?? random(80, WIDTH - 80),
    y: y ?? random(60, 180),
    vx: random(-150, 150),
    vy: random(-40, 40),
    radius,
    mass,
    color: `hsl(${Math.floor(random(0, 360))}, 70%, 60%)`,
  };
}

function resolveBallCollision(a: Ball, b: Ball) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = a.radius + b.radius;

  if (distance === 0 || distance >= minDistance) return;

  const nx = dx / distance;
  const ny = dy / distance;
  const overlap = minDistance - distance;

  const totalMass = a.mass + b.mass;
  const aMove = b.mass / totalMass;
  const bMove = a.mass / totalMass;

  a.x -= nx * overlap * aMove;
  a.y -= ny * overlap * aMove;
  b.x += nx * overlap * bMove;
  b.y += ny * overlap * bMove;

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velocityAlongNormal = rvx * nx + rvy * ny;

  if (velocityAlongNormal > 0) return;

  const impulse =
    (-(1 + RESTITUTION) * velocityAlongNormal) / (1 / a.mass + 1 / b.mass);

  const impulseX = impulse * nx;
  const impulseY = impulse * ny;

  a.vx -= impulseX / a.mass;
  a.vy -= impulseY / a.mass;
  b.vx += impulseX / b.mass;
  b.vy += impulseY / b.mass;
}

function App() {
  const [balls, setBalls] = useState<Ball[]>(() =>
    Array.from({ length: 8 }, (_, i) => createBall(i + 1))
  );
  const [running, setRunning] = useState(true);
  const [gravityScale, setGravityScale] = useState(1);
  const [showVectors, setShowVectors] = useState(false);

  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const nextIdRef = useRef<number>(9);

  const dragBallIdRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const animate = (time: number) => {
      if (!lastTimeRef.current) {
        lastTimeRef.current = time;
      }

      const dt = Math.min((time - lastTimeRef.current) / 1000, 0.025);
      lastTimeRef.current = time;

      if (running) {
        setBalls((prevBalls) => {
          const nextBalls = prevBalls.map((ball) => ({ ...ball }));

          for (const ball of nextBalls) {
            if (dragBallIdRef.current === ball.id) continue;

            ball.vy += GRAVITY * gravityScale * dt;

            ball.vx *= AIR_DRAG;
            ball.vy *= AIR_DRAG;

            ball.x += ball.vx * dt;
            ball.y += ball.vy * dt;

            if (ball.x - ball.radius < 0) {
              ball.x = ball.radius;
              ball.vx = Math.abs(ball.vx) * RESTITUTION;
            }

            if (ball.x + ball.radius > WIDTH) {
              ball.x = WIDTH - ball.radius;
              ball.vx = -Math.abs(ball.vx) * RESTITUTION;
            }

            if (ball.y - ball.radius < 0) {
              ball.y = ball.radius;
              ball.vy = Math.abs(ball.vy) * RESTITUTION;
            }

            const floorY = HEIGHT - FLOOR_HEIGHT;

            if (ball.y + ball.radius > floorY) {
              ball.y = floorY - ball.radius;
              ball.vy = -Math.abs(ball.vy) * RESTITUTION;
              ball.vx *= 0.99;

              if (Math.abs(ball.vy) < 8) {
                ball.vy = 0;
              }
            }
          }

          for (let i = 0; i < nextBalls.length; i++) {
            for (let j = i + 1; j < nextBalls.length; j++) {
              resolveBallCollision(nextBalls[i], nextBalls[j]);
            }
          }

          return nextBalls;
        });
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [running, gravityScale]);

  const addBall = () => {
    setBalls((prev) => [...prev, createBall(nextIdRef.current++)]);
  };

  const resetBalls = () => {
    nextIdRef.current = 9;
    setBalls(Array.from({ length: 8 }, (_, i) => createBall(i + 1)));
  };

  const clearBalls = () => {
    setBalls([]);
  };

  const getRelativePosition = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const handleMouseDown = (ballId: number) => {
    dragBallIdRef.current = ballId;
  };

  const handleMouseUp = () => {
    dragBallIdRef.current = null;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragBallIdRef.current === null) return;

    const { x, y } = getRelativePosition(e.clientX, e.clientY);

    setBalls((prevBalls) =>
      prevBalls.map((ball) => {
        if (ball.id !== dragBallIdRef.current) return ball;

        return {
          ...ball,
          x: clamp(ball.radius, x, WIDTH - ball.radius),
          y: clamp(ball.radius, y, HEIGHT - FLOOR_HEIGHT - ball.radius),
          vx: 0,
          vy: 0,
        };
      })
    );
  };

  const handleArenaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.ball === "true") return;

    const { x, y } = getRelativePosition(e.clientX, e.clientY);

    setBalls((prev) => [...prev, createBall(nextIdRef.current++, x, y)]);
  };

  const totalEnergy = balls.reduce(
    (sum, ball) => sum + 0.5 * ball.mass * (ball.vx * ball.vx + ball.vy * ball.vy),
    0
  );

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Game Physics Simulator</h1>
          <p>
            A 2D browser-based physics sandbox built with React and TypeScript.
          </p>
        </div>
      </header>

      <main className="layout">
        <section className="controls">
          <h2>Controls</h2>

          <div className="button-group">
            <button onClick={() => setRunning((prev) => !prev)}>
              {running ? "Pause" : "Play"}
            </button>
            <button onClick={addBall}>Add Ball</button>
            <button onClick={resetBalls}>Reset</button>
            <button onClick={clearBalls}>Clear</button>
          </div>

          <div className="control-block">
            <label htmlFor="gravity">Gravity: {gravityScale.toFixed(2)}x</label>
            <input
              id="gravity"
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={gravityScale}
              onChange={(e) => setGravityScale(Number(e.target.value))}
            />
          </div>

          <div className="checkbox-row">
            <input
              id="vectors"
              type="checkbox"
              checked={showVectors}
              onChange={(e) => setShowVectors(e.target.checked)}
            />
            <label htmlFor="vectors">Show velocity vectors</label>
          </div>

          <div className="stats">
            <div className="stat-card">
              <span>Balls</span>
              <strong>{balls.length}</strong>
            </div>
            <div className="stat-card">
              <span>Kinetic Energy</span>
              <strong>{Math.round(totalEnergy)}</strong>
            </div>
          </div>

          <div className="instructions">
            <h3>How to use</h3>
            <ul>
              <li>Click inside the arena to spawn a new ball.</li>
              <li>Drag a ball to reposition it.</li>
              <li>Use gravity and play/pause to test the simulation.</li>
            </ul>
          </div>
        </section>

        <section className="simulator-section">
          <div
            ref={containerRef}
            className="arena"
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onClick={handleArenaClick}
          >
            <div className="floor" />

            {balls.map((ball) => (
              <div key={ball.id}>
                <div
                  data-ball="true"
                  className="ball"
                  onMouseDown={() => handleMouseDown(ball.id)}
                  style={{
                    width: `${ball.radius * 2}px`,
                    height: `${ball.radius * 2}px`,
                    left: `${ball.x - ball.radius}px`,
                    top: `${ball.y - ball.radius}px`,
                    background: ball.color,
                  }}
                />
                {showVectors && (
                  <div
                    className="vector"
                    style={{
                      left: `${ball.x}px`,
                      top: `${ball.y}px`,
                      width: `${Math.min(Math.hypot(ball.vx, ball.vy) * 0.15, 80)}px`,
                      transform: `rotate(${Math.atan2(ball.vy, ball.vx)}rad)`,
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;