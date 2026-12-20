import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export const limit = 2 * 1024 * 1024;
const png = Buffer.from([137,80,78,71,13,10,26,10]);
const mime = {
  '/': ['../client/index.html', 'text/html; charset=utf-8'],
  '/style.css': ['../client/style.css', 'text/css; charset=utf-8'],
  '/app.js': ['../client/app.js', 'text/javascript; charset=utf-8']
};
const headers = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store'
};
export function detectImage(data) {
  if (data.length >= 24 && data.subarray(0,8).equals(png) && data.subarray(12,16).toString() === 'IHDR') return 'image/png';
  if (data.length >= 4 && data[0] === 255 && data[1] === 216 && data[2] === 255 && data[data.length-2] === 255 && data[data.length-1] === 217) return 'image/jpeg';
  return null;
}
export function app() {
  return createServer(async (req,res) => {
    const json = (status,data) => {
      res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(data));
    };
    const address = req.headers.host || '';
    if (!/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(address)) return json(403,{error:'local_only'});
    const path = (req.url || '').split('?')[0];
    try {
      if (req.method === 'GET' && Object.hasOwn(mime,path)) {
        const [name,type] = mime[path];
        const data = await readFile(new URL(name,import.meta.url));
        res.writeHead(200,{...headers,'Content-Type':type});
        return res.end(data);
      }
      if (req.method !== 'POST' || path !== '/api/image-check') return json(404,{error:'not_found'});
      if (req.headers.origin && req.headers.origin !== 'http://' + address) return json(403,{error:'local_only'});
      const declared = req.headers['content-type'];
      if (!['image/png','image/jpeg'].includes(declared)) return json(415,{error:'unsupported_format'});
      if (Number(req.headers['content-length']) > limit) return json(413,{error:'too_large'});
      let count = 0;
      const chunks = [];
      for await (const chunk of req) {
        count += chunk.length;
        if (count > limit) {
          res.setHeader('Connection','close');
          return json(413,{error:'too_large'});
        }
        chunks.push(chunk);
      }
      const detected = detectImage(Buffer.concat(chunks));
      if (detected !== declared) return json(415,{error:'unsupported_format'});
      return json(200,{type:detected,bytes:count,stored:false});
    } catch {
      if (!res.headersSent) json(500,{error:'check_failed'});
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app().listen(4173,'127.0.0.1',()=>console.log('ScreenDots demo: http://127.0.0.1:4173'));
}
