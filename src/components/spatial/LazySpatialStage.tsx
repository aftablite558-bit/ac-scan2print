import {useEffect, useRef} from 'react';
import type {SpatialQualityProfile} from '../../lib/spatialCapabilities';

export interface LazySpatialStageProps {
  profile: Exclude<SpatialQualityProfile, 'fallback'>;
  onContextLost: () => void;
}

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;

  void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    float wave1 = sin(p.x * 2.8 + u_time * 0.45) * cos(p.y * 2.4 - u_time * 0.35);
    float wave2 = cos((p.x + p.y) * 3.4 - u_time * 0.3);
    float field = 0.5 + 0.25 * wave1 + 0.25 * wave2;

    float dCenter = length(p - vec2(0.18 * sin(u_time * 0.2), 0.08 * cos(u_time * 0.25)));
    float liquidRim = smoothstep(0.56, 0.26, abs(dCenter - 0.36)) * 0.55;
    float orbGlow = smoothstep(0.65, 0.0, length(p - vec2(0.32, -0.18))) * 0.22;

    vec3 deepNavy = vec3(0.024, 0.063, 0.114);
    vec3 midBlue = vec3(0.039, 0.137, 0.251);
    vec3 cyanRim = vec3(0.098, 0.851, 0.949);
    vec3 warmGlint = vec3(1.0, 0.541, 0.271);

    vec3 col = mix(deepNavy, midBlue, clamp(field, 0.0, 1.0));
    col += cyanRim * liquidRim * 0.42;
    col += warmGlint * orbGlow * smoothstep(0.0, 0.7, uv.x) * 0.35;

    float alpha = clamp(0.28 + liquidRim * 0.45 + orbGlow * 0.25, 0.18, 0.78);
    gl_FragColor = vec4(col, alpha);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function LazySpatialStage({
  profile,
  onContextLost,
}: LazySpatialStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: profile === 'high',
      powerPreference: profile === 'minimal' ? 'low-power' : 'default',
      failIfMajorPerformanceCaveat: true,
    });

    if (!gl) {
      onContextLost();
      return;
    }

    const vertexShader = compileShader(
      gl,
      gl.VERTEX_SHADER,
      VERTEX_SHADER_SOURCE,
    );
    const fragmentShader = compileShader(
      gl,
      gl.FRAGMENT_SHADER,
      FRAGMENT_SHADER_SOURCE,
    );

    if (!vertexShader || !fragmentShader) {
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
      onContextLost();
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      onContextLost();
      return;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      onContextLost();
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const positionLoc = gl.getAttribLocation(program, 'a_position');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resolutionLoc = gl.getUniformLocation(program, 'u_resolution');

    const dpr =
      profile === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width * dpr));
      const height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };

    resize();

    let rafId: number | null = null;
    let isVisible = true;
    let startTime = performance.now();

    const drawFrame = (now: number) => {
      resize();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.enableVertexAttribArray(positionLoc);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

      const elapsedSeconds =
        profile === 'minimal' ? 0.5 : (now - startTime) * 0.001;
      if (timeLoc) gl.uniform1f(timeLoc, elapsedSeconds);
      if (resolutionLoc)
        gl.uniform2f(resolutionLoc, canvas.width, canvas.height);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (
        profile !== 'minimal' &&
        isVisible &&
        document.visibilityState === 'visible'
      ) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = null;
      }
    };

    const startOrStopLoop = () => {
      if (
        profile !== 'minimal' &&
        isVisible &&
        document.visibilityState === 'visible' &&
        rafId === null
      ) {
        startTime = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      } else if (
        (!isVisible || document.visibilityState !== 'visible') &&
        rafId !== null
      ) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    drawFrame(performance.now());

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      onContextLost();
    };

    const handleVisibility = () => {
      startOrStopLoop();
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (entry) {
                isVisible = entry.isIntersecting;
                startOrStopLoop();
              }
            },
            {threshold: 0.05},
          )
        : null;

    observer?.observe(canvas);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('resize', resize);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      observer?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', resize);
      if (buffer) gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, [onContextLost, profile]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
    />
  );
}
