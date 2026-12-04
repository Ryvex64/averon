import { fetchTextureImage, loadingTracker } from '../loading/client';
import type { TextureTask } from '../loading/plan';

/** A 1x1 stand-in texture, used until the real map has loaded. It wraps in longitude, like the maps. */
export function placeholderTexture(gl: WebGLRenderingContext, unit: number, rgb: [number, number, number]): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error('Could not create a texture');
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(rgb));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); // the maps wrap around in longitude
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

/**
 * Decodes the image at `url` and uploads it into `texture` on texture `unit`, with mipmaps,
 * trilinear filtering and up to 8x anisotropic filtering. Values are uploaded as stored, with no
 * colour-space conversion, so data maps keep their exact values.
 *
 * Resolves `true` once uploaded, or `false` without touching the texture if `cancelled()` is true
 * or the context was lost by the time the image decoded. Rejects if the image can't be loaded.
 *
 * With `task`, the map is part of the first screen: it's downloaded with its bytes reported to the
 * loading screen as they arrive, and the upload is reported too.
 */
export async function loadMap(
  gl: WebGLRenderingContext,
  texture: WebGLTexture,
  unit: number,
  url: string,
  cancelled: () => boolean,
  task?: TextureTask,
): Promise<boolean> {
  let image: HTMLImageElement;
  if (task) {
    image = await fetchTextureImage(url, task);
  } else {
    image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
  }
  // Cancelled: whoever replaced this scene loads the map again (React remounts effects in development).
  if (cancelled()) return false;
  if (gl.isContextLost()) {
    if (task) loadingTracker().skip(task.upload, 'WebGL context lost');
    return false;
  }
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // the data map must keep its exact values
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  if (anisotropy) {
    const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
    gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
  }
  if (task) loadingTracker().done(task.upload);
  return true;
}
