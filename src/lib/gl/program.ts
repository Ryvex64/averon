/** Pass-through vertex shader: the triangle's positions are already in clip space. */
const VERTEX_SHADER = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';

/** One location per named uniform; `null` when the shader compiler optimised that uniform away. */
export type UniformLocations<K extends string> = Record<K, WebGLUniformLocation | null>;

export interface FullscreenProgram<K extends string> {
  uniforms: UniformLocations<K>;
  /** Frees the program and its vertex buffer. */
  dispose(): void;
}

interface Pending {
  program: WebGLProgram;
  vertexShader: WebGLShader;
  fragmentShader: WebGLShader;
}

/** Compiles both shaders and links them, without waiting for or checking the result. */
function start(gl: WebGLRenderingContext, fragment: string): Pending {
  const program = gl.createProgram();
  const vertexShader = gl.createShader(gl.VERTEX_SHADER);
  const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER);
  if (!program || !vertexShader || !fragmentShader) throw new Error('Could not allocate WebGL objects');
  gl.shaderSource(vertexShader, VERTEX_SHADER);
  gl.shaderSource(fragmentShader, fragment);
  gl.compileShader(vertexShader);
  gl.compileShader(fragmentShader);
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  return { program, vertexShader, fragmentShader };
}

/**
 * Checks the compile and link results, then sets up the full-screen triangle and looks up the
 * uniforms. Leaves the program in use and the triangle bound. Throws with the GL info log.
 */
function finish<K extends string>(gl: WebGLRenderingContext, { program, vertexShader, fragmentShader }: Pending, uniformNames: readonly K[]): FullscreenProgram<K> {
  const buffer = gl.createBuffer();
  try {
    for (const shader of [vertexShader, fragmentShader]) {
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader failed to compile');
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Program failed to link');
    if (!buffer) throw new Error('Could not allocate WebGL objects');
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uniforms = Object.fromEntries(uniformNames.map((name) => [name, gl.getUniformLocation(program, name)])) as UniformLocations<K>;

    return {
      uniforms,
      dispose() {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      },
    };
  } catch (error) {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    throw error;
  } finally {
    // A linked program keeps what it needs; the shader objects themselves are no longer required.
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
  }
}

/**
 * Compiles `fragment` and draws it over the whole canvas with one oversized triangle.
 * Leaves the program in use and the triangle bound, so callers only set uniforms and draw.
 * Throws on any failure, with the GL info log as the message.
 */
export function createFullscreenProgram<K extends string>(gl: WebGLRenderingContext, fragment: string, uniformNames: readonly K[]): FullscreenProgram<K> {
  return finish(gl, start(gl, fragment), uniformNames);
}

/**
 * Like `createFullscreenProgram`, but lets the driver compile in the background where it can
 * (KHR_parallel_shader_compile), so a large shader doesn't stall the page. Rejects on failure.
 */
export async function createFullscreenProgramAsync<K extends string>(
  gl: WebGLRenderingContext,
  fragment: string,
  uniformNames: readonly K[],
): Promise<FullscreenProgram<K>> {
  const pending = start(gl, fragment);
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (parallel) {
    while (!gl.isContextLost() && !gl.getProgramParameter(pending.program, parallel.COMPLETION_STATUS_KHR)) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }
  return finish(gl, pending, uniformNames);
}
