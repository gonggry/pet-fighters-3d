import {arena} from './server.mjs';
const port = Number(process.env.PET_FIGHTERS_LOCAL_PORT || '54189');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid PET_FIGHTERS_LOCAL_PORT.');
const server=arena({statsKey:'',rankKey:''});
server.on('error',err=>{console.error(err.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port+'/ in your browser. Ctrl+C stops it.'));
