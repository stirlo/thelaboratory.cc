/** Paint a static sun halo with WebGL when available. The CSS sun remains visible on its own. */
export function createOrbitGlow(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return;

  const program = gl.createProgram();
  const position = gl.createShader(gl.VERTEX_SHADER);
  const colour = gl.createShader(gl.FRAGMENT_SHADER);
  if (!program || !position || !colour) return;
  gl.shaderSource(position, 'attribute vec2 corner; void main() { gl_Position = vec4(corner, 0., 1.); }');
  gl.shaderSource(colour, `
    precision mediump float;
    uniform vec2 sun;
    uniform vec2 size;
    void main() {
      float d = length((gl_FragCoord.xy - sun * size) / size.y);
      float halo = (1. - smoothstep(.025, .26, d)) * .42;
      vec3 rgb = mix(vec3(1., .36, .12), vec3(1., .69, .40), 1. - smoothstep(.025, .18, d));
      gl_FragColor = vec4(rgb * halo, halo);
    }
  `);
  gl.compileShader(position);
  gl.compileShader(colour);
  gl.attachShader(program, position);
  gl.attachShader(program, colour);
  gl.linkProgram(program);
  gl.deleteShader(position);
  gl.deleteShader(colour);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }

  const corners = gl.createBuffer();
  if (!corners) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const attribute = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(gl.getUniformLocation(program, 'size'), canvas.width, canvas.height);
  gl.viewport(0, 0, canvas.width, canvas.height);
  const sun = gl.getUniformLocation(program, 'sun');

  // A single draw per solar update keeps the visual static between meaningful changes.
  function draw(x, y) {
    if (gl.isContextLost()) return;
    gl.uniform2f(sun, x, 1 - y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return draw;
}
