using System;
namespace Motor32.LaFnn {
 public static class FnWorldLayout32 {
   public struct Signal {public readonly string Id,Label,Hex,Motif;public Signal(string i,string n,string c,string m){Id=i;Label=n;Hex=c;Motif=m;}}
   static readonly Signal[][] Routes={
     new[]{new Signal("6rE374t4N7A","Una 23","#b71c27","mirror"),new Signal("_JHPaLNV9VY","En la sin Patente","#67452d","car"),new Signal("znQZgGILgd0","Si tu Quiere","#bd2426","warm"),new Signal("EZvnBQ1mYVM","Bandida Del Bloke","#d06428","house"),new Signal("kGvC3Q3Q7fQ","Perdon Mama","#c39258","lamp"),new Signal("UJWhZvGrWWs","Pensandote","#46594d","cabin"),new Signal("lRsYx3mymGE","Como yo ati Te daba","#853b9a","cabin"),new Signal("R1Muc-F6bxg","Estrella","#f04484","headlights")},
     new[]{new Signal("iKqxeh79DGM","Como esa Vez","#df269e","chrome"),new Signal("W-3TfOp4sGk","Hagamoslo Otra vez","#ec82bd","pair"),new Signal("h8nSJYuI2e0","A donde Nos Llevara la Noche","#a83277","paper"),new Signal("RWZuW_2hPlI","Traete a Tu Amiga","#e94172","lamp"),new Signal("XsdElHlaKCc","Pali","#f1b729","disco"),new Signal("8A6kyb_rg5o","Dime Ma","#5b4dd9","bokeh"),new Signal("VyDeNUaGnXE","Se Dio","#e874e9","crystal"),new Signal("gDDx0LgKbms","Sprite","#f42eb1","flare")},
     new[]{new Signal("O-vhmHMKsgY","Diablo Ma","#b52b29","panel"),new Signal("JWoAlVIVl_g","Glock","#c42e2c","screen"),new Signal("BbrkDuW65qA","La Charla","#bf313e","triangle"),new Signal("d2dhVzGSIoU","Me Pedi","#d34b41","triangle"),new Signal("AG9wpR-H_SA","Sexo Con Veneno","#e31935","lines"),new Signal("siIeTfYEHYo","Toa Toa","#a90d27","speaker"),new Signal("nd0sn4jtGNY","Me Llama","#ff2b59","triangle")},
     new[]{new Signal("DiFFSb80etE","Bajo la Lluvia","#62777a","scanline"),new Signal("3jyzEPkpFSM","Ta To Bien","#c1c2c6","frame")},
     new[]{new Signal("1BlKIydpZ3g","Cuando tu y Yo","#176fdc","skyline"),new Signal("zKjI-jEQ_aQ","Alokate","#27b8ba","disco"),new Signal("2ddWT0u0UUo","Pendiente a Mi","#599de4","lens"),new Signal("jpADICRFNII","No Le Gusta el Bien","#7551af","lines"),new Signal("qH4wNnCFbuA","Criminal","#32c1ea","glitch"),new Signal("Z0QO5ZEougg","No Apague la Luz","#9ad72b","portal"),new Signal("xf2l8fv8Vic","CUATRIKEA","#8eb137","panel")},
     new[]{new Signal("I3pnbGnQuJI","Me Tiene Envuelto","#75b9fe","moon"),new Signal("lBX_Obw5WUs","Te Quiero Ver","#286dce","cards"),new Signal("V3JOlCOJN3Y","Enviciado","#5fa8db","toy"),new Signal("4vJjf-_j_0E","Dime donde Estas","#3696ae","planet")},
     new[]{new Signal("SHaE9Z3YEf0","Te Dare","#c89c35","maze"),new Signal("ujj5YGZs-kc","Caro","#e2c185","car"),new Signal("3qvhAQ1f7wg","Te Paso Pensando","#e7b976","rays")}
   };
   static readonly string[] Names={"barrio-cabina","club-magenta","galeria-escarlata","corredor-gris","azul-lima","mirador-cosmico","avenida-dorada"};
   public const int SegmentCount=7;public const double SegmentLength=360;
   public static string SegmentName(int i){return Names[i];}
   public static Signal[] Signals(int i){return (Signal[])Routes[i].Clone();}
   public static double SignalZ(int segment,int index){var n=Routes[segment].Length;if(index<0||index>=n)throw new ArgumentOutOfRangeException(nameof(index));return 28+(index+.5)*304/n;}
   public static double WorldZ(int segment,double localZ){if(segment<0||segment>=SegmentCount||double.IsNaN(localZ)||double.IsInfinity(localZ)||localZ<0||localZ>SegmentLength)throw new ArgumentOutOfRangeException();return segment*SegmentLength+localZ;}
 }
}
