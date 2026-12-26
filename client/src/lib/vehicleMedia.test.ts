import test from "node:test";
import assert from "node:assert/strict";
import {MAX_UPLOADED_VIDEO_BYTES,projectVehicleMedia} from "./vehicleMedia";
test("separates published 360 and ordinary videos, legacy media and images without duplicates",()=>{
 const result=projectVehicleMedia({videos360:["/uploads/tour.webm","/uploads/tour.webm"],videosNormales:["/uploads/tour.webm","https://cdn.example.invalid/clip.mp4?token=abc"],photos:[{url:"/uploads/photo.jpg",categorie:"exterieur"},{url:"/uploads/detail.webm",categorie:"video"},{url:"/uploads/old.mp4",categorie:"video360_2"},{url:"/uploads/tour.webm",categorie:"autres"}],photoCategories:{video360_1:["/uploads/old.mp4"],moteur:["/uploads/moteur.jpg"],autres:["/uploads/another.mov","/uploads/detail.webm"]},photoPrincipale:"/uploads/photo.jpg"});
 assert.deepEqual(result.clips,[{url:"/uploads/tour.webm",kind:"video360"},{url:"/uploads/old.mp4",kind:"video360"},{url:"https://cdn.example.invalid/clip.mp4?token=abc",kind:"video"},{url:"/uploads/detail.webm",kind:"video"},{url:"/uploads/another.mov",kind:"video"}]);
 assert.deepEqual(result.photoRows,[{url:"/uploads/photo.jpg",categorie:"exterieur"}]);
 assert.deepEqual(result.photoCategories,{moteur:["/uploads/moteur.jpg"],autres:[]});
 assert.equal(result.photoPrincipale,"/uploads/photo.jpg");
});
test("rejects executable, protocol-relative and credential-bearing media and never invents clips",()=>{
 assert.deepEqual(projectVehicleMedia({videos360:[null,"javascript:alert(1)","data:video/mp4,abc","//evil.invalid/file.mp4","/\\evil.invalid/file.mp4","https://user:pass@example.invalid/x.mp4",""],videosNormales:"not an array"}).clips,[]);
 assert.deepEqual(projectVehicleMedia({photoPrincipale:"/uploads/photo.jpg"}).clips,[]);
});

const videoData=(mime:string,bytes:Buffer)=>"data:"+mime+";base64,"+bytes.toString("base64");
const webm=videoData("video/webm",Buffer.from([0x1a,0x45,0xdf,0xa3,0x81,0]));
const mp4=videoData("video/mp4",Buffer.from([0,0,0,24,0x66,0x74,0x79,0x70,0x69,0x73,0x6f,0x6d]));
const photoData="data:image/jpeg;base64,/9j/2Q==";
test("seller's standard base64 upload survives projection, 360 wins, photos and other media stay",()=>{
 const result=projectVehicleMedia({videos360:[webm],videosNormales:[webm,mp4],photos:[{url:webm,categorie:"video360_2"},{url:mp4,categorie:"autres"},{url:photoData,categorie:"exterieur"}],photoCategories:{autres:[mp4,photoData]},photoPrincipale:photoData});
 assert.deepEqual(result.clips,[{url:webm,kind:"video360"},{url:mp4,kind:"video"}]);
 assert.deepEqual(result.photoRows,[{url:photoData,categorie:"exterieur"}]);
 assert.deepEqual(result.photoCategories,{autres:[photoData]});assert.equal(result.photoPrincipale,photoData);
});
test("denies nonvideo/spoofed, malformed or oversized upload data, never treats invalid video as a photo",()=>{
 const rejected=[
  "data:text/html;base64,PHNjcmlwdD4=",
  "data:image/svg+xml;base64,PHN2Zz4=",
  videoData("video/mp4",Buffer.from("<svg/>")),
  videoData("video/svg+xml",Buffer.from("<svg/>")),
  webm.replace("video/webm","application/octet-stream"),
  webm.replace("video/webm","video/mp4"),
  webm.replace(";base64,",";charset=utf-8;base64,"),
  webm.replace(";base64,",";base64,="),
  webm+"\n",
  webm.slice(0,-1),
  webm.replace("A","_"),
 ];
 // A 50 Mio limit leaves two bytes in its final quartet; without padding
 // this encoded length decodes to 50 Mio + 1 and must fail before decoding.
 const maxEncoded=4*Math.ceil(MAX_UPLOADED_VIDEO_BYTES/3);
 const prefix="data:video/webm;base64,", head=webm.slice(prefix.length).replace(/=+$/,"");
 const tooLarge=prefix+head+"A".repeat(maxEncoded-head.length);
 rejected.push(tooLarge);
 assert.deepEqual(projectVehicleMedia({videos360:rejected,videosNormales:rejected}).clips,[]);
 const malformed="data:video/webm;base64,not!base64";
 const result=projectVehicleMedia({photos:[{url:malformed,categorie:"autres"},{url:photoData}],photoCategories:{autres:[malformed,photoData]},photoPrincipale:malformed});
 assert.deepEqual(result.clips,[]);assert.deepEqual(result.photoRows,[{url:photoData,categorie:null}]);assert.deepEqual(result.photoCategories,{autres:[photoData]});assert.equal(result.photoPrincipale,undefined);
});
