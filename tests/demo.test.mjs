import assert from 'node:assert/strict';
import {test,before,after} from 'node:test';
import {app} from '../server/index.mjs';

let server,url;
before(async () => {
  server=app();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  url='http://127.0.0.1:'+server.address().port;
});
after(()=>server.close());
test('main page has the redacted document notice and explicit send button',async()=>{
  const r=await fetch(url);
  assert.equal(r.status,200);
  const page=await r.text();
  assert.match(page,/Скрыто для вашей безопасности/);
  assert.match(page,/Отправить/);
});
test('chosen local PNG is verified in memory',async()=>{
  const data=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+tmhQAAAAASUVORK5CYII=','base64');
  const r=await fetch(url+'/api/image-check',{method:'POST',headers:{'Content-Type':'image/png'},body:data});
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{type:'image/png',bytes:data.length,stored:false});
});
test('invalid image format is rejected',async()=>{
  const r=await fetch(url+'/api/image-check',{method:'POST',headers:{'Content-Type':'image/png'},body:'hello'});
  assert.equal(r.status,415);
});
