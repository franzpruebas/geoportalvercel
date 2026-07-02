const CONFIG={
tablas:[
{nombre:'barrios',color:'#e41a1c',weight:2,fillOpacity:.2,activo:true},
{nombre:'policia_wgs84',color:'#377eb8',activo:true,point:true},
{nombre:'bomberos_wgs84',color:'#4daf4a',activo:true,point:true},
{nombre:'reportes_ciudadanos',color:'#f59e0b',activo:true,point:true}
]
};

const osmTile='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const osmAttr='&copy; <a href="https://openstreetmap.org">OSM</a> contributors';
const satTile='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const satAttr='&copy; <a href="https://esri.com">Esri</a>';

const map=L.map('map',{zoomControl:true}).setView([-1.5,-78.5],7);

const capaBaseOSM=L.tileLayer(osmTile,{attribution:osmAttr,maxZoom:19});
const capaBaseSat=L.tileLayer(satTile,{attribution:satAttr,maxZoom:18});
capaBaseOSM.addTo(map);

const capas={};
const loading=document.getElementById('loading');

function cargando(mostrar){loading.classList.toggle('active',mostrar)}

const camposExcluir=new Set([
'geom','geometry','geojson','gid','id','objectid','OBJECTID','Id',
'objectid_1','objectid_2','objectid_3','objectid_4','orig_fid',
'fid_','fid_1','fid','Shape_Leng','Shape_Area','shape_leng',
'shape_le_1','shape_le_2','shape_le_3','f_creado','doc_creaci','infograf',
'alicuota_e','alicuota_t','cla_catast','cod_territ','valor_m_','stock_tonc','ha'
]);

function formatoPopup(propiedades,nombreTabla){
let html=`<div style="font-family:Inter,system-ui,sans-serif;min-width:200px">
<div style="background:linear-gradient(135deg,#0f1b2d,#1a2d4a);color:#fff;padding:8px 14px;font-weight:600;font-size:14px">${nombreTabla}</div>
<div style="padding:10px 14px;background:#f8fafc">`;
let count=0;
Object.entries(propiedades).forEach(([k,v])=>{
if(camposExcluir.has(k)||v===null||v===undefined||v==='')return;
count++;
const etiqueta=k.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
html+=`<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #e2e8f0;font-size:13px;gap:12px">
<span style="color:#64748b;flex-shrink:0">${etiqueta}</span>
<span style="font-weight:600;color:#0f1b2d;text-align:right">${v}</span>
</div>`;
});
    if(count===0)html+=`<div style="color:#94a3b8;font-size:13px;padding:6px 0;text-align:center">Sin atributos</div>`;
if(nombreTabla==='reportes_ciudadanos'&&propiedades.id){
const est=propiedades.estado||'pendiente';
const coloresEst={pendiente:'#f59e0b',trabajando:'#3b82f6',completado:'#22c55e'};
html+=`<div style="padding:8px 0 0;border-top:1px solid #e2e8f0;margin-top:6px">
<div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:6px">ESTADO</div>
<div style="display:flex;gap:4px">`;
['pendiente','trabajando','completado'].forEach(e=>{
const activo=e===est;
html+=`<button onclick="cambiarEstado(${propiedades.id},'${e}')" style="flex:1;padding:5px 4px;border:none;border-radius:4px;font-size:10px;font-weight:600;cursor:pointer;color:#fff;background:${activo?coloresEst[e]:'#cbd5e1'};transition:all.2s${activo?';box-shadow:0 1px 4px rgba(0,0,0,.2)':''}" ${activo?'disabled':''}>${e.charAt(0).toUpperCase()+e.slice(1)}</button>`;
});
html+=`</div></div>`;
}
html+='</div></div>';
return html;
}

function iconoColor(color){
return L.divIcon({
className:'',
html:`<div style="width:16px;height:16px;background:${color};border:3px solid #fff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
iconSize:[16,16],
iconAnchor:[8,8],
popupAnchor:[0,-12]
});
}

async function consultarTabla(tabla){
const url=`/api/proxy?table=${tabla.nombre}&select=*`;
const res=await fetch(url);
if(!res.ok)throw new Error(`Error en tabla ${tabla.nombre}: ${res.status}`);
const datos=await res.json();
if(!datos||datos.length===0)return null;

const features=datos.map(reg=>{
let geom=reg.geom||reg.geometry||reg.geojson;
if(typeof geom==='string'){try{geom=JSON.parse(geom)}catch(e){geom=null}}
if(geom&&geom.type){
return{type:'Feature',properties:reg,geometry:geom};
}
const lat=reg.lat??reg.latitude??reg.latitud;
const lon=reg.lon??reg.lng??reg.longitude??reg.longitud;
if(lat!==undefined&&lon!==undefined){
return{type:'Feature',properties:reg,geometry:{type:'Point',coordinates:[parseFloat(lon),parseFloat(lat)]}};
}
return null;
}).filter(Boolean);

if(features.length===0)return null;

const isPoint=tabla.point||features.every(f=>f.geometry.type==='Point');

if(isPoint){
const markers=L.layerGroup();
features.forEach(f=>{
const coords=f.geometry.coordinates;
const m=L.marker([coords[1],coords[0]],{icon:iconoColor(tabla.color)});
m.bindPopup(formatoPopup(f.properties,tabla.nombre));
markers.addLayer(m);
});
return markers;
}

return L.geoJSON({type:'FeatureCollection',features},{
style:{color:tabla.color,weight:tabla.weight||2,fillOpacity:tabla.fillOpacity||.25},
pointToLayer:(f,ll)=>
L.circleMarker(ll,{radius:6,fillColor:tabla.color,color:tabla.color,weight:2,fillOpacity:.6}),
onEachFeature:(feat,lay)=>{
lay.bindPopup(formatoPopup(feat.properties,tabla.nombre));
}
});
}

async function cargarCapas(){
cargando(true);
let count=0;
for(const t of CONFIG.tablas){
try{
const capa=await consultarTabla(t);
if(capa){
capas[t.nombre]=capa;
if(t.activo)capa.addTo(map);
count++;
}else if(t.nombre==='reportes_ciudadanos'){
capas[t.nombre]=L.layerGroup();
if(t.activo)capas[t.nombre].addTo(map);
}
}catch(e){
console.warn(`No se pudo cargar ${t.nombre}:`,e);
mostrarToast(`No se pudo cargar ${t.nombre}: ${e.message}`,'error');
}
}
if(count>0){
const grupo=L.featureGroup();
Object.values(capas).forEach(c=>{
if(c.getLayers){c.eachLayer(l=>grupo.addLayer(l))}else{grupo.addLayer(c)}
});
if(grupo.getLayers().length>0)map.fitBounds(grupo.getBounds().pad(.05));
}else{
mostrarToast('No se encontraron datos en las tablas.','error');
}
cargando(false);
}

function toggleCapa(nombre,activa){
const capa=capas[nombre];
if(!capa)return;
if(activa){
map.addLayer(capa);
}else{
map.removeLayer(capa);
}
}

function cambiarBase(tipo){
document.querySelectorAll('.basemap-btn').forEach(b=>b.classList.remove('active'));
if(tipo==='sat'){
map.removeLayer(capaBaseOSM);
if(!map.hasLayer(capaBaseSat))capaBaseSat.addTo(map);
document.querySelector('[data-base="sat"]').classList.add('active');
}else{
map.removeLayer(capaBaseSat);
if(!map.hasLayer(capaBaseOSM))capaBaseOSM.addTo(map);
document.querySelector('[data-base="osm"]').classList.add('active');
}
}

document.querySelectorAll('.switch input[type="checkbox"]').forEach(cb=>{
cb.addEventListener('change',function(){
toggleCapa(this.dataset.layer,this.checked);
});
});
document.querySelectorAll('.basemap-btn').forEach(btn=>{
btn.addEventListener('click',()=>cambiarBase(btn.dataset.base));
});
document.querySelector('[data-base="osm"]').classList.add('active');

/* ---- Reportes ciudadanos ---- */

const reportState={lat:null,lng:null,marker:null};

const modalWrap=document.getElementById('modalReporte');
const btnReportar=document.getElementById('btnReportar');
const btnCerrar=document.getElementById('btnCerrarModal');
const btnCancelar=document.getElementById('btnCancelar');
const btnEnviar=document.getElementById('btnEnviar');
const btnGeo=document.getElementById('btnGeo');
const locationInfo=document.getElementById('locationInfo');
const tipoProblema=document.getElementById('tipoProblema');
const comentarios=document.getElementById('comentarios');

function abrirModal(){
modalWrap.classList.add('active');
btnEnviar.disabled=true;
}
function cerrarModal(){
modalWrap.classList.remove('active');
if(reportState.marker){map.removeLayer(reportState.marker);reportState.marker=null}
reportState.lat=null;reportState.lng=null;
locationInfo.className='location-info warning';
locationInfo.innerHTML='<span>&#9888;</span><span>A&uacute;n no has seleccionado una ubicaci&oacute;n en el mapa</span>';
tipoProblema.value='';comentarios.value='';
}

btnReportar.addEventListener('click',abrirModal);
btnCerrar.addEventListener('click',cerrarModal);
btnCancelar.addEventListener('click',cerrarModal);

map.on('click',function(e){
if(!modalWrap.classList.contains('active'))return;
const {lat,lng}=e.latlng;
reportState.lat=lat;reportState.lng=lng;
if(reportState.marker)map.removeLayer(reportState.marker);
reportState.marker=L.marker([lat,lng],{draggable:true}).addTo(map)
.bindPopup('Ubicaci&oacute;n del reporte')
.openPopup();
reportState.marker.on('dragend',function(){
const pos=this.getLatLng();
reportState.lat=pos.lat;reportState.lng=pos.lng;
actualizarInfoUbicacion();
});
actualizarInfoUbicacion();
});

function actualizarInfoUbicacion(){
const lat=reportState.lat.toFixed(6);
const lng=reportState.lng.toFixed(6);
locationInfo.className='location-info';
locationInfo.innerHTML=`<span>&#9989;</span><span>Ubicaci&oacute;n: <strong>${lat}</strong>, <strong>${lng}</strong></span>`;
btnEnviar.disabled=false;
}

btnGeo.addEventListener('click',function(){
if(!navigator.geolocation){
locationInfo.className='location-info warning';
locationInfo.innerHTML='<span>&#9888;</span><span>Geolocalizaci&oacute;n no soportada</span>';
return;
}
navigator.geolocation.getCurrentPosition(
function(pos){
const {latitude:lat,longitude:lng}=pos.coords;
reportState.lat=lat;reportState.lng=lng;
if(reportState.marker)map.removeLayer(reportState.marker);
reportState.marker=L.marker([lat,lng],{draggable:true}).addTo(map)
.bindPopup('Ubicaci&oacute;n del reporte')
.openPopup();
reportState.marker.on('dragend',function(){
const p=this.getLatLng();
reportState.lat=p.lat;reportState.lng=p.lng;
actualizarInfoUbicacion();
});
actualizarInfoUbicacion();
map.setView([lat,lng],15);
},
function(){
locationInfo.className='location-info warning';
locationInfo.innerHTML='<span>&#9888;</span><span>No se pudo obtener la ubicaci&oacute;n</span>';
},
{enableHighAccuracy:true}
);
});

btnEnviar.addEventListener('click',async function(){
const tipo=tipoProblema.value;
const com=comentarios.value.trim();
if(!tipo||!reportState.lat){btnEnviar.disabled=true;return}
btnEnviar.disabled=true;
btnEnviar.textContent='Enviando...';
try{
const body={
tipo_problema:tipo,
comentarios:com||null,
lat:reportState.lat,
lng:reportState.lng
};
const res=await fetch('/api/proxy?table=reportes_ciudadanos',{
method:'POST',
headers:{'Content-Type':'application/json','Prefer':'return=minimal'},
body:JSON.stringify(body)
});
if(!res.ok)throw new Error(`Error ${res.status}`);
mostrarToast('Reporte enviado correctamente. Gracias!','success');
cerrarModal();
recargarReportes();
}catch(e){
mostrarToast('Error al enviar el reporte.','error');
console.error(e);
btnEnviar.disabled=false;
btnEnviar.textContent='Enviar reporte';
}
});

async function recargarReportes(){
try{
if(capas['reportes_ciudadanos']&&map.hasLayer(capas['reportes_ciudadanos'])){
map.removeLayer(capas['reportes_ciudadanos']);
}
const capaReportes=await consultarTabla({nombre:'reportes_ciudadanos',color:'#f59e0b',point:true});
if(capaReportes){
capas['reportes_ciudadanos']=capaReportes;
capaReportes.addTo(map);
const cb=document.querySelector('.switch input[data-layer="reportes_ciudadanos"]');
if(cb&&!cb.checked){cb.checked=true}
}else{
capas['reportes_ciudadanos']=L.layerGroup().addTo(map);
}
}catch(e){console.warn('No se pudo recargar reportes:',e)}
}

function mostrarToast(msg,tipo){
const div=document.createElement('div');
div.className=`toast ${tipo}`;
div.textContent=msg;
document.body.appendChild(div);
setTimeout(()=>{div.remove()},4000);
}

tipoProblema.addEventListener('change',()=>{
btnEnviar.disabled=!(tipoProblema.value&&reportState.lat);
});

/* ---- Cambiar estado ---- */
async function cambiarEstado(id,nuevoEstado){
try{
const res=await fetch(`/api/proxy?table=reportes_ciudadanos&id=eq.${id}`,{
method:'PATCH',
headers:{'Content-Type':'application/json','Prefer':'return=minimal'},
body:JSON.stringify({estado:nuevoEstado})
});
if(!res.ok)throw new Error(`Error ${res.status}`);
mostrarToast(`Reporte #${id} marcado como "${nuevoEstado}".`,'success');
recargarReportes();
}catch(e){
mostrarToast('Error al actualizar estado.','error');
console.error(e);
}
}

/* ---- PDF ---- */
const btnPDF=document.getElementById('btnPDF');

btnPDF.addEventListener('click',async function(){
btnPDF.disabled=true;
btnPDF.textContent='Generando...';
try{
const res=await fetch('/api/proxy?table=reportes_ciudadanos&select=*');
if(!res.ok)throw new Error('Error al obtener datos');
const datos=await res.json();
if(!datos||datos.length===0){mostrarToast('No hay reportes para exportar.','error');btnPDF.disabled=false;btnPDF.textContent='Descargar PDF';return}
const ahora=new Date().toLocaleDateString('es-EC');
let html=`
<div style="font-family:Inter,sans-serif;padding:30px">
<div style="text-align:center;margin-bottom:20px">
<h1 style="font-size:20px;color:#0f1b2d;margin:0">Geoportal del Barrio</h1>
<p style="font-size:12px;color:#64748b;margin:4px 0 0">Reportes Ciudadanos — Generado: ${ahora}</p>
</div>
<table style="width:100%;border-collapse:collapse;font-size:11px">
<thead>
<tr style="background:#0f1b2d;color:#fff">
<th style="padding:8px;text-align:left;border:1px solid #0f1b2d">#</th>
<th style="padding:8px;text-align:left;border:1px solid #0f1b2d">Tipo</th>
<th style="padding:8px;text-align:left;border:1px solid #0f1b2d">Comentarios</th>
<th style="padding:8px;text-align:left;border:1px solid #0f1b2d">Latitud</th>
<th style="padding:8px;text-align:left;border:1px solid #0f1b2d">Longitud</th>
<th style="padding:8px;text-align:left;border:1px solid #0f1b2d">Estado</th>
<th style="padding:8px;text-align:left;border:1px solid #0f1b2d">Fecha</th>
</tr>
</thead>
<tbody>`;
datos.forEach((r,i)=>{
const fecha=r.fecha_creacion?new Date(r.fecha_creacion).toLocaleDateString('es-EC'):'-';
html+=`<tr style="background:${i%2===0?'#fff':'#f8fafc'}">
<td style="padding:6px 8px;border:1px solid #e2e8f0">${i+1}</td>
<td style="padding:6px 8px;border:1px solid #e2e8f0">${r.tipo_problema||'-'}</td>
<td style="padding:6px 8px;border:1px solid #e2e8f0">${r.comentarios||'-'}</td>
<td style="padding:6px 8px;border:1px solid #e2e8f0">${r.lat||'-'}</td>
<td style="padding:6px 8px;border:1px solid #e2e8f0">${r.lng||'-'}</td>
<td style="padding:6px 8px;border:1px solid #e2e8f0">${r.estado||'pendiente'}</td>
<td style="padding:6px 8px;border:1px solid #e2e8f0">${fecha}</td>
</tr>`;
});
html+=`</tbody></table>
<div style="text-align:center;margin-top:20px;font-size:10px;color:#94a3b8">UTPL 2026 — Especialidad SIG</div>
</div>`;
const opt={margin:[10,10,10,10],filename:'reportes_ciudadanos.pdf',image:{type:'jpeg',quality:.95},html2canvas:{scale:2,useCORS:true},jsPDF:{unit:'mm',format:'a4',orientation:'landscape'}};
await html2pdf().set(opt).from(html).save();
mostrarToast('PDF generado correctamente.','success');
}catch(e){
mostrarToast('Error al generar PDF.','error');
console.error(e);
}finally{
btnPDF.disabled=false;
btnPDF.textContent='Descargar PDF';
}
});

/* ---- Gráfico Barrios ---- */
const modalGrafico=document.getElementById('modalGrafico');
const btnGrafico=document.getElementById('btnGrafico');
const btnCerrarGrafico=document.getElementById('btnCerrarGrafico');
let chartInstancia=null;

btnGrafico.addEventListener('click',async()=>{
try{
btnGrafico.disabled=true;
btnGrafico.textContent='Cargando...';
modalGrafico.classList.add('active','p-e-auto');
const res=await fetch('/api/proxy?table=barrios&select=BARRIO,AREA&order=BARRIO.asc');
if(!res.ok)throw new Error('Error al obtener datos');
const data=await res.json();
const labels=data.map(d=>d.BARRIO);
const valores=data.map(d=>d.AREA);
const ctx=document.getElementById('chartBarrios').getContext('2d');
if(chartInstancia)chartInstancia.destroy();
chartInstancia=new Chart(ctx,{
type:'bar',
data:{
labels,
datasets:[{
label:'Área (ha)',
data:valores,
backgroundColor:'rgba(8,145,178,.75)',
borderColor:'#0891b2',
borderWidth:1,
borderRadius:3
}]
},
options:{
responsive:true,
maintainAspectRatio:false,
plugins:{
legend:{display:false},
tooltip:{
callbacks:{
label:ctx=>`${ctx.parsed.y.toFixed(2)} ha`
}
}
},
scales:{
y:{
beginAtZero:true,
title:{display:true,text:'Área (ha)',color:'#64748b'},
grid:{color:'rgba(0,0,0,.06)'}
},
x:{
grid:{display:false},
ticks:{maxRotation:45,font:{size:10}}
}
}
}
});
btnGrafico.disabled=false;
btnGrafico.textContent='Gráfico Barrios';
}catch(e){
modalGrafico.classList.remove('active');
btnGrafico.disabled=false;
btnGrafico.textContent='Gráfico Barrios';
mostrarToast('Error al cargar datos para el gráfico.','error');
console.error(e);
}
});

btnCerrarGrafico.addEventListener('click',()=>{
modalGrafico.classList.remove('active','p-e-auto');
});

cargarCapas();
