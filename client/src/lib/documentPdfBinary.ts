/** Additional binary output for the shared FeuilleImprimable consultation
 * format. Not an official invoice/contract generator. The authentic brand
 * images are reused unchanged; no fiscal number, signature or amount invented. */
import type { LigneExport,FeuilleImprimable } from "./documents";
export type ConsultationColumn={cle:string;titre:string;largeurMm:number;numerique?:boolean};
export type ConsultationSheet=Omit<FeuilleImprimable,"colonnes"|"typeDocument"|"totaux"|"entiteLiee">&{colonnes:ConsultationColumn[];lignes:LigneExport[]};
const W=210,H=297,SCALE=7,LEFT=12,RIGHT=198,TOP=78,BOTTOM=270;
const INK="#152536",MUTED="#435266",GOLD="#B78D00",LINE="#DCE3EA";
const encoder=new TextEncoder();
function ascii(text:string){return encoder.encode(text);}
function image(src:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error("Actif documentaire de marque indisponible"));img.src=src;});}
function canvas(){const c=document.createElement("canvas");c.width=W*SCALE;c.height=H*SCALE;const ctx=c.getContext("2d");if(!ctx)throw Error("Rendu PDF indisponible");ctx.scale(SCALE,SCALE);ctx.imageSmoothingQuality="high";return{c,ctx};}
function font(ctx:CanvasRenderingContext2D,size:number,bold=false){ctx.font=`${bold?"700":"400"} ${size}px Arial, sans-serif`;ctx.textBaseline="top";}
/** Retain every glyph; split long words/references if a cell must wrap. */
function wrap(ctx:CanvasRenderingContext2D,value:string,width:number):string[]{
 const lines:string[]=[];for(const paragraph of value.split(/\r?\n/)){let current="";for(const word of paragraph.split(/\s+/)){const candidate=current?`${current} ${word}`:word;if(ctx.measureText(candidate).width<=width){current=candidate;continue;}if(current){lines.push(current);current="";}let chunk="";for(const ch of Array.from(word)){if(chunk&&ctx.measureText(chunk+ch).width>width){lines.push(chunk);chunk="";}chunk+=ch;}current=chunk;}lines.push(current);}return lines.length?lines:[""];
}
function write(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,color=INK,align:CanvasTextAlign="left"){ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(text,x,y);}
function imageAt(ctx:CanvasRenderingContext2D,img:HTMLImageElement,width:number,x:number,y:number){const height=img.naturalHeight/img.naturalWidth*width;ctx.drawImage(img,x,y,width,height);return height;}
function truncateSafe(v:unknown){return v===null||v===undefined?"—":String(v);}
/** A4 pages in genuine PDF 1.4 with compressed raster page images. The
 * original CSV remains the text-searchable/tableur companion. */
function pdfFromJpegs(jpegs:Uint8Array[]):Blob{
 const parts:Uint8Array[]=[];const offsets:number[]=[0];let length=0;
 function put(data:string|Uint8Array){const b=typeof data==="string"?ascii(data):data;parts.push(b);length+=b.length;}
 function obj(id:number,body:string|Uint8Array,streamHeader?:string){offsets[id]=length;put(`${id} 0 obj\n`);if(streamHeader!==undefined){put(`${streamHeader}\nstream\n`);put(body);put("\nendstream\n");}else put(body);put("\nendobj\n");}
 put("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");obj(1,"<< /Type /Catalog /Pages 2 0 R >>");const ids=jpegs.map((_,i)=>3+3*i);obj(2,`<< /Type /Pages /Count ${ids.length} /Kids [${ids.map(x=>`${x} 0 R`).join(" ")}] >>`);
 for(let i=0;i<jpegs.length;i++){const id=ids[i],imageId=id+1,contentId=id+2,b=jpegs[i];obj(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.890] /Resources << /XObject << /Pg ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);obj(imageId,b,`<< /Type /XObject /Subtype /Image /Width ${W*SCALE} /Height ${H*SCALE} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.byteLength} >>`);const contents=ascii("q 595.276 0 0 841.890 0 0 cm /Pg Do Q\n");obj(contentId,contents,`<< /Length ${contents.length} >>`);}
 const start=length,max=2+3*jpegs.length;put(`xref\n0 ${max+1}\n0000000000 65535 f \n`);for(let n=1;n<=max;n++)put(`${String(offsets[n]).padStart(10,"0")} 00000 n \n`);put(`trailer\n<< /Size ${max+1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
 return new Blob(parts.map(p=>Uint8Array.from(p).buffer),{type:"application/pdf"});
}
function jpeg(c:HTMLCanvasElement):Promise<Uint8Array>{return new Promise((resolve,reject)=>{c.toBlob(async blob=>{try{if(!blob)throw Error("Page indisponible");resolve(new Uint8Array(await blob.arrayBuffer()));}catch(e){reject(e);}},"image/jpeg",0.93);});}
export async function renderConsultationPdf(sheet:ConsultationSheet,now=new Date()):Promise<Blob>{
 if(!sheet.lignes.length)throw Error("Aucune ligne à éditer");if(Math.abs(sheet.colonnes.reduce((n,c)=>n+c.largeurMm,0)-(RIGHT-LEFT))>0.1)throw Error("Largeurs de colonnes invalides");
 const [logo,watermark]=await Promise.all([image("/document-brand/brand-compact.png"),image("/document-brand/brand-watermark.png")]);
 const {c:measure,ctx:m}=canvas();font(m,2.7);const rows=sheet.lignes.map(row=>{const cells=sheet.colonnes.map(col=>wrap(m,truncateSafe(row[col.cle]),col.largeurMm-3));return{cells,height:Math.max(10,...cells.map(l=>l.length*3.45+3))};});measure.width=0;measure.height=0;
 const pages:typeof rows[]=[];let current:typeof rows=[],y=TOP;
 for(const row of rows){if(row.height>BOTTOM-TOP)throw Error("Ligne trop longue pour une feuille de consultation");if(y+row.height>BOTTOM&&current.length){pages.push(current);current=[];y=TOP;}current.push(row);y+=row.height;}if(current.length)pages.push(current);
 const outputs:Uint8Array[]=[];
 for(const [index,page] of pages.entries()){
  const {c,ctx}=canvas();ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
  const wmHeight=148*watermark.naturalHeight/watermark.naturalWidth;imageAt(ctx,watermark,148,(W-148)/2,(H-wmHeight)/2);
  imageAt(ctx,logo,72,(W-72)/2,4);ctx.fillStyle=GOLD;ctx.fillRect(LEFT,46,RIGHT-LEFT,0.65);
  font(ctx,4.7,true);write(ctx,sheet.titre,W/2,49,INK,"center");font(ctx,2.8,true);write(ctx,"DOCUMENT DE CONSULTATION INTERNE — NON FISCAL",W/2,55,MUTED,"center");font(ctx,2.65);write(ctx,`Édité le ${now.toLocaleString("fr-FR")} · ${sheet.lignes.length} écriture(s) affichée(s)`,W/2,60,MUTED,"center");
  font(ctx,2.45);const context=sheet.sousTitre??"Journal comptable interne — montants enregistrés, sans total ni conversion";const headerLines=wrap(ctx,context,RIGHT-LEFT);headerLines.slice(0,2).forEach((line,i)=>write(ctx,line,W/2,64+i*3,MUTED,"center"));
  ctx.fillStyle=INK;ctx.fillRect(LEFT,71,RIGHT-LEFT,7);font(ctx,2.5,true);let x=LEFT;for(const col of sheet.colonnes){write(ctx,col.titre,x+(col.numerique?col.largeurMm-1.4:1.4),73.1,"#fff",col.numerique?"right":"left");x+=col.largeurMm;}
  y=TOP;for(const [rowIndex,row] of page.entries()){if(rowIndex%2===0){ctx.fillStyle="rgba(237,242,248,0.55)";ctx.fillRect(LEFT,y,RIGHT-LEFT,row.height);}font(ctx,2.7);x=LEFT;for(const [j,col] of sheet.colonnes.entries()){row.cells[j].forEach((line,i)=>write(ctx,line,x+(col.numerique?col.largeurMm-1.5:1.5),y+1.5+i*3.45,INK,col.numerique?"right":"left"));x+=col.largeurMm;}ctx.strokeStyle=LINE;ctx.lineWidth=0.15;ctx.beginPath();ctx.moveTo(LEFT,y+row.height);ctx.lineTo(RIGHT,y+row.height);ctx.stroke();y+=row.height;}
  ctx.fillStyle=GOLD;ctx.fillRect(LEFT,274,RIGHT-LEFT,0.4);font(ctx,2.3);const footer=(sheet.mentions??[]).join(" · ");wrap(ctx,footer,RIGHT-LEFT).slice(0,3).forEach((line,i)=>write(ctx,line,LEFT,277+i*3,MUTED));font(ctx,2.5,true);write(ctx,"www.mkapms.site",LEFT,289,MUTED);write(ctx,`Page ${index+1}/${pages.length}`,RIGHT,289,MUTED,"right");
  outputs.push(await jpeg(c));c.width=0;c.height=0;
 }
 return pdfFromJpegs(outputs);
}
