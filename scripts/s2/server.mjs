import {createServer} from 'node:http';
import {assemble} from '../../adventure/current.mjs';
import {verify} from './verify.mjs';
await verify();
const {route,host,entry}=await assemble(process.argv[2]||'esc146');
const server=createServer(async(req,res)=>{
 if(req.headers.host!==host)return res.writeHead(421).end();
 try{await route(req,res)}catch(e){console.error(e);if(!res.headersSent)res.writeHead(500);res.end()}
});
server.listen(41774,'127.0.0.1',()=>console.log('READY http://'+host+entry));
