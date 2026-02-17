import { useCallback, useEffect, useRef } from "react"

import frag from '../shaders/frag.frag'
import vert from '../shaders/vert.vert'

const AddNewTexture = (image: string, gl: WebGLRenderingContext, program: WebGLProgram) => new Promise((resolve, reject) => {
  const uFontSamplerLocationRef = gl.getUniformLocation(program, 'u_' + image.split('.')[0]);

  const TextureImage = new Image();
  TextureImage.src = '/' + image;

  TextureImage.onload = () => {
    const texture = gl.createTexture();
    gl.activeTexture(image === 'image.png' ? gl.TEXTURE0 : gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);

    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, TextureImage);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.uniform1i(uFontSamplerLocationRef, image === 'image.png' ? 0 : 1);

    console.log('Font atlas loaded successfully via native Image API.' + image);
    resolve;
  };

  TextureImage.onerror = (e) => {
    console.error('Failed to load font atlas:', e);
    reject;
  };
})

export default function Hello() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationId = useRef<number>(0);

  const scale = useRef<number>(30);
  const mix = useRef<number>(0);

  const vertexShaderSource = vert
  const fragmentShaderSource = frag

  const initializeShader = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl');
    if (!gl) {
      console.error('WebGL non supporté dans ce navigateur.');
      return;
    }

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const createShader = (glContext: WebGLRenderingContext, type: GLenum, source: string) => {
      const shader = glContext.createShader(type)!;
      glContext.shaderSource(shader, source);
      glContext.compileShader(shader);
      if (!glContext.getShaderParameter(shader, glContext.COMPILE_STATUS)) {
        console.error('Erreur de compilation du shader:', glContext.getShaderInfoLog(shader));
        glContext.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);

    if (!vertexShader || !fragmentShader) return;

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Erreur de liaison du programme:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    const positions = [
      -1.0, -1.0,
      1.0, -1.0,
      -1.0, 1.0,
      -1.0, 1.0,
      1.0, -1.0,
      1.0, 1.0,
    ];
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    const positionAttributeLocation = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionAttributeLocation);
    gl.vertexAttribPointer(positionAttributeLocation, 2, gl.FLOAT, false, 0, 0);

    // Uniforms
    const uTimeLocation = gl.getUniformLocation(program, 'u_time');
    const uResolutionLocation = gl.getUniformLocation(program, 'u_resolution');

    const uScaleLocation = gl.getUniformLocation(program, 'u_scale');

    const uMixLocation = gl.getUniformLocation(program, 'u_mix');

    Promise.all(['image.png', 'image2.png'].map((str) => AddNewTexture(str, gl, program))).then(() => startRendering)

    const startRendering = () => {
      let startTime = performance.now();

      const render = (currentTime: number) => {
        gl.uniform2f(uResolutionLocation, canvas.width, canvas.height);

        gl.uniform1f(uTimeLocation, startTime - currentTime);

        gl.uniform1f(uScaleLocation, scale.current);

        gl.uniform1f(uMixLocation, mix.current);

        gl.drawArrays(gl.TRIANGLES, 0, 6);

        animationId.current = requestAnimationFrame(render);
      };

      animationId.current = requestAnimationFrame(render);
    };

    startRendering();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (animationId.current) {
        cancelAnimationFrame(animationId.current);
      }
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteBuffer(positionBuffer);
    };
  }, []);

  useEffect(() => {
    const cleanup = initializeShader();
    return () => {
      if (cleanup) cleanup();
    };
  }, [initializeShader]);

  return (
    <>
      <input type="range" onChange={(e) => scale.current = Number(e.target.value)} min={1} max={1000} />
      <input type="range" onChange={(e) => mix.current = Number(e.target.value) / 1000} min={1} max={1000} />
      <canvas ref={canvasRef}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          zIndex: -1
        }}
      />
    </>
  )
}