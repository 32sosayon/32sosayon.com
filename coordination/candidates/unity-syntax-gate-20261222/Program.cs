using System;
using System.IO;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
public static class Program {
 public static int Main(string[] args){
  var files=args.SelectMany(x=>Directory.GetFiles(x,"*.cs",SearchOption.AllDirectories)).Distinct().OrderBy(x=>x,StringComparer.Ordinal).ToArray();
  if(files.Length==0){Console.Error.WriteLine("No Unity C# source files");return 2;}
  int errors=0;
  foreach(var f in files)foreach(bool legacy in new[]{false,true}){
   var opts=new CSharpParseOptions(LanguageVersion.CSharp7_3,preprocessorSymbols:legacy?new[]{"ENABLE_LEGACY_INPUT_MANAGER","UNITY_EDITOR"}:new[]{"UNITY_EDITOR"});
   var tree=CSharpSyntaxTree.ParseText(File.ReadAllText(f),opts,f);
   foreach(var diag in tree.GetDiagnostics().Where(x=>x.Severity==DiagnosticSeverity.Error)){Console.Error.WriteLine(diag);errors++;}
  }
  Console.WriteLine($"{files.Length} files; {files.Length*2} syntax parses; {errors} syntax errors. Unity API resolution, shader, Editor and PlayMode NOT tested.");
  return errors==0?0:1;
 }
}