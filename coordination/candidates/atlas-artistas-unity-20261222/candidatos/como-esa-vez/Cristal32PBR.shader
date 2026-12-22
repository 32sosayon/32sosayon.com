Shader "Motor32/Cristal32PBR"
{
 Properties {
  _BaseColor("Color mineral", Color) = (0.20,0.24,0.27,1)
  _InclusionColor("Color inclusiones", Color) = (0.08,0.09,0.11,1)
  _InclusionAmount("Inclusiones", Range(0,1)) = 0.12
  _InclusionScale("Escala local", Range(1,80)) = 14
  _Roughness("Rugosidad perceptual", Range(0.05,0.8)) = 0.22
  _RoughnessVariation("Variacion rugosidad", Range(0,0.3)) = 0.09
  _IOR("Indice refraccion", Range(1.45,1.6)) = 1.54
 }
 SubShader {
  Tags { "RenderType"="Opaque" "Queue"="Geometry" }
  LOD 250
  Cull Back
  ZWrite On
  CGPROGRAM
  #pragma target 3.0
  #pragma surface surf StandardSpecular fullforwardshadows vertex:vert addshadow
  #include "UnityCG.cginc"
  fixed4 _BaseColor, _InclusionColor;
  half _InclusionAmount, _Roughness, _RoughnessVariation, _IOR;
  float _InclusionScale;
  struct Input { float3 localPos; };
  void vert(inout appdata_full v, out Input o) { UNITY_INITIALIZE_OUTPUT(Input,o); o.localPos=v.vertex.xyz; }
  float hash21(float2 p) { float3 q=frac(float3(p.x,p.y,p.x)*0.1031); q+=dot(q,q.yzx+33.33); return frac((q.x+q.y)*q.z); }
  float noise2(float2 p) { float2 i=floor(p), f=frac(p); f=f*f*(3.0-2.0*f); return lerp(lerp(hash21(i),hash21(i+float2(1,0)),f.x),lerp(hash21(i+float2(0,1)),hash21(i+float2(1,1)),f.x),f.y); }
  void surf(Input IN,inout SurfaceOutputStandardSpecular o) {
   float2 p=float2(dot(IN.localPos,float3(1,0.37,0.11)),dot(IN.localPos,float3(0.13,0.57,1)))*_InclusionScale;
   half n=noise2(p);
   half inc=smoothstep(0.58,0.83,n)*_InclusionAmount;
   half rough=clamp(_Roughness+(n-0.5)*_RoughnessVariation,0.05,0.85);
   half v=(_IOR-1.0h)/(_IOR+1.0h); half f0=v*v;
   o.Albedo=lerp(_BaseColor.rgb,_InclusionColor.rgb,inc);
   o.Specular=half3(f0,f0,f0); // Fresnel Schlick nativo BRDF de StandardSpecular
   o.Smoothness=1.0h-rough;
   o.Occlusion=1.0h;
   o.Emission=half3(0,0,0);
   o.Alpha=1.0h;
  }
  ENDCG
 }
 Fallback "Diffuse"
}
