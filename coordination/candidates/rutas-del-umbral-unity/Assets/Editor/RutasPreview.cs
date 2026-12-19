#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine.SceneManagement;

namespace Rutas.Editor {
  static class RutasPreview {
    [MenuItem("Rutas del Umbral/Crear escena de juego")]
    public static void OpenGameScene() {
      if(EditorApplication.isPlayingOrWillChangePlaymode)return;
      if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
      const string path="Assets/Rutas/RutasDelUmbral.unity";
      if(AssetDatabase.LoadAssetAtPath<SceneAsset>(path)!=null) {
        EditorSceneManager.OpenScene(path,OpenSceneMode.Single);
        return;
      }
      var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
      EditorSceneManager.SaveScene(scene,path);
      var settings=new System.Collections.Generic.List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
      if(!settings.Exists(s=>s.path==path)){settings.Add(new EditorBuildSettingsScene(path,true));EditorBuildSettings.scenes=settings.ToArray();}
    }
  }
}
#endif
