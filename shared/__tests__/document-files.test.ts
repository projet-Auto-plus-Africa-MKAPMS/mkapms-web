import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStoredDocumentReference, isUploadDocumentReference, latestDocumentsByType, parseDocumentDataUrl, MAX_DOCUMENT_BYTES } from '../document-files.js';

test('a normal stored PDF exceeds 500 characters and remains a recoverable byte-exact source',()=>{
 const raw=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(1024,65),Buffer.from('\n%%EOF')]);
 const url=`data:application/pdf;base64,${raw.toString('base64')}`;
 assert.ok(url.length>500);assert.ok(isUploadDocumentReference(url));assert.equal(parseDocumentDataUrl(url)?.size,raw.length);assert.deepEqual(Buffer.from(parseDocumentDataUrl(url)!.base64,'base64'),raw);
 assert.equal(isUploadDocumentReference(`data:application/pdf;base64,${Buffer.alloc(MAX_DOCUMENT_BYTES+1).toString('base64')}`),false);
});
test('reject unsafe or ephemeral document references and retain legacy HTTPS',()=>{
 for(const source of ['javascript:alert(1)','blob:https://example.invalid/abc','data:text/html;base64,PHNjcmlwdD4=','data:image/svg+xml;base64,PHN2Zz4=','data:application/pdf;base64,a!b=','http://example.invalid/document'])assert.equal(isStoredDocumentReference(source),false,source);
 assert.equal(isStoredDocumentReference('https://example.invalid/document.pdf'),true);
});
test('latest document and independently named other documents keep correct history',()=>{
 const docs=[{id:3,type:'kbis',label:'KBIS'},{id:2,type:'autre',label:'Assurance'},{id:1,type:'kbis',label:'KBIS'},{id:0,type:'autre',label:'Licence'}];
 const latest=latestDocumentsByType(docs);assert.equal(latest.get('kbis')?.id,3);assert.equal(latest.get('autre:Assurance')?.id,2);assert.equal(latest.get('autre:Licence')?.id,0);assert.equal(docs.length,4);
});
