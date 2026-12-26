import test from "node:test";
import assert from "node:assert/strict";
import {projectVehicleMedia} from "./vehicleMedia";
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
