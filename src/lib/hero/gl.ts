/** Pass-through vertex shader: the triangle's positions are already in clip space. */
const VERTEX_SHADER = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';

/** One location per named uniform; `null` when the shader compiler optimised that uniform away. */
export type UniformLocations<K extends string> = Record<K, WebGLUniformLocation | null>;

export interface FullscreenProgram<K extends string> {
  uniforms: UniformLocations<K>;
  /** Frees the program and its vertex buffer. */
  dispose(): void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create a shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || 'Shader failed to compile');
  }
  return shader;
}

/**
 * Compiles `fragment` and draws it over the whole canvas with one oversized triangle.
 * Leaves the program in use and the triangle bound, so callers only set uniforms and draw.
 * Throws on any failure, with the GL info log as the message.
 */
export function createFullscreenProgram<K extends string>(
  gl: WebGLRenderingContext,
  fragment: string,
  uniformNames: readonly K[],
): FullscreenProgram<K> {
  const vertexShader = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  let fragmentShader: WebGLShader | null = null;
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  try {
    if (!program || !buffer) throw new Error('Could not allocate WebGL objects');
    fragmentShader = compile(gl, gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Program failed to link');
    }
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uniforms = Object.fromEntries(
      uniformNames.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as UniformLocations<K>;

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
