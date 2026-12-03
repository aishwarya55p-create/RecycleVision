/* v8 extras: progress bar, count-up, parallax tilt, scan effect, pledge numbers */
(function(){
  const $=(s)=>document.querySelector(s);
  // progress bar
  const bar=document.createElement("div");bar.className="progress";document.body.prepend(bar);
  const onScroll=()=>{const h=document.documentElement;bar.style.width=(h.scrollTop/(h.scrollHeight-h.clientHeight||1)*100)+"%";};
  addEventListener("scroll",onScroll,{passive:true});onScroll();
  // count-up
  const io=new IntersectionObserver((es)=>es.forEach((e)=>{
    if(!e.isIntersecting)return;io.unobserve(e.target);
    const el=e.target,end=parseFloat(el.dataset.to),suf=el.dataset.suf||"",dec=+(el.dataset.dec||0),t0=performance.now();
    (function tick(t){const p=Math.min((t-t0)/1400,1),v=end*(1-Math.pow(1-p,3));el.textContent=v.toFixed(dec)+suf;if(p<1)requestAnimationFrame(tick);})(t0);
  }),{threshold:.6});
  document.querySelectorAll("[data-to]").forEach((el)=>io.observe(el));
  // hero tilt
  const scene=$(".scene");
  if(scene&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&matchMedia("(hover:hover)").matches){
    $(".hero").addEventListener("mousemove",(e)=>{const x=(e.clientX/innerWidth-.5),y=(e.clientY/innerHeight-.5);
      scene.style.transform=`perspective(900px) rotateY(${x*8}deg) rotateX(${-y*6}deg) translate(${x*10}px,${y*8}px)`;});
    $(".hero").addEventListener("mouseleave",()=>scene.style.transform="");
  }
  // scanning animation while classifying
  const res=$("#result"),drop=$("#drop");
  if(res&&drop)new MutationObserver(()=>drop.classList.toggle("scanning",res.getAttribute("aria-busy")==="true"))
    .observe(res,{attributes:true,attributeFilter:["aria-busy"]});
  // pledge numbers
  document.querySelectorAll(".pledge-grid>div").forEach((d,i)=>d.dataset.n="0"+(i+1));
})();
