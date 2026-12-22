// Candidato generado por Claude Opus 5.6 Low. No compilado en Unity.
// Solo lectura: no modifica escenas, materiales ni mallas.
#if UNITY_EDITOR
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

public static class Motor32AuditoriaPbr
{
    static readonly bool IncluirHijos = false;
    static readonly string[] PropsBase = { "_MainTex", "_BaseMap", "_BaseColorMap" };
    static readonly string[] PropsNormal = { "_BumpMap", "_NormalMap" };

    sealed class Informe
    {
        public readonly List<string> Errores = new List<string>();
        public readonly List<string> Avisos = new List<string>();
    }

    [MenuItem("Motor32/Auditoría PBR")]
    static void Ejecutar()
    {
        var objetos = new HashSet<GameObject>();
        foreach (GameObject go in Selection.gameObjects)
        {
            if (go == null || EditorUtility.IsPersistent(go) || !go.scene.IsValid()
                || EditorSceneManager.IsPreviewScene(go.scene)) continue;

            if (!IncluirHijos) { objetos.Add(go); continue; }
            foreach (Transform t in go.GetComponentsInChildren<Transform>(true))
                objetos.Add(t.gameObject);
        }

        if (objetos.Count == 0)
        {
            Escribir(LogType.Warning, null, "Selecciona objetos de una escena abierta.");
            return;
        }

        var lista = new List<GameObject>(objetos);
        foreach (GameObject go in lista)
        {
            if (go.scene == lista[0].scene) continue;
            Escribir(LogType.Warning, null, "Selecciona objetos de una sola escena.");
            return;
        }
        lista.Sort((a, b) => string.CompareOrdinal(Clave(a.transform), Clave(b.transform)));

        int auditados = 0, omitidos = 0, errores = 0, avisos = 0;
        foreach (GameObject go in lista)
        {
            foreach (Renderer r in go.GetComponents<Renderer>())
            {
                if (r == null) continue;
                if (!(r is MeshRenderer) && !(r is SkinnedMeshRenderer)) { omitidos++; continue; }

                Informe inf = Auditar(r);
                auditados++;
                errores += inf.Errores.Count;
                avisos += inf.Avisos.Count;
                Publicar(r, inf);
            }
        }

        Escribir(LogType.Log, null,
            "RESUMEN | escena: " + lista[0].scene.name
            + " | objetos: " + lista.Count + " | renderers: " + auditados
            + " | omitidos (no malla): " + omitidos
            + " | errores: " + errores + " | advertencias: " + avisos);
    }

    static Informe Auditar(Renderer r)
    {
        var inf = new Informe();
        RevisarMalla(r, inf);
        RevisarMateriales(r, inf);
        RevisarEscala(r.transform, inf);
        if (r.GetComponentInParent<Collider>(true) == null)
            inf.Avisos.Add("Sin Collider en el objeto ni en sus padres");
        return inf;
    }

    static void RevisarMalla(Renderer r, Informe inf)
    {
        Mesh malla;
        if (r is SkinnedMeshRenderer skinned) malla = skinned.sharedMesh;
        else malla = r.TryGetComponent(out MeshFilter filtro) ? filtro.sharedMesh : null;

        if (malla == null) { inf.Errores.Add("Malla nula o MeshFilter ausente"); return; }

        string id = "Malla '" + malla.name + "': ";
        if (malla.vertexCount == 0) { inf.Errores.Add(id + "sin vértices"); return; }
        if (!malla.HasVertexAttribute(VertexAttribute.Normal)) inf.Avisos.Add(id + "sin normales; comprobar shader");
        if (!malla.HasVertexAttribute(VertexAttribute.Tangent)) inf.Avisos.Add(id + "sin tangentes; comprobar shader");
        if (!malla.HasVertexAttribute(VertexAttribute.TexCoord0)) inf.Avisos.Add(id + "sin UV0; comprobar shader");
    }

    static void RevisarMateriales(Renderer r, Informe inf)
    {
        Material[] mats = r.sharedMaterials; // No crea instancias.
        if (mats == null || mats.Length == 0) { inf.Errores.Add("Sin materiales"); return; }

        for (int i = 0; i < mats.Length; i++)
        {
            Material m = mats[i];
            if (m == null) { inf.Errores.Add("Material [" + i + "]: nulo"); continue; }

            string id = "Material [" + i + "] '" + m.name + "': ";
            Shader s = m.shader;
            if (s == null || s.name == "Hidden/InternalErrorShader")
            {
                inf.Errores.Add(id + "shader faltante o Error");
                continue;
            }
            if (ShaderUtil.ShaderHasError(s))
            {
                inf.Errores.Add(id + "shader '" + s.name + "' con errores");
                continue;
            }
            RevisarTextura(m, PropsBase, id + "textura base sin asignar", inf);
            RevisarTextura(m, PropsNormal, id + "mapa de normales sin asignar", inf);
        }
    }

    static void RevisarTextura(Material m, string[] props, string mensaje, Informe inf)
    {
        var vacias = new List<string>();
        foreach (string p in props)
        {
            if (!m.HasTexture(p)) continue;
            if (m.GetTexture(p) != null) return;
            vacias.Add(p);
        }
        if (vacias.Count > 0)
            inf.Avisos.Add(mensaje + " (" + string.Join(", ", vacias) + ")");
    }

    static void RevisarEscala(Transform origen, Informe inf)
    {
        for (Transform t = origen; t != null; t = t.parent)
        {
            Vector3 e = t.localScale;
            if (e.x < 0f || e.y < 0f || e.z < 0f)
                inf.Avisos.Add("Escala negativa en '" + t.name + "': "
                    + e.ToString("F3", CultureInfo.InvariantCulture));
        }
    }

    static void Publicar(Renderer r, Informe inf)
    {
        LogType tipo = inf.Errores.Count > 0 ? LogType.Error
            : inf.Avisos.Count > 0 ? LogType.Warning : LogType.Log;

        var sb = new StringBuilder();
        sb.Append(tipo == LogType.Log ? "OK" : "REVISAR").Append(" | ").Append(Ruta(r.transform))
          .Append(" (").Append(r.GetType().Name).Append(") | errores: ").Append(inf.Errores.Count)
          .Append(", advertencias: ").Append(inf.Avisos.Count);
        foreach (string e in inf.Errores) sb.Append("\n  [ERROR] ").Append(e);
        foreach (string a in inf.Avisos) sb.Append("\n  [ADVERTENCIA] ").Append(a);
        Escribir(tipo, r, sb.ToString());
    }

    static void Escribir(LogType tipo, Object contexto, string texto)
    {
        Debug.LogFormat(tipo, LogOption.NoStacktrace, contexto, "{0}", "[Motor32 PBR] " + texto);
    }

    static string Ruta(Transform t)
    {
        return t.parent == null ? t.name : Ruta(t.parent) + "/" + t.name;
    }

    static string Clave(Transform t)
    {
        string indice = t.GetSiblingIndex().ToString("D8", CultureInfo.InvariantCulture);
        return t.parent == null ? indice : Clave(t.parent) + "/" + indice;
    }
}
#endif
