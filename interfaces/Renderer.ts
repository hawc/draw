interface ShaderUniform {
  value: null | number | string;
}

interface ShaderUniforms {
  [key: string]: ShaderUniform;
}

export interface Shader {
  uniforms: ShaderUniforms;
  vertexShader: string;
  fragmentShader: string;
}
