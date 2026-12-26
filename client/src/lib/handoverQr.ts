/** ISO/IEC 18004 QR Model 2, version 1-L, alphanumeric, fixed mask 0.
 * Only accepts the generated 16-character handover token. No remote encoder,
 * no URL, no personal data. 19 data and 7 Reed–Solomon correction codewords. */
const SIZE=21;
const ALPHA="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
function multiply(x:number,y:number){let r=0;while(y){if(y&1)r^=x;y>>=1;x<<=1;if(x&256)x^=0x11d;}return r;}
export function handoverQR(value:string):boolean[][]{
  if(!/^[0-9A-HJKMNP-TV-Z]{16}$/.test(value))throw new Error("Code QR invalide");
  const bits:number[]=[];
  const append=(n:number,count:number)=>{for(let i=count-1;i>=0;i--)bits.push((n>>i)&1);};
  append(2,4);append(value.length,9);
  for(let i=0;i<value.length;i+=2)append(45*ALPHA.indexOf(value[i])+ALPHA.indexOf(value[i+1]),11);
  append(0,4);while(bits.length%8)bits.push(0);
  const data:number[]=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
  for(let i=0;data.length<19;i++)data.push(i%2?0x11:0xec);
  // Generator ∏(x−αⁱ), i=0..6, in GF(256).
  let poly=[1],root=1;
  for(let i=0;i<7;i++){const p=Array(poly.length+1).fill(0) as number[];poly.forEach((v,j)=>{p[j]^=v;p[j+1]^=multiply(v,root);});poly=p;root=multiply(root,2);}
  const rem=[...data,...Array(7).fill(0)] as number[];
  for(let i=0;i<data.length;i++){const factor=rem[i];for(let j=0;j<poly.length;j++)rem[i+j]^=multiply(poly[j],factor);}
  const stream=[...data,...rem.slice(19)].flatMap(n=>Array.from({length:8},(_,i)=>(n>>(7-i))&1));
  const matrix=Array.from({length:SIZE},()=>Array<boolean>(SIZE).fill(false));
  const reserved=Array.from({length:SIZE},()=>Array<boolean>(SIZE).fill(false));
  const mark=(x:number,y:number,b:boolean)=>{if(x>=0&&x<SIZE&&y>=0&&y<SIZE){matrix[y][x]=b;reserved[y][x]=true;}};
  for(const [cx,cy] of [[3,3],[17,3],[3,17]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));mark(cx+dx,cy+dy,d!==2&&d!==4);}
  for(let i=8;i<13;i++){mark(i,6,i%2===0);mark(6,i,i%2===0);}
  // Format L (01), mask 0: BCH masked format sequence 0x77c4.
  const fmt=0x77c4,bit=(i:number)=>((fmt>>i)&1)===1;
  for(let i=0;i<=5;i++)mark(8,i,bit(i));mark(8,7,bit(6));mark(8,8,bit(7));mark(7,8,bit(8));for(let i=9;i<15;i++)mark(14-i,8,bit(i));
  for(let i=0;i<8;i++)mark(20-i,8,bit(i));for(let i=8;i<15;i++)mark(8,6+i,bit(i));mark(8,13,true);
  let offset=0,up=true;
  for(let right=20;right>=1;right-=2){if(right===6)right--;for(let k=0;k<SIZE;k++){const y=up?20-k:k;for(let dx=0;dx<2;dx++){const x=right-dx;if(!reserved[y][x]){matrix[y][x]=Boolean(stream[offset++])!==((x+y)%2===0);}}}up=!up;}
  if(offset!==208)throw new Error("Matrice QR incomplète");
  return matrix;
}
