(() => {
  "use strict";
  const input=document.getElementById("buscar"),clear=document.getElementById("limpiar"),status=document.getElementById("contador"),empty=document.getElementById("vacio");
  const cards=[...document.querySelectorAll(".game")], filters=[...document.querySelectorAll(".filters button")];
  if (!input || !clear || !status || !empty) return;
  const clean=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const text=cards.map(card=>clean(card.textContent+" "+card.dataset.busqueda));
  const params=new URLSearchParams(location.search);
  let kind=filters.some(b=>b.dataset.kind===params.get("tipo"))?params.get("tipo"):"todo";
  input.value=(params.get("q")||"").slice(0,90);
  function refresh() {
    const tokens=clean(input.value).split(/\s+/).filter(Boolean);let count=0;
    cards.forEach((card,i)=>{const match=(kind==="todo"||kind===card.dataset.kind)&&tokens.every(t=>text[i].includes(t));card.hidden=!match;if(match)count++;});
    filters.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.kind===kind)));
    status.textContent=count===1?"1 aplicación":`${count} aplicaciones`;
    empty.hidden=count!==0;clear.hidden=input.value.length===0;
  }
  input.addEventListener("input",refresh);
  clear.addEventListener("click",()=>{input.value="";refresh();input.focus();});
  filters.forEach(b=>b.addEventListener("click",()=>{kind=b.dataset.kind;refresh();}));
  refresh();
})();
