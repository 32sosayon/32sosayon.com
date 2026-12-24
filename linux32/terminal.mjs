const $=id=>document.getElementById(id),terminal=$('terminal'),estado=$('estado'),start=$('iniciar'),stop=$('detener'),interrupt=$('interrumpir'),cmd=$('cmd'),send=$('enviar');
let vm=null,arrancando=false,generacion=0,timer=null,salida='';
function botones(activo){start.disabled=activo||arrancando;stop.disabled=!activo&&!arrancando;interrupt.disabled=!activo;cmd.disabled=!activo;send.disabled=!activo;}
function imprimir(x){salida=(salida+x).slice(-32000);terminal.textContent=salida;terminal.scrollTop=terminal.scrollHeight;}
async function apagar(mensaje='Apagado; la sesión no se guardó.'){generacion++;arrancando=false;clearTimeout(timer);const anterior=vm;vm=null;botones(false);estado.textContent=mensaje;if(anterior)try{await anterior.destroy()}catch{}}
start.onclick=async()=>{
 if(vm||arrancando)return;
 arrancando=true;botones(false);const mi=++generacion;salida='';terminal.textContent='';estado.textContent='Arrancando Linux real…';
 try{
  const {V86}=await import('./vendor/libv86.mjs');if(mi!==generacion)return;
  vm=new V86({wasm_path:'vendor/v86.wasm',bios:{url:'vendor/seabios.bin'},vga_bios:{url:'vendor/vgabios.bin'},cdrom:{url:'vendor/linux4.iso'},memory_size:64*1024*1024,vga_memory_size:8*1024*1024,autostart:true,disable_speaker:true,disable_keyboard:true,disable_mouse:true,serial_console:{type:'none'}});
  vm.add_listener('serial0-output-byte',b=>{if(mi!==generacion)return;if(b===10||b===13||b===9||(b>=32&&b<127))imprimir(String.fromCharCode(b));if(/~%\s*$/.test(salida))estado.textContent='Linux listo · consola aislada';});
  vm.add_listener('emulator-ready',()=>{if(mi!==generacion)return;arrancando=false;botones(true);estado.textContent='Sistema iniciando…';cmd.focus()});
  timer=setTimeout(()=>apagar('Sesión finalizada por límite de 15 minutos.'),15*60*1000);
 }catch(e){await apagar('No se pudo arrancar. Falta preparar los archivos Linux32 locales.');}
};
stop.onclick=()=>apagar();interrupt.onclick=()=>vm?.serial0_send('\u0003');$('form').onsubmit=e=>{e.preventDefault();if(!vm||arrancando||!cmd.value.trim())return;vm.serial0_send(cmd.value.replace(/[\r\n]/g,' ')+'\n');cmd.value='';cmd.focus()};
window.addEventListener('pagehide',()=>{clearTimeout(timer);vm?.destroy();vm=null});
