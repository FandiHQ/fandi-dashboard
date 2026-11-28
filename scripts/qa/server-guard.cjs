'use strict';
// Server-side egress guard for this Next QA process and its inherited workers.
// Next uses ephemeral localhost ports; no non-loopback TCP/DNS/TLS is allowed.
const net=require('node:net'),dns=require('node:dns'),tls=require('node:tls'),dgram=require('node:dgram');
const allowed=new Set(['127.0.0.1','localhost','::1']);
const deny=()=>{throw new Error('QA_DASHBOARD_EXTERNAL_NETWORK_BLOCKED');};
const original=net.Socket.prototype.connect;
net.Socket.prototype.connect=function(...args){const first=Array.isArray(args[0])?args[0][0]:args[0];
 const options=typeof first==='object'?first:{port:first,host:typeof args[1]==='string'?args[1]:undefined};
 if(options?.path){if(!String(options.path).startsWith('\\\\.\\pipe\\'))return deny();}
 else if(!allowed.has(options?.host||'localhost'))return deny();
 return original.apply(this,args);};
tls.connect=deny;dgram.Socket.prototype.send=deny;
for(const name of ['resolve','resolve4','resolve6','resolveSrv','resolveTxt']){dns[name]=deny;if(dns.promises[name])dns.promises[name]=deny;}
dns.lookup=(host,options,callback)=>{if(!allowed.has(host))return deny();if(typeof options==='function'){callback=options;options={};}
 const address=host==='::1'?'::1':'127.0.0.1',family=address==='::1'?6:4;
 queueMicrotask(()=>options?.all?callback(null,[{address,family}]):callback(null,address,family));};
dns.promises.lookup=async(host,options)=>{if(!allowed.has(host))return deny();const address=host==='::1'?'::1':'127.0.0.1',family=address==='::1'?6:4;return options?.all?[{address,family}]:{address,family};};
const originalFetch=globalThis.fetch;
globalThis.fetch=(input,init)=>{const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
 if(url.protocol!=='http:'||!allowed.has(url.hostname))return deny();return originalFetch(input,{...init,redirect:'error'});};
