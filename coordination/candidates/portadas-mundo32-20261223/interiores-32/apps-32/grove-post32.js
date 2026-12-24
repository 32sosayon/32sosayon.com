const boton=document.querySelector('[data-grove-post]');
if(boton){
 const cuerpo=document.getElementById(boton.getAttribute('aria-controls'));
 const ficha=boton.closest('li');
 function cerrar(){cuerpo.hidden=true;boton.setAttribute('aria-expanded','false');boton.textContent='Jugar aquí';cuerpo.replaceChildren();}
 boton.addEventListener('click',()=>{
  if(!cuerpo.hidden){cerrar();return}
  const marco=document.createElement('iframe');marco.src='/jugar/grove-street-32/?vista=post';marco.title='Grove Street · publicación jugable';marco.allow='fullscreen';marco.referrerPolicy='same-origin';
  cuerpo.replaceChildren(marco);cuerpo.hidden=false;
  boton.setAttribute('aria-expanded','true');boton.textContent='Cerrar juego';
 });
 new MutationObserver(()=>{if(ficha.hidden&&!cuerpo.hidden)cerrar();}).observe(ficha,{attributes:true,attributeFilter:['hidden']});
}
