/* KIE4004 Weeks 5–8. Classical undamped, single-machine models. */
(() => {
"use strict";
const R=Math.PI/180, D=1/R, s=x=>Math.sin(x*R), n=(x,k=4)=>Number(x).toFixed(k);
const $=(root,sel)=>root.querySelector(sel);
function graph(svg,series,range,labels,areas=[]){
  const [xmin,xmax,ymin,ymax]=range, x=v=>62+(v-xmin)/(xmax-xmin)*630, y=v=>263-(v-ymin)/(ymax-ymin)*228;
  const path=pts=>pts.map((p,i)=>(i?"L":"M")+x(p[0]).toFixed(2)+" "+y(p[1]).toFixed(2)).join(" ");
  let html='<g font-size="11" stroke="var(--border)" stroke-width="1">';
  for(let i=0;i<=5;i++){let xv=xmin+(xmax-xmin)*i/5,yv=ymin+(ymax-ymin)*i/5;html+='<path d="M'+x(xv)+' 35V263 M62 '+y(yv)+'H692" fill="none"/><text stroke="none" text-anchor="middle" x="'+x(xv)+'" y="281">'+n(xv,Math.abs(xmax-xmin)<5?2:0)+'</text><text stroke="none" text-anchor="end" x="54" y="'+(y(yv)+4)+'">'+n(yv,Math.abs(ymax-ymin)<10?2:0)+'</text>';}
  html+='</g><path stroke="currentColor" fill="none" d="M62 35V263H692"/><g font-size="12"><text x="62" y="19">'+labels[1]+'</text><text x="692" y="302" text-anchor="end">'+labels[0]+'</text></g>';
  for(const a of areas){if(a.points.length)html+='<path d="'+path(a.points)+'Z" fill="'+a.color+'" opacity=".23"/>';}
  series.forEach((a,i)=>{if(!a.points.length)return;html+='<path d="'+path(a.points)+'" fill="none" stroke="'+a.color+'" stroke-width="2.4" '+(a.dash?'stroke-dasharray="6 4"':'')+'/>';if(a.points.length===1)html+='<circle cx="'+x(a.points[0][0])+'" cy="'+y(a.points[0][1])+'" r="4" fill="'+a.color+'"/>';});
  svg.innerHTML=html;
  svg.setAttribute("aria-label",labels.join(" versus ")+". "+series.map(a=>a.name).join(", "));
  let legend=svg.parentNode.nextElementSibling;
  if(!legend||!legend.matches("[data-legend]")){legend=document.createElement("p");legend.dataset.legend="";legend.className="muted";svg.parentNode.after(legend);}
  legend.textContent=series.map(a=>a.name).join(" · ");
  // Match the order of the plotted series with colored line markers.
  legend.replaceChildren(...series.map(a=>{const span=document.createElement("span");span.style.display="inline-block";span.style.marginRight="14px";const mark=document.createElement("span");mark.style.display="inline-block";mark.style.width="20px";mark.style.borderTop="3px "+(a.dash?"dashed":"solid")+" "+a.color;mark.style.marginRight="5px";span.append(mark,document.createTextNode(a.name));return span;}));
}
const samples=(start,end,fn,count=180)=>Array.from({length:count+1},(_,i)=>{let x=start+(end-start)*i/count;return [x,fn(x)];});
const line=(name,color,points,dash=false)=>({name,color,points,dash});
const palette=["#3b82f6","#e17a24","#269b76","#a855f7"];
function read(root){const o={};for(const inp of root.querySelectorAll("input[type=number]")){const v=inp.valueAsNumber;if(!Number.isFinite(v)||v<Number(inp.min)||v>Number(inp.max))throw Error("Enter a valid "+inp.labels[0].textContent+" within its displayed range.");o[inp.id]=v;}return o;}
function critical(pm,pre,fault,post){
 const d0=Math.asin(pm/pre),du=Math.PI-Math.asin(pm/post);
 const c=(pm*(du-d0)+post*Math.cos(du)-fault*Math.cos(d0))/(post-fault);
 return {d0,du,dc:Math.acos(c)};
}
function stepRows(v,limit){
 const {f,h,pm,pre,fault,post,dt,tc,end}=v;
 if(!(pm<pre))throw Error("Require Pₘ < pre-fault Pmax for the initial lower equilibrium.");
 const event=Math.round(tc/dt),last=Math.round(end/dt);
 if(Math.abs(tc-event*dt)>1e-8||Math.abs(end-last*dt)>1e-8)throw Error("Clearing time and duration must be integer multiples of Δt.");
 if(tc>=end)throw Error("Plot duration must exceed clearing time.");
 let angle=Math.asin(pm/pre)*D,inc=0,k=180*f/h*dt*dt,rows=[];
 for(let i=0;i<=Math.min(last,limit);i++){
   let pe,pa,eventText="";
   if(i===0){const before=pm,after=fault*s(angle);pe=(before+after)/2;eventText="Fault onset (avg)";}
   else if(i===event){pe=(fault+post)*s(angle)/2;eventText="Clearing (avg)";}
   else pe=(i<event?fault:post)*s(angle);
   pa=pm-pe;const next=inc+k*pa;
   rows.push({t:i*dt,angle,pe,pa,ki:k*pa,next,eventText,inc});
   angle+=next;inc=next;
 }
 return {rows,k,last,du:pm<post?180-Math.asin(pm/post)*D:NaN};
}
function constant(root,v){
 const {f,h,pa,d0,t,p}=v;if(p%2!==0)throw Error("Number of poles must be even.");
 const a=180*f/h*pa,change=.5*a*t*t,dev=a*t*2/p/6,pts=samples(0,t,z=>d0+.5*a*z*z);
 $(root,"[data-results]").textContent="Acceleration: "+n(a,3)+" electrical °/s²\nAngle change: "+n(change,4)+" electrical °\nFinal angle: "+n(d0+change,4)+"°\nSynchronous speed: "+n(120*f/p,2)+" rpm\nFinal shaft speed: "+n(120*f/p+dev,3)+" rpm";
 const low=Math.min(d0,d0+change),high=Math.max(d0,d0+change),pad=Math.max(1,(high-low)*.1);
 graph($(root,"[data-plot]"),[line("Rotor angle",palette[0],pts)],[0,t,low-pad,high+pad],["Time (s)","Electrical angle (°)"]);
}
function power(root,v){
 const {e,v:vol,x,pm,h,f}=v,pk=e*vol/x;
 let msg="Pre-fault Pmax = "+n(pk)+" pu\nFault Pmax = "+n(pk/2.6)+" pu\nPost-fault Pmax = "+n(pk/1.4)+" pu\n";
 if(pm<pk){const a=Math.asin(pm/pk),ps=pk*Math.cos(a),wn=Math.sqrt(Math.PI*f*ps/h);msg+="Lower equilibrium: "+n(a*D,3)+"°; upper equilibrium: "+n(180-a*D,3)+"°\nPₛ = "+n(ps)+" pu/rad; ωₙ = "+n(wn)+" rad/s; fₙ = "+n(wn/(2*Math.PI))+" Hz";}
 else if(Math.abs(pm-pk)<1e-10)msg+="At 90°: zero synchronizing stiffness (limit).";
 else msg+="No pre-fault equilibrium: Pₘ exceeds Pmax.";
 $(root,"[data-results]").textContent=msg;
 graph($(root,"[data-plot]"),[line("Pre-fault Pₑ",palette[0],samples(0,180,d=>pk*s(d))),line("Fault Pₑ",palette[1],samples(0,180,d=>pk/2.6*s(d))),line("Post-fault Pₑ",palette[2],samples(0,180,d=>pk/1.4*s(d))),line("Mechanical Pₘ",palette[3],[[0,pm],[180,pm]],true)],[0,180,0,Math.max(pk,pm)*1.1],["Electrical angle (°)","Power (pu)"]);
}
const cases={zero:[1,2.1,0,2.1],nonzero:[1,2.5048,.9304,2.1708],mid:[1,2.1,.8077,1.5]};
function area(root,v){
 const [pm,pre,fault,post]=cases[$(root,"#case").value],c=critical(pm,pre,fault,post),slider=$(root,"#clear");
 slider.min=String(c.d0*D);slider.max=String(c.du*D);
 const d=Math.max(c.d0*D,Math.min(c.du*D,Number(slider.value))),z=d*R;
 $(root,"#clear-label").textContent=n(d,2)+"°";
 const a1=pm*(z-c.d0)+fault*(Math.cos(z)-Math.cos(c.d0)),a2=post*(Math.cos(z)-Math.cos(c.du))-pm*(c.du-z),margin=a2-a1;
 let msg="Initial angle: "+n(c.d0*D,3)+"°; upper equilibrium: "+n(c.du*D,3)+"°\nCritical clearing angle: "+n(c.dc*D,3)+"°\nA₁ = "+n(a1,5)+" pu·rad; A₂ available (signed) = "+n(a2,5)+" pu·rad\nEnergy margin = "+n(margin,5)+" pu·rad\n"+(Math.abs(margin)<1e-4?"Near critical boundary":margin>0?"First-swing energy margin positive":"First-swing unstable");
 if(fault===0)msg+="\nCritical time = "+n(Math.sqrt(2*v.h*(c.dc-c.d0)/(Math.PI*v.f*pm)),5)+" s (constant acceleration)";
 else msg+="\nNonzero fault power: clearing time requires numerical integration.";
 $(root,"[data-results]").textContent=msg;
 const aStart=c.d0*D,aEnd=c.du*D,lo=Math.asin(pm/post)*D;
 const polygon=(l,r,fn)=>[[l,pm],...samples(l,r,fn,80),[r,pm]];
 const shades=[{points:polygon(aStart,d,x=>fault*s(x)),color:palette[0]}];
 if(d<lo)shades.push({points:polygon(d,lo,x=>post*s(x)),color:"#dc2626"});
 if(aEnd>Math.max(d,lo))shades.push({points:polygon(Math.max(d,lo),aEnd,x=>post*s(x)),color:palette[2]});
 graph($(root,"[data-plot]"),[line("Pre-fault Pₑ",palette[0],samples(0,180,x=>pre*s(x))),line("Fault Pₑ",palette[1],samples(0,180,x=>fault*s(x))),line("Post-fault Pₑ",palette[2],samples(0,180,x=>post*s(x))),line("Pₘ",palette[3],[[0,pm],[180,pm]],true),line("Clearing angle","#64748b",[[d,0],[d,Math.max(pre,post)]],true)],[0,180,0,Math.max(pre,post,pm)*1.1],["Electrical angle (°)","Power (pu)"],shades);
}
function showSteps(root,v,limit){
 const {rows,k,last,du}=stepRows(v,limit); const tail=rows[rows.length-1];
 let verdict="Curve still in progress; run more intervals.";
 const crossing=Number.isFinite(du)&&rows.some(r=>r.t>=v.tc&&r.angle>=du&&r.inc>0);
 const turned=rows.some((r,i)=>i>0&&r.t>v.tc&&r.inc<=0&&rows[i-1].inc>0);
 if(!Number.isFinite(du))verdict="No lower post-fault equilibrium (Pₘ ≥ Pmax,post).";
 else if(crossing)verdict="Upper post-fault equilibrium crossed with positive increment: first-swing loss of synchronism.";
 else if(turned)verdict="First turning point observed below the upper equilibrium (first-swing stable in this model).";
 else if(rows.length===last+1)verdict="No decisive turning point or crossing yet; extend the duration.";
 $(root,"[data-results]").textContent="k = "+n(k,5)+" electrical °/pu\nDisplayed through t = "+n(tail.t,3)+" s; δ = "+n(tail.angle,4)+"°\n"+(Number.isFinite(du)?"Upper post-fault equilibrium: "+n(du,3)+"°\n":"")+verdict;
 $(root,"[data-rows]").innerHTML=rows.map(r=>"<tr>"+[n(r.t,3),n(r.angle,4),n(r.pe,5),n(r.pa,5),n(r.ki,5),n(r.next,5),r.eventText||"—"].map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("");
 let min=Math.min(...rows.map(r=>r.angle)),max=Math.max(...rows.map(r=>r.angle)),pad=Math.max(3,(max-min)*.08);
 const series=[line("Rotor angle",palette[0],rows.map(r=>[r.t,r.angle])),line("Fault cleared",palette[1],[[v.tc,min-pad],[v.tc,max+pad]],true)];
 graph($(root,"[data-plot]"),series,[0,v.end,min-pad,max+pad],["Time (s)","Electrical angle (°)"]);
 $(root,"[data-step]").disabled=rows.length===last+1; return last;
}
function mount(root){
 const mode=root.dataset.stabilityLab,defaults=Array.from(root.querySelectorAll("input,select")).map(e=>[e,e.value,e.min,e.max]);let limit=0;
 const render=()=>{try{const v=read(root);if(mode==="constant")constant(root,v);else if(mode==="power")power(root,v);else if(mode==="area")area(root,v);else showSteps(root,v,limit);}
 catch(e){$(root,"[data-results]").textContent=e.message;$(root,"[data-plot]").replaceChildren();const rows=$(root,"[data-rows]");if(rows)rows.replaceChildren();const b=$(root,"[data-step]");if(b)b.disabled=false;}};
 root.querySelectorAll("input,select").forEach(el=>el.addEventListener("input",()=>{limit=0;render();}));
 $(root,"[data-reset]").addEventListener("click",()=>{defaults.forEach(([e,v,min,max])=>{if(e.tagName==="INPUT"){e.min=min;e.max=max;}e.value=v;});limit=0;render();});
 $(root,"[data-step]")?.addEventListener("click",()=>{limit++;render();});
 $(root,"[data-run]")?.addEventListener("click",()=>{limit=10000;render();});
 render();
}
// Smoke tests can use the same pure functions as the interactive labs.
if(typeof module!=="undefined"&&module.exports){module.exports={critical,stepRows};}
if(typeof document!=="undefined")document.querySelectorAll("[data-stability-lab]").forEach(mount);
})();