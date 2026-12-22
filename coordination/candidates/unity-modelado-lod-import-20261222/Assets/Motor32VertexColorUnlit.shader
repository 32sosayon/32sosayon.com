Shader "Motor32/QA/VertexColorUnlit" {
    SubShader {
        Tags {"RenderType"="Opaque" "Queue"="Geometry"}
        Cull Off
        ZWrite On
        Pass {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            struct V { float4 pos:POSITION; float4 color:COLOR; };
            struct I { float4 pos:SV_POSITION; float4 color:COLOR; };
            I vert(V v) {
                I o;
                o.pos=UnityObjectToClipPos(v.pos);
                o.color=v.color;
                return o;
            }
            float4 frag(I i):SV_Target {
                float3 rgb=i.color.rgb;
                #if defined(UNITY_COLORSPACE_GAMMA)
                rgb = LinearToGammaSpace(rgb);
                #endif
                return float4(rgb,1);
            }
            ENDCG
        }
    }
    Fallback Off
}
